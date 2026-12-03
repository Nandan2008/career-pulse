"""
Word (.docx) Document Parser for CareerPulse AI
Reuses the token-preserving text cleaner and returns unified schema compatible with pdf_parser.
"""

import os
import re
import docx
from pdf_parser import clean_text, STANDARD_ATS_FONTS

def extract_text_from_docx(docx_path: str) -> dict:
    """
    Extract text, tables, headers, and metadata from a Word (.docx) file.
    Enforces safe file size limits (<10MB).
    """
    if not os.path.exists(docx_path):
        raise ValueError("Resume file was not found on disk.")

    file_size = os.path.getsize(docx_path)
    if file_size > 10 * 1024 * 1024:
        raise ValueError(f"File size exceeds 10MB limit ({round(file_size / (1024*1024), 1)}MB uploaded).")

    try:
        doc = docx.Document(docx_path)
    except Exception as e:
        raise ValueError(f"Corrupted or invalid Word document: {str(e)}")

    text_parts = []
    fonts_detected = set()

    # 1. Main body paragraphs
    for p in doc.paragraphs:
        if p.text.strip():
            text_parts.append(p.text.strip())
        for r in p.runs:
            if r.font and r.font.name:
                fonts_detected.add(r.font.name)

    # 2. Tables content
    tables_count = len(doc.tables)
    for table in doc.tables:
        for row in table.rows:
            row_texts = [cell.text.strip() for cell in row.cells if cell.text.strip()]
            if row_texts:
                text_parts.append(" | ".join(row_texts))

    # 3. Headers and Footers
    for section in doc.sections:
        try:
            if section.header and section.header.paragraphs:
                for hp in section.header.paragraphs:
                    if hp.text.strip():
                        text_parts.append(hp.text.strip())
            if section.footer and section.footer.paragraphs:
                for fp in section.footer.paragraphs:
                    if fp.text.strip():
                        text_parts.append(fp.text.strip())
        except Exception:
            pass

    # 4. Embedded inline shapes / images count
    try:
        total_images = len(doc.inline_shapes)
    except Exception:
        total_images = 0

    # 5. Identify non-standard fonts
    non_standard_fonts = []
    for f in fonts_detected:
        f_clean = re.sub(r'[^a-zA-Z]', '', f.lower())
        if f_clean and not any(std in f_clean for std in STANDARD_ATS_FONTS):
            non_standard_fonts.append(f)

    full_text = "\n".join(text_parts).strip()
    words = len(full_text.split())
    # Estimate pages based on standard word density (~350 words per page)
    estimated_pages = max(1, round(words / 350))

    return {
        "text": full_text,
        "page_count": estimated_pages,
        "total_images": total_images,
        "fonts": list(fonts_detected),
        "non_standard_fonts": non_standard_fonts,
        "tables_count": tables_count,
        "has_multicol_layout": False,
        "file_size_bytes": file_size
    }

def parse_docx_resume(docx_path: str) -> dict:
    """
    Main Word resume parser matching pdf_parser schema:
    - Extracts text, tables, and fonts
    - Checks length threshold (<50 chars -> unreadable)
    - Cleans text while strictly preserving tech tokens
    """
    extracted = extract_text_from_docx(docx_path)
    raw_text = extracted["text"]
    cleaned = clean_text(raw_text)
    word_count = len(cleaned.split()) if cleaned else 0
    char_count = len(cleaned)

    if char_count < 50:
        parse_status = "unreadable"
        is_scanned = True
        scanned_reason = "Minimal or no extractable text found in this Word document."
    else:
        parse_status = "success"
        is_scanned = False
        scanned_reason = ""

    return {
        "parse_status": parse_status,
        "raw_text": raw_text,
        "cleaned_text": cleaned,
        "word_count": word_count,
        "char_count": char_count,
        "page_count": extracted["page_count"],
        "is_scanned": is_scanned,
        "scanned_reason": scanned_reason,
        "total_images": extracted["total_images"],
        "fonts": extracted["fonts"],
        "non_standard_fonts": extracted["non_standard_fonts"],
        "tables_count": extracted["tables_count"],
        "has_multicol_layout": extracted["has_multicol_layout"],
        "file_size_bytes": extracted["file_size_bytes"]
    }
