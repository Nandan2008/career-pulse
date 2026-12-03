try:
    import pymupdf as fitz
except ImportError:
    import fitz
import re
import os

MAX_PAGES = 20
MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024  # 10 MB limit

# Standard, ATS-safe font family stems
STANDARD_ATS_FONTS = {
    "arial", "calibri", "times", "timesnewroman", "helvetica",
    "georgia", "garamond", "cambria", "verdana", "trebuchet",
    "tahoma", "roboto", "lato", "opensans"
}

def extract_text_from_pdf(pdf_path: str) -> dict:
    """
    Extract raw text and structural metadata from a PDF file with:
    - 20-page limit (DoS protection)
    - 10MB size limit
    - Password protection detection
    - Corruption handling
    - ATS layout metrics (tables, multi-column blocks, embedded images, font detection)
    """
    if not os.path.exists(pdf_path):
        raise ValueError("Resume file was not found on disk.")
        
    file_size = os.path.getsize(pdf_path)
    if file_size > MAX_FILE_SIZE_BYTES:
        raise ValueError(f"File size exceeds 10MB limit ({round(file_size / (1024 * 1024), 1)}MB uploaded).")

    text_chunks = []
    page_count = 0
    total_images = 0
    fonts_detected = set()
    total_tables_detected = 0
    has_multicol_layout = False

    try:
        doc = fitz.open(pdf_path)
        
        # Guard against password-protected PDFs
        if doc.is_encrypted:
            doc.close()
            raise ValueError("The uploaded PDF is password-protected. Please upload an unlocked PDF.")

        page_count = len(doc)
        if page_count == 0:
            doc.close()
            raise ValueError("The uploaded PDF contains 0 pages.")

        if page_count > MAX_PAGES:
            doc.close()
            raise ValueError(
                f"The uploaded PDF exceeds the maximum limit of {MAX_PAGES} pages ({page_count} pages uploaded)."
            )

        for i in range(page_count):
            page = doc[i]
            page_text = page.get_text("text")
            if page_text:
                text_chunks.append(page_text)
            
            # 1. Embedded images count
            try:
                images = page.get_images()
                total_images += len(images)
            except Exception:
                pass

            # 2. Extract font names for ATS analysis
            try:
                font_list = page.get_fonts()
                for font in font_list:
                    if len(font) >= 4 and font[3]:
                        clean_font = font[3].split("+")[-1]  # remove subset prefix if any
                        fonts_detected.add(clean_font)
            except Exception:
                pass

            # 3. Detect tables (ATS parsers often scramble table cells)
            try:
                tables = page.find_tables()
                if tables and len(tables.tables) > 0:
                    total_tables_detected += len(tables.tables)
            except Exception:
                pass

            # 4. Multi-column detection via text blocks layout
            try:
                blocks = page.get_text("blocks")
                # Text blocks format: (x0, y0, x1, y1, text, block_no, block_type)
                # block_type 0 = text
                text_rects = [b[:4] for b in blocks if b[6] == 0 and b[4].strip()]
                if len(text_rects) >= 4:
                    page_width = page.rect.width
                    mid_x = page_width / 2.0
                    left_blocks = sum(1 for r in text_rects if r[2] < (mid_x + 20))
                    right_blocks = sum(1 for r in text_rects if r[0] > (mid_x - 20))
                    if left_blocks >= 2 and right_blocks >= 2:
                        has_multicol_layout = True
            except Exception:
                pass

        doc.close()

    except fitz.PasswordError:
        raise ValueError("The PDF is encrypted or password-protected. Please upload an unprotected file.")
    except fitz.FileDataError as e:
        raise ValueError(f"Corrupted or invalid PDF structure: {str(e)}")
    except Exception as e:
        if "password" in str(e).lower() or "encrypted" in str(e).lower():
            raise ValueError("The uploaded PDF is password-protected.")
        raise ValueError(f"Error reading PDF file: {str(e)}")

    full_text = "\n".join(text_chunks).strip()

    # Identify non-standard fonts that risk ATS parsing errors
    non_standard_fonts = []
    for f in fonts_detected:
        f_clean = re.sub(r'[^a-zA-Z]', '', f.lower())
        if not any(std in f_clean for std in STANDARD_ATS_FONTS):
            non_standard_fonts.append(f)

    return {
        "text": full_text,
        "page_count": page_count,
        "truncated": False,
        "total_images": total_images,
        "fonts": list(fonts_detected),
        "non_standard_fonts": non_standard_fonts,
        "tables_count": total_tables_detected,
        "has_multicol_layout": has_multicol_layout,
        "file_size_bytes": file_size
    }

def clean_text(text: str) -> str:
    """
    Clean extracted text while strictly preserving meaningful characters in technical skill names:
    - Preserves '#', '+', '.', '/', '-', '&', '@'
    - Retains C#, C++, .NET, CI/CD, React.js, Node.js, TCP/IP, email addresses
    - Replaces typographical curly quotes/dashes with standard ASCII
    """
    if not text:
        return ""

    # Replace unicode quotes and dashes with standard ASCII equivalents
    text = text.replace("’", "'").replace("‘", "'").replace("“", '"').replace("”", '"')
    text = text.replace("–", "-").replace("—", "-")

    # Normalize horizontal spaces/tabs per line while preserving line breaks
    text = re.sub(r'[ \t]+', ' ', text)

    # Filter out non-printable/control characters while explicitly preserving:
    # alphanumeric (\w), whitespace (\s), and . , @ + - / # ( ) : ; % & *
    text = re.sub(r'[^\w\s\.\,\@\+\-\/\#\(\)\:\;\%\&\*]', ' ', text)

    # Preserve single/double newlines for section boundaries, collapse excess spaces
    text = re.sub(r' *\n *', '\n', text)
    text = re.sub(r'\n{3,}', '\n\n', text)
    text = re.sub(r'[ \t]{2,}', ' ', text)
    return text.strip()

def render_pdf_pages_to_images(pdf_path: str, max_pages: int = 10, dpi: int = 150) -> list:
    """
    Renders PDF pages into PNG byte arrays for multimodal vision OCR (OpenAI gpt-4o-mini / Gemini).
    DPI 150 provides clear text legibility while maintaining fast API transfers.
    """
    images = []
    try:
        doc = fitz.open(pdf_path)
        for i in range(min(len(doc), max_pages)):
            page = doc[i]
            pix = page.get_pixmap(dpi=dpi)
            images.append(pix.tobytes("png"))
        doc.close()
    except Exception as e:
        print(f"[pdf_parser] Error rendering PDF pages to images: {e}")
    return images

def parse_resume(pdf_path: str) -> dict:
    """
    Main PDF resume parser:
    - Extracts raw text and structural metadata
    - Detects unreadable/scanned PDFs (<50 characters threshold)
    - Automatically executes Multimodal Vision OCR (OpenAI gpt-4o-mini / Gemini) for scanned resumes
    - Cleans text while strictly preserving technical tokens (C#, .NET, Node.js)
    """
    extracted = extract_text_from_pdf(pdf_path)
    raw_text = extracted["text"]
    cleaned = clean_text(raw_text)
    
    ocr_applied = False
    ocr_provider = ""
    pages_transcribed = 0

    # If native text extraction yields < 50 characters, test for scanned image resume and execute OCR
    if len(cleaned) < 50:
        page_images = None
        try:
            page_images = render_pdf_pages_to_images(pdf_path, max_pages=10, dpi=150)
        except Exception as e:
            print(f"[pdf_parser] Error rendering PDF pages for OCR: {e}")

        if page_images:
            # 1. Primary Engine: Open Model Deep Learning OCR (EasyOCR - local, free, offline)
            try:
                from open_ocr import extract_text_with_open_ocr, is_easyocr_available
                if is_easyocr_available():
                    open_ocr_res = extract_text_with_open_ocr(page_images)
                    if open_ocr_res.get("success") and open_ocr_res.get("text"):
                        ocr_cleaned = clean_text(open_ocr_res["text"])
                        if len(ocr_cleaned) >= 50:
                            raw_text = open_ocr_res["text"]
                            cleaned = ocr_cleaned
                            ocr_applied = True
                            ocr_provider = open_ocr_res.get("provider", "EasyOCR (Open Model)")
                            pages_transcribed = open_ocr_res.get("pages_transcribed", len(page_images))
            except Exception as e:
                print(f"[pdf_parser] Open OCR execution notice: {e}")

            # 2. Secondary Fallback: Multimodal Cloud Vision OCR (OpenAI gpt-4o-mini / Gemini) if configured
            if not ocr_applied:
                try:
                    from ai_advisor import is_ai_available, perform_vision_ocr
                    if is_ai_available():
                        vision_res = perform_vision_ocr(page_images)
                        if vision_res.get("success") and vision_res.get("text"):
                            ocr_cleaned = clean_text(vision_res["text"])
                            if len(ocr_cleaned) >= 50:
                                raw_text = vision_res["text"]
                                cleaned = ocr_cleaned
                                ocr_applied = True
                                ocr_provider = vision_res.get("provider", "AI Vision OCR")
                                pages_transcribed = vision_res.get("pages_transcribed", len(page_images))
                except Exception as e:
                    print(f"[pdf_parser] Vision OCR fallback notice: {e}")

    word_count = len(cleaned.split()) if cleaned else 0
    char_count = len(cleaned)

    # Length threshold check (< 50 chars) for scanned / unreadable PDFs without OCR recovery
    if char_count < 50:
        parse_status = "unreadable"
        is_scanned = True
        scanned_reason = (
            "We couldn't extract text from this PDF — it may be a scanned image, heavily blurred scan, or empty document. "
            "Add GEMINI_API_KEY (or OPENAI_API_KEY) in backend/.env for AI Vision OCR, or upload a standard text-based PDF / Word document."
        )
    else:
        parse_status = "success"
        is_scanned = ocr_applied  # Document was scanned image, successfully rescued by OCR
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
        "ocr_applied": ocr_applied,
        "ocr_provider": ocr_provider,
        "pages_transcribed": pages_transcribed,
        "total_images": extracted["total_images"],
        "fonts": extracted["fonts"],
        "non_standard_fonts": extracted.get("non_standard_fonts", []),
        "tables_count": extracted.get("tables_count", 0),
        "has_multicol_layout": extracted.get("has_multicol_layout", False),
        "file_size_bytes": extracted["file_size_bytes"]
    }