# pyright: reportMissingImports=false
"""
Open Model OCR Engine (EasyOCR / CRAFT + CRNN / Open Source)
Provides free, local, offline neural text transcription for scanned resumes and image PDFs.
Eliminates mandatory dependency on cloud vision APIs.
"""

import os
import warnings
import importlib.util
from typing import List, Dict, Any
import numpy as np
import cv2  # type: ignore[import-untyped]

# Suppress PyTorch internal quantization and pin_memory deprecation notices
warnings.filterwarnings("ignore", category=UserWarning)
warnings.filterwarnings("ignore", message=".*quantize.*")
warnings.filterwarnings("ignore", message=".*pin_memory.*")

# Global Singleton Reader Cache
_easyocr_reader = None
_paddleocr_reader = None

def is_easyocr_available() -> bool:
    try:
        return importlib.util.find_spec("easyocr") is not None
    except Exception:
        return False

def is_paddleocr_available() -> bool:
    try:
        return importlib.util.find_spec("paddleocr") is not None
    except Exception:
        return False

def get_easyocr_reader():
    """
    Lazy-loads and caches the EasyOCR Reader instance (CPU mode for universal reliability).
    Downloads lightweight English CRAFT detection & CRNN recognition weights on first run.
    """
    global _easyocr_reader
    if _easyocr_reader is None:
        import easyocr  # type: ignore[import-not-found, import-untyped]
        # gpu=False ensures universal stability across systems without CUDA
        print("[Open OCR] Initializing EasyOCR Reader (English, CRAFT + CRNN)...")
        _easyocr_reader = easyocr.Reader(['en'], gpu=False, verbose=False)
    return _easyocr_reader

def get_paddleocr_reader():
    """Lazy-loads PaddleOCR if installed in the environment."""
    global _paddleocr_reader
    if _paddleocr_reader is None and is_paddleocr_available():
        try:
            import importlib
            paddle_mod = importlib.import_module("paddleocr")
            PaddleOCR = getattr(paddle_mod, "PaddleOCR")
            print("[Open OCR] Initializing PaddleOCR engine...")
            _paddleocr_reader = PaddleOCR(use_angle_cls=True, lang='en', show_log=False)
        except Exception as e:
            print(f"[Open OCR] PaddleOCR init notice: {e}")
    return _paddleocr_reader

def sort_ocr_boxes(boxes_with_text: List[tuple]) -> str:
    """
    Sorts OCR detected bounding boxes to preserve natural multi-column resume reading order.
    Groups items that share approximately the same vertical line, then sorts horizontally (left-to-right).
    boxes_with_text: list of (bbox, text, conf)
    """
    if not boxes_with_text:
        return ""

    parsed_items = []
    for item in boxes_with_text:
        # EasyOCR format: (bbox, text, confidence)
        bbox = item[0]
        text = str(item[1]).strip()
        if not text:
            continue
        
        # Calculate bounding box coordinates
        xs = [pt[0] for pt in bbox]
        ys = [pt[1] for pt in bbox]
        x_min, x_max = min(xs), max(xs)
        y_min, y_max = min(ys), max(ys)
        y_center = (y_min + y_max) / 2.0
        height = max(1.0, y_max - y_min)

        parsed_items.append({
            "text": text,
            "x_min": x_min,
            "y_min": y_min,
            "y_center": y_center,
            "height": height
        })

    if not parsed_items:
        return ""

    # Sort initially by y_min
    parsed_items.sort(key=lambda item: item["y_min"])

    # Cluster into lines based on vertical overlap
    lines = []
    current_line = [parsed_items[0]]
    line_y = parsed_items[0]["y_center"]
    avg_height = parsed_items[0]["height"]

    for item in parsed_items[1:]:
        # If item vertical center is within half the line height, group onto the same line
        if abs(item["y_center"] - line_y) < (avg_height * 0.65):
            current_line.append(item)
            # Update running vertical average
            line_y = sum(i["y_center"] for i in current_line) / len(current_line)
            avg_height = sum(i["height"] for i in current_line) / len(current_line)
        else:
            lines.append(current_line)
            current_line = [item]
            line_y = item["y_center"]
            avg_height = item["height"]

    if current_line:
        lines.append(current_line)

    # Within each line, sort horizontally left-to-right
    result_lines = []
    for line in lines:
        line.sort(key=lambda item: item["x_min"])
        line_str = "  ".join(item["text"] for item in line)
        result_lines.append(line_str)

    return "\n".join(result_lines)


def extract_text_with_open_ocr(image_bytes_list: List[bytes]) -> Dict[str, Any]:
    """
    Transcribes a list of page images (bytes) using local open-source deep learning OCR models.
    Prioritizes EasyOCR (CRAFT + CRNN), falls back to PaddleOCR if available.
    """
    if not image_bytes_list:
        return {"success": False, "error": "No image data provided for OCR"}

    preferred_engine = os.getenv("OPEN_OCR_ENGINE", "easyocr").strip().lower()
    
    # 1. EasyOCR Path
    if preferred_engine != "paddleocr" and is_easyocr_available():
        try:
            reader = get_easyocr_reader()
            transcribed_pages = []

            for page_idx, img_bytes in enumerate(image_bytes_list, start=1):
                # Convert raw image bytes to OpenCV / numpy BGR image
                np_arr = np.frombuffer(img_bytes, np.uint8)
                img = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)

                if img is None:
                    continue

                # Run EasyOCR detection + recognition
                raw_results = reader.readtext(img)
                # Sort text blocks spatially to maintain clean resume reading order
                page_text = sort_ocr_boxes(raw_results)
                if page_text:
                    transcribed_pages.append(page_text)

            full_text = "\n\n".join(transcribed_pages).strip()
            return {
                "success": bool(full_text),
                "text": full_text,
                "provider": "EasyOCR (Open Model CRAFT + CRNN)",
                "pages_transcribed": len(transcribed_pages),
                "model_family": "open_source"
            }
        except Exception as e:
            print(f"[Open OCR] EasyOCR error: {e}")
            return {"success": False, "error": f"EasyOCR transcription error: {str(e)}"}

    # 2. PaddleOCR Path (if installed and configured)
    elif is_paddleocr_available():
        try:
            paddle_engine = get_paddleocr_reader()
            transcribed_pages = []

            for img_bytes in image_bytes_list:
                np_arr = np.frombuffer(img_bytes, np.uint8)
                img = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)
                if img is None:
                    continue

                result = paddle_engine.ocr(img, cls=True)
                boxes = []
                if result and result[0]:
                    for line in result[0]:
                        # line format: [bbox, (text, conf)]
                        bbox = line[0]
                        text, conf = line[1]
                        boxes.append((bbox, text, conf))
                page_text = sort_ocr_boxes(boxes)
                if page_text:
                    transcribed_pages.append(page_text)

            full_text = "\n\n".join(transcribed_pages).strip()
            return {
                "success": bool(full_text),
                "text": full_text,
                "provider": "PaddleOCR (Open Model)",
                "pages_transcribed": len(transcribed_pages),
                "model_family": "open_source"
            }
        except Exception as e:
            return {"success": False, "error": f"PaddleOCR error: {str(e)}"}

    return {
        "success": False,
        "error": "No open-source OCR engine available. Please ensure easyocr is installed."
    }

def extract_text_from_image_path(image_path: str) -> Dict[str, Any]:
    """Transcribe text from a local image file path."""
    if not os.path.exists(image_path):
        return {"success": False, "error": f"Image file not found: {image_path}"}
    with open(image_path, "rb") as f:
        img_bytes = f.read()
    return extract_text_with_open_ocr([img_bytes])

if __name__ == "__main__":
    print("\n--- Open Model OCR Engine Diagnostics ---")
    easyocr_ok = is_easyocr_available()
    paddleocr_ok = is_paddleocr_available()
    print(f"EasyOCR Available:   {easyocr_ok}")
    print(f"PaddleOCR Available: {paddleocr_ok}")

    if easyocr_ok:
        print("\nTesting EasyOCR engine initialization...")
        reader = get_easyocr_reader()
        print("Reader initialized successfully. Engine ready for local offline document transcription!")
    else:
        print("\nInstall EasyOCR with: pip install easyocr")

