import os
import tempfile
try:
    import pymupdf as fitz
except ImportError:
    import fitz
from pdf_parser import parse_resume, render_pdf_pages_to_images, clean_text
import ai_advisor
import open_ocr

def test_page_rendering():
    print("Running test_page_rendering...")
    doc = fitz.open()
    page = doc.new_page(width=600, height=800)
    page.draw_rect((50, 50, 300, 300), color=(1, 0, 0), fill=(0, 0, 1))
    
    tmp = tempfile.NamedTemporaryFile(suffix=".pdf", delete=False)
    tmp_path = tmp.name
    tmp.close()
    
    try:
        doc.save(tmp_path)
        doc.close()
        
        images = render_pdf_pages_to_images(tmp_path, max_pages=5)
        assert len(images) == 1, f"Expected 1 rendered image, got {len(images)}"
        assert isinstance(images[0], bytes), "Expected image bytes"
        assert images[0][:8] == b'\x89PNG\r\n\x1a\n', "Expected PNG image header"
        print("  [PASS] Page rendered to valid PNG byte stream.")
    finally:
        if os.path.exists(tmp_path):
            os.unlink(tmp_path)

def test_scanned_pdf_without_ocr():
    print("Running test_scanned_pdf_without_ocr...")
    doc = fitz.open()
    page = doc.new_page()
    page.insert_text((50, 50), "Only 15 letters")  # < 50 chars, no active AI key
    
    tmp = tempfile.NamedTemporaryFile(suffix=".pdf", delete=False)
    tmp_path = tmp.name
    tmp.close()

    original_easyocr_avail = open_ocr.is_easyocr_available
    original_is_ai_avail = ai_advisor.is_ai_available

    try:
        doc.save(tmp_path)
        doc.close()

        open_ocr.is_easyocr_available = lambda: False
        ai_advisor.is_ai_available = lambda: False

        parsed = parse_resume(tmp_path)
        assert parsed["parse_status"] == "unreadable"
        assert parsed["is_scanned"] is True
        assert parsed["ocr_applied"] is False
        assert "We couldn't extract text from this PDF" in parsed["scanned_reason"]
        assert "OPENAI_API_KEY" in parsed["scanned_reason"]
        print("  [PASS] Unreadable scanned PDF properly detected with clear configuration guidance.")
    finally:
        open_ocr.is_easyocr_available = original_easyocr_avail
        ai_advisor.is_ai_available = original_is_ai_avail
        if os.path.exists(tmp_path):
            os.unlink(tmp_path)

def test_scanned_pdf_with_ocr_recovery():
    print("Running test_scanned_pdf_with_ocr_recovery (mocked AI Vision OCR)...")
    doc = fitz.open()
    page = doc.new_page()
    page.draw_rect((50, 50, 300, 300), color=(0, 0, 0)) # No native text
    
    tmp = tempfile.NamedTemporaryFile(suffix=".pdf", delete=False)
    tmp_path = tmp.name
    tmp.close()
    
    # Save original functions
    original_easyocr_avail = open_ocr.is_easyocr_available
    original_is_ai_available = ai_advisor.is_ai_available
    original_perform_vision_ocr = ai_advisor.perform_vision_ocr
    
    mock_transcription = (
        "Jane Doe\n"
        "Senior Cloud Architect\n"
        "Email: jane.doe@example.com | Phone: (555) 234-5678\n"
        "Summary: Experienced engineer specializing in AWS, C#, .NET Core, Docker, Kubernetes, and CI/CD pipelines.\n"
        "Experience:\n"
        "- Architected high-throughput microservices using FastAPI and React.js.\n"
        "- Deployed distributed ML pipelines on Google Cloud Platform."
    )
    
    try:
        doc.save(tmp_path)
        doc.close()
        
        # Isolate AI Vision OCR fallback from local EasyOCR
        open_ocr.is_easyocr_available = lambda: False
        ai_advisor.is_ai_available = lambda: True
        ai_advisor.perform_vision_ocr = lambda imgs: {
            "success": True,
            "text": mock_transcription,
            "provider": "OpenAI Vision (gpt-4o-mini)",
            "pages_transcribed": len(imgs)
        }
        
        parsed = parse_resume(tmp_path)
        assert parsed["parse_status"] == "success", f"Expected success, got {parsed['parse_status']}"
        assert parsed["ocr_applied"] is True
        assert parsed["is_scanned"] is True
        assert parsed["ocr_provider"] == "OpenAI Vision (gpt-4o-mini)"
        assert parsed["pages_transcribed"] == 1
        assert "C#" in parsed["cleaned_text"]
        assert ".NET" in parsed["cleaned_text"]
        assert "CI/CD" in parsed["cleaned_text"]
        assert parsed["word_count"] > 30
        print("  [PASS] Scanned resume successfully transcribed and recovered by Vision OCR with technical tokens preserved.")
    finally:
        # Restore originals
        open_ocr.is_easyocr_available = original_easyocr_avail
        ai_advisor.is_ai_available = original_is_ai_available
        ai_advisor.perform_vision_ocr = original_perform_vision_ocr
        if os.path.exists(tmp_path):
            os.unlink(tmp_path)

if __name__ == "__main__":
    print("\n--- Testing Vision OCR Pipeline ---")
    test_page_rendering()
    test_scanned_pdf_without_ocr()
    test_scanned_pdf_with_ocr_recovery()
    print("\nAll OCR pipeline unit tests passed successfully!\n")
