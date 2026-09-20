"""
AI Advisor & Skill Extractor
Backward-compatible wrapper routing to unified ai_advisor (OpenAI + Gemini)
"""

from ai_advisor import (
    is_ai_available,
    get_active_provider,
    get_provider_display_name,
    extract_skills_with_llm as extract_skills_with_gemini,
    get_career_advice,
    get_skill_resources,
    perform_vision_ocr
)

# Export backward-compatible flag
gemini_available = is_ai_available()