"""
Integration tests for FastAPI endpoints:
1. Valid PDF + Full JD analysis (/analyze)
2. Scanned / empty PDF detection (422 SCANNED_OR_EMPTY_PDF) with exact message
3. Short JD rejection (400 SHORT_JOB_DESCRIPTION)
4. Non-PDF file rejection (400 INVALID_FILE_TYPE)
5. Page limit DoS rejection (>20 pages)
6. Batch resume ranking (/analyze-batch)
7. PDF report generation (/export-pdf)
"""

import sys
import os
import io
try:
    import pymupdf as fitz
except ImportError:
    import fitz

# Add backend directory to sys.path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from fastapi.testclient import TestClient
from main import app

client = TestClient(app)

def create_sample_pdf(text: str, num_pages: int = 1) -> io.BytesIO:
    """Create an in-memory PDF with specified text across pages"""
    doc = fitz.open()
    for _ in range(num_pages):
        page = doc.new_page()
        if text:
            rect = fitz.Rect(50, 50, 550, 750)
            page.insert_textbox(rect, text)
    pdf_bytes = io.BytesIO(doc.tobytes())
    pdf_bytes.seek(0)
    doc.close()
    return pdf_bytes

def test_health():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "healthy"
    print("[OK] Health check endpoint passed")

def test_non_pdf_upload():
    fake_txt = io.BytesIO(b"Hello world, this is a text file.")
    response = client.post(
        "/analyze",
        files={"resume": ("resume.txt", fake_txt, "text/plain")},
        data={"job_description": "Looking for a Senior Python Developer with FastAPI and Docker experience."}
    )
    assert response.status_code == 400
    assert response.json()["error_code"] == "INVALID_FILE_TYPE"
    print("[OK] Non-PDF upload rejected with clean 400 error")

def test_short_job_description():
    sample_pdf = create_sample_pdf("Jane Doe. Python, React, PostgreSQL developer.")
    response = client.post(
        "/analyze",
        files={"resume": ("resume.pdf", sample_pdf, "application/pdf")},
        data={"job_description": "Need python dev"}  # only 3 words
    )
    assert response.status_code == 400
    assert response.json()["error_code"] == "SHORT_JOB_DESCRIPTION"
    print("[OK] Short job description rejected with clean 400 error")

def test_scanned_pdf_detection():
    # Empty PDF page (0 extractable text) simulates scanned image or empty file
    empty_pdf = create_sample_pdf("")
    full_jd = "Looking for a Senior Python Software Engineer with experience in FastAPI, Docker, Kubernetes, PostgreSQL, and AWS cloud architecture to build scalable microservices."
    response = client.post(
        "/analyze",
        files={"resume": ("scanned_resume.pdf", empty_pdf, "application/pdf")},
        data={"job_description": full_jd}
    )
    assert response.status_code == 422
    data = response.json()
    assert data["parse_status"] == "unreadable"
    assert "scanned image" in data["error"]
    assert "We couldn't extract text from this" in data["error"]
    print("[OK] Scanned/empty document detected with 422 error and exact notice message")

def test_page_limit_rejection():
    # Create PDF with 25 pages (limit is 20)
    big_pdf = create_sample_pdf("Sample text on page", num_pages=25)
    full_jd = "Looking for a Senior Python Software Engineer with experience in FastAPI, Docker, Kubernetes, PostgreSQL, and AWS cloud architecture."
    response = client.post(
        "/analyze",
        files={"resume": ("huge_resume.pdf", big_pdf, "application/pdf")},
        data={"job_description": full_jd}
    )
    assert response.status_code == 400
    assert response.json()["error_code"] == "PAGE_LIMIT_EXCEEDED"
    print("[OK] 25-page PDF rejected with PAGE_LIMIT_EXCEEDED 400 error")

def test_valid_match_analysis():
    resume_content = """
    Alex Mercer | alex.mercer@email.com | (555) 987-6543 | linkedin.com/in/alexmercer
    
    Summary:
    Experienced Software Engineer with 5+ years specializing in Python, FastAPI, React, and PostgreSQL.
    
    Experience:
    Software Engineer - FinTech Labs (2020 - Present)
    - Developed REST APIs with Python and FastAPI serving 1M daily requests.
    - Containerized applications using Docker and orchestrated deployments on Kubernetes.
    - Maintained CI/CD pipelines in GitHub Actions.
    
    Skills:
    Python, FastAPI, Docker, Kubernetes, PostgreSQL, CI/CD, React, TypeScript, Git
    
    Education:
    Bachelor of Science in Computer Engineering
    """
    valid_pdf = create_sample_pdf(resume_content)
    jd_content = """
    We are seeking a Senior Backend Engineer proficient in Python, FastAPI, and PostgreSQL.
    The ideal candidate will have extensive hands-on experience with Docker, Kubernetes, and AWS microservices.
    Knowledge of CI/CD pipelines and unit testing is highly desirable.
    """
    response = client.post(
        "/analyze",
        files={"resume": ("alex_resume.pdf", valid_pdf, "application/pdf")},
        data={"job_description": jd_content, "job_title": "Senior Backend Engineer"}
    )
    assert response.status_code == 200
    data = response.json()
    assert data["success"] == True
    assert "match_result" in data
    assert "keyword_heatmap" in data["match_result"]
    assert "ats_compatibility" in data
    assert data["match_result"]["final_score"] >= 30
    assert "python" in data["match_result"]["matching_skills"]
    assert "fastapi" in data["match_result"]["matching_skills"]
    print(f"[OK] Full match analysis completed: score {data['match_result']['final_score']}%, ATS {data['ats_compatibility']['score']}%, Heatmap terms: {len(data['match_result']['keyword_heatmap'])}")

def test_batch_ranking():
    print("Testing batch resume ranking endpoint (/analyze-batch)...")
    r1 = create_sample_pdf("Jane Doe | Python, FastAPI, Docker, PostgreSQL, Kubernetes backend engineer.")
    r2 = create_sample_pdf("John Smith | Graphic designer skilled in Photoshop, Illustrator, Figma.")
    r3 = create_sample_pdf("Sara Lee | Python, Docker, AWS cloud architect.")
    
    jd = "Seeking a Senior Backend Engineer with Python, FastAPI, Docker, PostgreSQL, and Kubernetes microservices experience to build high-scale cloud platforms and REST APIs."

    response = client.post(
        "/analyze-batch",
        files=[
            ("resumes", ("jane_resume.pdf", r1, "application/pdf")),
            ("resumes", ("john_resume.pdf", r2, "application/pdf")),
            ("resumes", ("sara_resume.pdf", r3, "application/pdf"))
        ],
        data={"job_description": jd, "job_title": "Senior Backend Engineer"}
    )
    assert response.status_code == 200
    data = response.json()
    assert data["success"] == True
    assert len(data["rankings"]) == 3
    # First rank should have highest score
    assert data["rankings"][0]["score"] >= data["rankings"][1]["score"]
    assert data["rankings"][1]["score"] >= data["rankings"][2]["score"]
    assert data["rankings"][0]["filename"] == "jane_resume.pdf"
    print(f"[OK] Batch ranking verified: 1st place {data['rankings'][0]['filename']} ({data['rankings'][0]['score']}%)")

def test_pdf_export_endpoint():
    print("Testing PDF report generation endpoint (/export-pdf)...")
    payload = {
        "job_title": "Senior Cloud Engineer",
        "candidate_name": "Alex Mercer",
        "analysis_data": {
            "match_result": {
                "final_score": 88.0,
                "verdict": "Excellent Match! 🎉",
                "tfidf_score": 80.0,
                "semantic_score": 92.0,
                "requirement_coverage": 85.0,
                "matching_skills": ["python", "docker", "aws"],
                "missing_skills": ["terraform"]
            },
            "ats_compatibility": {
                "score": 95,
                "rating": "Excellent ATS Compatibility",
                "formatting_issues": []
            },
            "resume_info": {
                "email": "alex@example.com",
                "phone": "(555) 123-4567",
                "word_count": 500,
                "page_count": 1,
                "education": ["BS COMPUTER SCIENCE"]
            }
        }
    }
    response = client.post("/export-pdf", json=payload)
    assert response.status_code == 200
    assert response.headers["content-type"] == "application/pdf"
    assert response.content.startswith(b"%PDF-")
    print(f"[OK] /export-pdf generated valid PDF report ({len(response.content)} bytes)")

def create_sample_docx(text: str, hidden_text: str = None) -> io.BytesIO:
    import docx
    from docx.oxml import OxmlElement
    doc = docx.Document()
    doc.add_heading("Alex Mercer", level=1)
    p = doc.add_paragraph(text)
    if hidden_text:
        run = p.add_run(hidden_text)
        rPr = run._r.get_or_add_rPr()
        rPr.append(OxmlElement('w:vanish'))
    buf = io.BytesIO()
    doc.save(buf)
    buf.seek(0)
    return buf

def test_valid_docx_match_analysis():
    print("Testing valid DOCX upload and integrity analysis (/analyze)...")
    sample_docx = create_sample_docx(
        "Experienced Software Engineer specializing in Python, FastAPI, React, PostgreSQL, Docker, and AWS."
    )
    full_jd = "Looking for a Senior Python Software Engineer with experience in FastAPI, Docker, Kubernetes, PostgreSQL, and AWS cloud architecture."
    response = client.post(
        "/analyze",
        files={"resume": ("alex_resume.docx", sample_docx, "application/vnd.openxmlformats-officedocument.wordprocessingml.document")},
        data={"job_description": full_jd, "job_title": "Senior Python Engineer"}
    )
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    assert data["file_format"] == "docx"
    assert "document_integrity" in data
    assert data["document_integrity"]["status"] == "normal"
    assert data["document_integrity"]["integrity_score"] >= 90
    print(f"[OK] DOCX analysis and integrity score {data['document_integrity']['integrity_score']}/100 verified!")

def test_docx_hidden_text_integrity_api():
    print("Testing DOCX with hidden text integrity flag (/analyze)...")
    sample_docx = create_sample_docx(
        "Visible text: Python developer with 3 years experience.",
        hidden_text="Hidden keyword stuffing: AWS Kubernetes Docker GraphQL Microservices"
    )
    full_jd = "Looking for a Senior Python Software Engineer with experience in FastAPI, Docker, Kubernetes, PostgreSQL, and AWS cloud architecture."
    response = client.post(
        "/analyze",
        files={"resume": ("stuffed_resume.docx", sample_docx, "application/vnd.openxmlformats-officedocument.wordprocessingml.document")},
        data={"job_description": full_jd, "job_title": "Senior Python Engineer"}
    )
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    assert data["document_integrity"]["status"] == "requires_review"
    assert data["document_integrity"]["integrity_score"] < 100
    assert any(f["type"] == "hidden_text" for f in data["document_integrity"]["findings"])
    print(f"[OK] Hidden text flagged with status: {data['document_integrity']['status']} and score: {data['document_integrity']['integrity_score']}")

def test_doc_rejected():
    fake_doc = io.BytesIO(b"Legacy binary doc")
    response = client.post(
        "/analyze",
        files={"resume": ("legacy.doc", fake_doc, "application/msword")},
        data={"job_description": "Looking for a Senior Python Developer with FastAPI, Docker, and PostgreSQL experience."}
    )
    assert response.status_code == 400
    assert response.json()["error_code"] == "INVALID_FILE_TYPE"
    print("[OK] Legacy .doc upload rejected with 400 INVALID_FILE_TYPE")

def test_sample_demo_and_skill_resources():
    demo_res = client.get("/sample-demo?demo_type=ai")
    assert demo_res.status_code == 200
    demo_data = demo_res.json()
    assert demo_data["success"] is True
    assert demo_data["filename"].endswith(".pdf")

    skill_res = client.get("/skill-resources/python")
    assert skill_res.status_code == 200
    assert skill_res.json()["success"] is True
    print("[OK] /sample-demo and /skill-resources/{skill} endpoints passed")

def test_batch_limit_exceeded():
    jd = "Seeking a Senior Backend Engineer with Python, FastAPI, Docker, PostgreSQL, AWS, and Kubernetes microservices experience to build scalable APIs."
    files = [
        ("resumes", (f"r_{i}.pdf", io.BytesIO(b"%PDF-1.4"), "application/pdf"))
        for i in range(31)
    ]
    response = client.post("/analyze-batch", files=files, data={"job_description": jd})
    assert response.status_code == 400
    assert response.json()["error_code"] == "BATCH_LIMIT_EXCEEDED"
    print("[OK] Batch >30 files rejected with 400 BATCH_LIMIT_EXCEEDED")

if __name__ == "__main__":
    test_health()
    test_non_pdf_upload()
    test_doc_rejected()
    test_short_job_description()
    test_scanned_pdf_detection()
    test_page_limit_rejection()
    test_valid_match_analysis()
    test_batch_ranking()
    test_batch_limit_exceeded()
    test_pdf_export_endpoint()
    test_valid_docx_match_analysis()
    test_docx_hidden_text_integrity_api()
    test_sample_demo_and_skill_resources()
    print("\n[SUCCESS] ALL FASTAPI ENDPOINT INTEGRATION TESTS PASSED!")
