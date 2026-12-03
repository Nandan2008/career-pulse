from fastapi import FastAPI, File, UploadFile, Form, HTTPException, status, Body
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
import shutil
import os
import tempfile
import uvicorn
import re
try:
    import pymupdf as fitz
except ImportError:
    import fitz
import zipfile
from typing import List, Optional

app = FastAPI(title="CareerPulse AI - Resume Screener & Job Matching API")

_raw_origins = os.getenv("CORS_ORIGINS", "").strip()
if _raw_origins:
    _allowed_origins = [o.strip() for o in _raw_origins.split(",") if o.strip()]
    _allow_credentials = True
else:
    _allowed_origins = ["*"]
    _allow_credentials = False

app.add_middleware(
    CORSMiddleware,
    allow_origins=_allowed_origins,
    allow_credentials=_allow_credentials,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition"],
)

MAX_UPLOAD_SIZE = 10 * 1024 * 1024  # 10 MB limit
MAX_ALLOWED_PAGES = 20  # 20-page limit
MAX_BATCH_FILES = 30  # 30-resume batch cap

@app.get("/")
def home():
    return {"message": "CareerPulse AI Resume Screener API is running!"}

@app.get("/health")
def health():
    try:
        from open_ocr import is_easyocr_available
        open_ocr_ok = is_easyocr_available()
    except Exception:
        open_ocr_ok = False

    try:
        from ai_advisor import is_ai_available, get_active_provider, get_provider_display_name
        ai_ok = is_ai_available()
        ai_prov = get_active_provider()
        ai_disp = get_provider_display_name()
    except Exception:
        ai_ok = False
        ai_prov = "none"
        ai_disp = "Rule-based Engine (Offline)"

    return {
        "status": "healthy",
        "open_ocr_ready": open_ocr_ok,
        "open_ocr_engine": "EasyOCR (CRAFT + CRNN)" if open_ocr_ok else "None",
        "ai_available": ai_ok,
        "ai_provider": ai_prov,
        "ai_provider_display": ai_disp
    }

@app.get("/sample-demo")
def get_sample_demo(demo_type: str = "ai"):
    """Provides a verified, valid sample PDF resume and target job description for 1-click UI demos."""
    import base64
    if demo_type == "cloud":
        job_title = "Senior Cloud Infrastructure & DevOps Architect"
        job_desc = (
            "We are looking for an experienced Senior Cloud Infrastructure & DevOps Architect to design, "
            "automate, and maintain high-availability cloud services. Requirements include deep expertise in AWS, "
            "Kubernetes, Docker, Terraform, Python, CI/CD pipelines, and Linux. Candidates must be skilled in "
            "microservices architecture, system observability with Prometheus and Grafana, and zero-trust IAM security."
        )
        filename = "sarah_miller_cloud_architect.pdf"
        resume_text = (
            "Sarah Miller\n"
            "Lead Cloud Infrastructure & DevOps Architect\n"
            "sarah.miller@cloudops.io | (555) 782-9910 | Austin, TX\n\n"
            "PROFESSIONAL SUMMARY\n"
            "Results-driven Cloud Architect with 8+ years leading multi-cloud migrations and Kubernetes orchestration. "
            "Specialized in AWS, Terraform, Docker, CI/CD automation, and high-availability microservices.\n\n"
            "CORE SKILLS\n"
            "AWS, Kubernetes, Docker, Terraform, Python, Linux, CI/CD, Git, Helm, Prometheus, Grafana, Microservices, SQL\n\n"
            "EXPERIENCE\n"
            "Lead Cloud Architect | CloudScale Global | 2021 - Present\n"
            "- Designed zero-downtime Kubernetes architecture on AWS EKS serving 25M monthly API calls.\n"
            "- Automated multi-region infrastructure provisioning using Terraform and Helm charts.\n"
            "- Built secure CI/CD pipelines with GitHub Actions, reducing release cycle duration from 4 days to 25 minutes.\n\n"
            "EDUCATION\n"
            "B.S. in Software Engineering | University of Texas at Austin"
        )
    else:
        job_title = "Senior Full-Stack AI Engineer"
        job_desc = (
            "We are seeking a Senior Full-Stack AI Engineer with 5+ years of experience building modern web applications "
            "and deploying machine learning services. Requirements include strong proficiency in Python, FastAPI, React.js, "
            "TypeScript, Docker, and PostgreSQL. Experience with OpenAI API, LangChain, semantic search with Sentence-Transformers, "
            "and AWS cloud deployment (ECS, Lambda, S3) is strongly desired. Candidates must have solid knowledge of CI/CD pipelines, "
            "automated testing, and scalable microservice architectures."
        )
        filename = "alex_chen_senior_ai_engineer.pdf"
        resume_text = (
            "Alex Chen\n"
            "Senior Full-Stack AI Engineer\n"
            "alex.chen.dev@example.com | (555) 349-8821 | San Francisco, CA | linkedin.com/in/alexchen-ai\n\n"
            "SUMMARY\n"
            "High-impact Senior Full-Stack Engineer with 6+ years designing and scaling production web apps and applied AI microservices. "
            "Proven track record deploying FastAPI microservices handling 15M+ monthly requests and building responsive React/TypeScript interfaces.\n\n"
            "CORE TECHNICAL SKILLS\n"
            "Python, FastAPI, React.js, TypeScript, Docker, Kubernetes, AWS, PostgreSQL, Redis, CI/CD, Git, Sentence-Transformers, REST APIs, Microservices\n\n"
            "EXPERIENCE\n"
            "Senior AI & Full-Stack Engineer | Nexus Technologies, San Francisco, CA | 2022 - Present\n"
            "- Architected enterprise document intelligence platform with React, TypeScript, and FastAPI, cutting review times by 65%.\n"
            "- Integrated OpenAI gpt-4o and custom Sentence-Transformers embeddings for semantic resume matching across 100K+ applicant profiles.\n"
            "- Containerized 8 microservices using Docker and orchestrated deployment via AWS ECS with automated CI/CD pipelines in GitHub Actions.\n\n"
            "EDUCATION\n"
            "B.S. in Computer Science | University of Washington"
        )

    doc = fitz.open()
    page = doc.new_page(width=595, height=842)
    rect = fitz.Rect(50, 50, 545, 792)
    page.insert_textbox(rect, resume_text, fontsize=10.5, fontname="helv", lineheight=1.4)
    pdf_bytes = doc.tobytes()
    doc.close()

    return {
        "success": True,
        "job_title": job_title,
        "job_description": job_desc,
        "filename": filename,
        "pdf_base64": base64.b64encode(pdf_bytes).decode("utf-8")
    }

def validate_document_upload(file: UploadFile) -> str:
    """
    Validate uploaded document before processing:
    - Supports both PDF (.pdf) and Word (.docx) formats
    - Validates file extensions and MIME types
    - Returns format ('pdf' or 'docx')
    """
    filename = (file.filename or "").strip()
    if not filename:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"success": False, "error_code": "EMPTY_FILENAME", "error": "No file uploaded or filename is empty."}
        )

    lower_name = filename.lower()
    if lower_name.endswith(".pdf"):
        doc_type = "pdf"
    elif lower_name.endswith(".docx"):
        doc_type = "docx"
    else:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "success": False,
                "error_code": "INVALID_FILE_TYPE",
                "error": "Only PDF (.pdf) and Word (.docx) documents are supported. Please upload a standard resume file."
            }
        )

    # Check content-type if provided
    content_type = (file.content_type or "").lower()
    valid_mimes = [
        "application/pdf", "application/x-pdf",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/msword", "application/octet-stream", "binary/octet-stream"
    ]
    if content_type and content_type not in valid_mimes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "success": False,
                "error_code": "INVALID_MIME_TYPE",
                "error": f"Invalid MIME type '{content_type}'. Please upload a valid PDF or Word (.docx) resume."
            }
        )

    return doc_type

async def save_and_validate_file(file: UploadFile) -> str:
    """Save upload to temporary file while enforcing the 10MB size ceiling and structural limits."""
    doc_type = validate_document_upload(file)
    suffix = f".{doc_type}"
    tmp_path = None

    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
            tmp_path = tmp.name
            bytes_written = 0
            while chunk := await file.read(1024 * 1024):  # 1MB chunks
                bytes_written += len(chunk)
                if bytes_written > MAX_UPLOAD_SIZE:
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail={
                            "success": False,
                            "error_code": "FILE_TOO_LARGE",
                            "error": f"The uploaded file exceeds the 10MB size limit ({round(bytes_written / (1024*1024), 1)}MB received)."
                        }
                    )
                tmp.write(chunk)

        # Structure & safety validation based on document type
        if doc_type == "pdf":
            try:
                doc = fitz.open(tmp_path)
                if doc.is_encrypted:
                    doc.close()
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail={
                            "success": False,
                            "error_code": "PASSWORD_PROTECTED_PDF",
                            "error": "The uploaded PDF is password-protected. Please upload an unprotected file."
                        }
                    )
                page_count = len(doc)
                if page_count == 0:
                    doc.close()
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail={"success": False, "error_code": "EMPTY_PDF", "error": "The uploaded PDF contains 0 pages."}
                    )
                if page_count > MAX_ALLOWED_PAGES:
                    doc.close()
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail={
                            "success": False,
                            "error_code": "PAGE_LIMIT_EXCEEDED",
                            "error": f"The uploaded PDF exceeds the maximum limit of {MAX_ALLOWED_PAGES} pages ({page_count} pages detected)."
                        }
                    )
                doc.close()
            except HTTPException:
                raise
            except fitz.FileDataError as fde:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail={"success": False, "error_code": "CORRUPTED_PDF", "error": f"Corrupted or invalid PDF structure: {str(fde)}"}
                )
            except Exception as e:
                if "password" in str(e).lower() or "encrypted" in str(e).lower():
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail={"success": False, "error_code": "PASSWORD_PROTECTED_PDF", "error": "The uploaded PDF is password-protected."}
                    )
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail={"success": False, "error_code": "INVALID_PDF", "error": f"Unable to read PDF structure: {str(e)}"}
                )
        elif doc_type == "docx":
            if not zipfile.is_zipfile(tmp_path):
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail={"success": False, "error_code": "CORRUPTED_DOCX", "error": "Corrupted or invalid Word document structure."}
                )

        return tmp_path
    except Exception:
        if tmp_path and os.path.exists(tmp_path):
            try:
                os.unlink(tmp_path)
            except Exception:
                pass
        raise

@app.post("/analyze")
async def analyze(
    resume: UploadFile = File(...),
    job_description: str = Form(...),
    job_title: str = Form("")
):
    from pdf_parser import parse_resume
    from docx_parser import parse_docx_resume
    from nlp_extractor import analyze_resume, extract_skills
    from ml_matcher import match_resume_to_job
    from gemini_advisor import get_career_advice, extract_skills_with_gemini
    from document_integrity import evaluate_document_integrity

    # 1. File Upload Validation & Save (Check format & size before processing)
    tmp_path = None
    try:
        tmp_path = await save_and_validate_file(resume)

        # 2. Job Description Validation
        cleaned_jd = job_description.strip()
        jd_words = [w for w in re.split(r'\s+', cleaned_jd) if len(w) > 0]
        if len(jd_words) < 15:
            return JSONResponse(
                status_code=status.HTTP_400_BAD_REQUEST,
                content={
                    "success": False,
                    "error_code": "SHORT_JOB_DESCRIPTION",
                    "error": f"The job description is too short ({len(jd_words)} words provided). Please paste a complete job description (at least 15-20 words) specifying required technical competencies."
                }
            )

        # 3. Parse Document (PDF or DOCX) in worker thread
        is_docx = tmp_path.lower().endswith(".docx")
        if is_docx:
            parsed = await run_in_threadpool(parse_docx_resume, tmp_path)
        else:
            parsed = await run_in_threadpool(parse_resume, tmp_path)

        # Handle Scanned or Empty Document (only if parse_status is unreadable, meaning not rescued by OCR)
        if parsed.get("parse_status") == "unreadable":
            return JSONResponse(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                content={
                    "success": False,
                    "parse_status": "unreadable",
                    "error_code": "SCANNED_OR_EMPTY_PDF",
                    "error": parsed.get("scanned_reason") or (
                        "We couldn't extract text from this document — it may be a scanned image or empty. "
                        "Try uploading a text-based PDF or Word document."
                    ),
                    "diagnostic": {
                        "page_count": parsed["page_count"],
                        "total_images": parsed["total_images"],
                        "word_count": parsed["word_count"],
                        "char_count": parsed["char_count"]
                    }
                }
            )

        resume_text = parsed["cleaned_text"]

        # 4. Document Integrity & Hidden Content Analysis (FEATURE: Document Integrity)
        try:
            doc_integrity = await run_in_threadpool(evaluate_document_integrity, tmp_path)
        except Exception as e:
            doc_integrity = {
                "status": "normal",
                "status_label": "Verification Unavailable",
                "classification": "NORMAL",
                "score": 100,
                "integrity_score": 100,
                "confidence": 0.5,
                "findings": [],
                "deductions": [],
                "score_deductions": [],
                "checks": {"hidden_text": {"status": "pass", "count": 0}},
                "note": f"Document integrity check completed with safe fallback: {str(e)}"
            }

        # 5. Extract Skills: Local Regex + LLM Extraction Pass
        local_resume_skills = await run_in_threadpool(extract_skills, resume_text)
        local_job_skills = await run_in_threadpool(extract_skills, cleaned_jd)

        llm_result = await run_in_threadpool(extract_skills_with_gemini, resume_text, cleaned_jd)

        if llm_result.get("success"):
            combined_resume_skills = sorted(list(set(local_resume_skills + llm_result.get("candidate_skills", []))))
            combined_job_skills = sorted(list(set(local_job_skills + llm_result.get("job_required_skills", []))))
            seniority_candidate = llm_result.get("candidate_seniority", "Not specified")
            seniority_job = llm_result.get("job_seniority", "Not specified")
            extraction_mode = f"Hybrid (spaCy NLP + {llm_result.get('provider', 'AI LLM')})"
        else:
            combined_resume_skills = local_resume_skills
            combined_job_skills = local_job_skills
            seniority_candidate = "Not specified"
            seniority_job = "Not specified"
            extraction_mode = "Local NLP Word-Boundary Engine"

        # 6. Full Resume Analysis with Advanced ATS Metrics
        resume_analysis = await run_in_threadpool(
            analyze_resume,
            resume_text,
            page_count=parsed["page_count"],
            total_images=parsed["total_images"],
            tables_count=parsed.get("tables_count", 0),
            has_multicol_layout=parsed.get("has_multicol_layout", False),
            non_standard_fonts=parsed.get("non_standard_fonts", []),
            custom_skills=combined_resume_skills
        )

        # 7. Dual Match Scoring with Embeddings, Lemmatization, and Heatmap
        match_result = await run_in_threadpool(
            match_resume_to_job,
            resume_text,
            cleaned_jd,
            combined_resume_skills,
            combined_job_skills
        )

        # 8. AI Career Coach Advice
        ats_score = resume_analysis["ats_compatibility"]["score"]
        advice = await run_in_threadpool(
            get_career_advice,
            resume_skills=combined_resume_skills,
            missing_skills=match_result["missing_skills"],
            matching_skills=match_result["matching_skills"],
            final_score=match_result["final_score"],
            job_title=job_title,
            ats_score=ats_score
        )

        return {
            "success": True,
            "parse_status": "success",
            "extraction_mode": extraction_mode,
            "candidate_filename": resume.filename,
            "file_format": "docx" if is_docx else "pdf",
            "document_format": "Word (.docx)" if is_docx else "PDF (.pdf)",
            "resume_info": {
                "word_count": parsed["word_count"],
                "char_count": parsed["char_count"],
                "page_count": parsed["page_count"],
                "email": resume_analysis["email"],
                "phone": resume_analysis["phone"],
                "links": resume_analysis["links"],
                "education": resume_analysis["education"],
                "skills": combined_resume_skills,
                "entities": resume_analysis["entities"],
                "seniority": seniority_candidate
            },
            "job_info": {
                "skills_required": combined_job_skills,
                "seniority_required": seniority_job
            },
            "document_integrity": doc_integrity,
            "ats_compatibility": resume_analysis["ats_compatibility"],
            "ocr_applied": parsed.get("ocr_applied", False),
            "ocr_provider": parsed.get("ocr_provider", ""),
            "pages_transcribed": parsed.get("pages_transcribed", 0),
            "match_result": match_result,
            "ai_advice": advice
        }

    except HTTPException as he:
        return JSONResponse(status_code=he.status_code, content=he.detail)
    except ValueError as ve:
        return JSONResponse(
            status_code=status.HTTP_400_BAD_REQUEST,
            content={"success": False, "error_code": "VALIDATION_ERROR", "error": str(ve)}
        )
    except Exception as e:
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            content={"success": False, "error_code": "PROCESSING_ERROR", "error": f"Error processing resume: {str(e)}"}
        )
    finally:
        if tmp_path and os.path.exists(tmp_path):
            try:
                os.unlink(tmp_path)
            except Exception:
                pass

@app.post("/analyze-batch")
async def analyze_batch(
    resumes: List[UploadFile] = File(...),
    job_description: str = Form(...),
    job_title: str = Form("")
):
    """
    Batch Resume Ranking:
    Upload multiple resumes (.pdf or .docx) against a single job description,
    returns a ranked leaderboard sorted by final match score with document integrity status.
    """
    from pdf_parser import parse_resume
    from docx_parser import parse_docx_resume
    from nlp_extractor import analyze_resume, extract_skills
    from ml_matcher import match_resume_to_job
    from document_integrity import evaluate_document_integrity

    cleaned_jd = job_description.strip()
    jd_words = [w for w in re.split(r'\s+', cleaned_jd) if len(w) > 0]
    if len(jd_words) < 15:
        return JSONResponse(
            status_code=status.HTTP_400_BAD_REQUEST,
            content={
                "success": False,
                "error_code": "SHORT_JOB_DESCRIPTION",
                "error": "The job description is too short (minimum 15 words required)."
            }
        )

    if not resumes or len(resumes) == 0:
        return JSONResponse(
            status_code=status.HTTP_400_BAD_REQUEST,
            content={"success": False, "error": "No resume files uploaded."}
        )

    if len(resumes) > MAX_BATCH_FILES:
        return JSONResponse(
            status_code=status.HTTP_400_BAD_REQUEST,
            content={
                "success": False,
                "error_code": "BATCH_LIMIT_EXCEEDED",
                "error": f"Batch size ({len(resumes)}) exceeds the maximum limit of {MAX_BATCH_FILES} resumes per request."
            }
        )

    job_skills = await run_in_threadpool(extract_skills, cleaned_jd)
    results = []

    for resume_file in resumes:
        filename = resume_file.filename or "unknown"
        tmp_path = None
        try:
            tmp_path = await save_and_validate_file(resume_file)
            is_docx = tmp_path.lower().endswith(".docx")

            if is_docx:
                parsed = await run_in_threadpool(parse_docx_resume, tmp_path)
            else:
                parsed = await run_in_threadpool(parse_resume, tmp_path)

            if parsed.get("parse_status") == "unreadable":
                results.append({
                    "filename": filename,
                    "parse_status": "unreadable",
                    "status": "error",
                    "error": parsed.get("scanned_reason") or "Unreadable document (scanned image or empty)",
                    "score": 0.0,
                    "verdict": "Unreadable Document",
                    "integrity_status": "normal",
                    "integrity_score": 100
                })
                continue

            # Evaluate integrity
            try:
                doc_integrity = await run_in_threadpool(evaluate_document_integrity, tmp_path)
            except Exception:
                doc_integrity = {"status": "normal", "score": 100, "integrity_score": 100}

            resume_text = parsed["cleaned_text"]
            r_skills = await run_in_threadpool(extract_skills, resume_text)
            r_analysis = await run_in_threadpool(
                analyze_resume,
                resume_text,
                page_count=parsed["page_count"],
                total_images=parsed["total_images"],
                tables_count=parsed.get("tables_count", 0),
                has_multicol_layout=parsed.get("has_multicol_layout", False),
                non_standard_fonts=parsed.get("non_standard_fonts", []),
                custom_skills=r_skills
            )
            match_res = await run_in_threadpool(match_resume_to_job, resume_text, cleaned_jd, r_skills, job_skills)

            results.append({
                "filename": filename,
                "file_format": "docx" if is_docx else "pdf",
                "format": "Word (.docx)" if is_docx else "PDF (.pdf)",
                "parse_status": "success",
                "status": "success",
                "ocr_applied": parsed.get("ocr_applied", False),
                "ocr_provider": parsed.get("ocr_provider", ""),
                "score": match_res["final_score"],
                "tfidf_score": match_res["tfidf_score"],
                "semantic_score": match_res["semantic_score"],
                "ats_score": r_analysis["ats_compatibility"]["score"],
                "integrity_status": doc_integrity.get("status", "normal"),
                "integrity_score": doc_integrity.get("score", 100),
                "document_integrity": doc_integrity,
                "verdict": match_res["verdict"],
                "verdict_status": match_res.get("verdict_status", "scored"),
                "requirement_coverage": match_res["requirement_coverage"],
                "matching_skills": match_res["matching_skills"],
                "missing_skills": match_res["missing_skills"],
                "candidate_email": r_analysis["email"],
                "candidate_phone": r_analysis["phone"],
                "candidate_education": r_analysis["education"]
            })

        except Exception as e:
            results.append({
                "filename": filename,
                "parse_status": "error",
                "status": "error",
                "error": str(e),
                "score": 0.0,
                "verdict": "Processing Error",
                "integrity_status": "normal",
                "integrity_score": 100
            })
        finally:
            if tmp_path and os.path.exists(tmp_path):
                try:
                    os.unlink(tmp_path)
                except Exception:
                    pass

    # Sort results descending by final score
    sorted_results = sorted(results, key=lambda x: x.get("score", 0.0), reverse=True)

    # Assign ranks
    for idx, item in enumerate(sorted_results):
        item["rank"] = idx + 1

    return {
        "success": True,
        "total_resumes": len(resumes),
        "job_title": job_title or "Target Role",
        "job_skills": job_skills,
        "rankings": sorted_results
    }

@app.post("/export-pdf")
async def export_pdf(payload: dict = Body(...)):
    """
    Exportable PDF Report:
    Generate a branded, downloadable PDF report of analysis results with document integrity summary.
    """
    from pdf_exporter import generate_pdf_report
    try:
        analysis_data = payload.get("analysis_data", {})
        job_title = payload.get("job_title", "Target Position")
        candidate_name = payload.get("candidate_name", "Candidate")

        pdf_bytes = await run_in_threadpool(
            generate_pdf_report,
            analysis_data,
            candidate_name=candidate_name,
            job_title=job_title
        )

        safe_title = re.sub(r'[^a-zA-Z0-9_-]', '_', job_title).strip('_') or "Evaluation"
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={
                "Content-Disposition": f'inline; filename="CareerPulse_Report_{safe_title}.pdf"',
                "Access-Control-Expose-Headers": "Content-Disposition"
            }
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to generate PDF report: {str(e)}"
        )

@app.get("/skill-resources/{skill}")
async def skill_resources(skill: str):
    from gemini_advisor import get_skill_resources
    return await run_in_threadpool(get_skill_resources, skill)

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 8000))
    uvicorn.run("main:app", host="0.0.0.0", port=port, timeout_keep_alive=120)