# CareerPulse AI — Smart Resume Screener & Job Match Engine

## Live Demo
- **Web App:** https://resume-screener-ver1.vercel.app

![Python](https://img.shields.io/badge/Python-3.10-blue)
![FastAPI](https://img.shields.io/badge/FastAPI-Latest-green)
![React](https://img.shields.io/badge/React-Vite-cyan)
![NLP](https://img.shields.io/badge/NLP-spaCy-purple)

> An end-to-end AI talent matching and ATS intelligence platform that evaluates resumes against job descriptions using semantic embeddings, NLP, OCR, and document integrity analysis.

## Tech Stack
| Layer | Technology |
|---|---|
| Frontend | React + Vite + Tailwind CSS + Recharts |
| Backend | Python + FastAPI |
| Document Parsing | PyMuPDF (PDF) + python-docx (DOCX) |
| OCR | EasyOCR (local CRAFT + CRNN) + Multimodal Vision OCR fallback |
| NLP & Integrity | spaCy (`en_core_web_sm`) + custom PDF/OOXML integrity inspector |
| ML Matching | Lemmatized TF-IDF + Sentence-Transformers (`all-MiniLM-L6-v2`) |
| AI Advisor | Multi-provider LLM (`Google Gemini` / `OpenAI`) with offline rule fallback |
| PDF Reports | ReportLab |

## Key Features
- **Single & Batch Resume Screening**: Upload PDF or Word (`.docx`) resumes (up to 30 in batch mode) with ranked leaderboards and side-by-side candidate comparison.
- **Dual-Engine Match Scoring & Keyword Heatmap**: Combines skill requirement coverage, lemmatized TF-IDF overlap, and Sentence-Transformer semantic similarity with an interactive keyword heatmap.
- **ATS Compatibility Audit**: Flags tables, multi-column layouts, embedded graphics, non-standard fonts, and missing standard sections.
- **Document Integrity Protection**: Inspects PDFs and DOCX files for hidden/vanish runs, microscopic text (`<= 2.5pt`), white/near-white text, off-page text, floating textboxes, and annotations.
- **Scanned Document OCR**: Automatically rescues scanned/image PDFs via local EasyOCR or cloud Vision OCR.
- **AI Career Coach & PDF Export**: Generates actionable recommendations, learning paths for missing skills, and downloadable PDF evaluation reports.

