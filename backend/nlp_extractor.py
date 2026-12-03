import spacy
import re
from collections import OrderedDict

# Load spaCy model with graceful fallback
try:
    nlp = spacy.load("en_core_web_sm")
except Exception:
    try:
        import spacy.cli
        spacy.cli.download("en_core_web_sm")
        nlp = spacy.load("en_core_web_sm")
    except Exception:
        nlp = spacy.blank("en")

# Canonical Aliases Map: maps variants to a standardized canonical skill name
SKILL_ALIASES = {
    "node.js": "nodejs",
    "node js": "nodejs",
    "nodejs": "nodejs",
    "react.js": "react",
    "reactjs": "react",
    "vue.js": "vue",
    "vuejs": "vue",
    "next.js": "next.js",
    "nextjs": "next.js",
    "k8s": "kubernetes",
    "golang": "go",
    "postgres": "postgresql",
    "postgres sql": "postgresql",
    "mongo": "mongodb",
    "ci/cd": "ci/cd",
    "ci-cd": "ci/cd",
    "ci cd": "ci/cd",
    "problem-solving": "problem solving",
    "problem solving": "problem solving",
    "team-work": "teamwork",
    "teamwork": "teamwork",
    "spring-boot": "spring boot",
    "springboot": "spring boot",
    "spring boot": "spring boot",
    "dot net": ".net",
    "dotnet": ".net",
    ".net": ".net",
    "asp.net": ".net",
    "restful api": "rest api",
    "restful apis": "rest api",
    "rest apis": "rest api",
    "rest api": "rest api",
    "scikit learn": "scikit-learn",
    "sklearn": "scikit-learn",
    "scikit-learn": "scikit-learn",
    "deeplearning": "deep learning",
    "deep learning": "deep learning",
    "machinelearning": "machine learning",
    "machine learning": "machine learning",
    "generative-ai": "generative ai",
    "gen ai": "generative ai",
    "genai": "generative ai",
    "github action": "github actions",
    "github actions": "github actions",
    "tailwind css": "tailwind",
    "tailwindcss": "tailwind",
    "tailwind": "tailwind"
}

# Expanded Taxonomy: Curated Skills across Modern Tech Stacks and Methodologies
SKILLS_DB = [
    # Programming Languages
    "python", "javascript", "typescript", "java", "c++", "c#", "go", "rust",
    "ruby", "php", "swift", "kotlin", "scala", "r", "dart", "shell", "bash",
    "powershell", "sql", "html", "css", "sass", "less", "solidity",

    # Web & Frontend Frameworks
    "react", "next.js", "angular", "vue", "svelte", "redux", "zustand",
    "tailwind", "bootstrap", "webpack", "vite", "three.js", "webgl",
    "jquery", "responsive design", "ui/ux",

    # Backend & Microservices
    "nodejs", "express", "nestjs", "fastapi", "django", "flask", "spring boot",
    ".net", "ruby on rails", "laravel", "graphql", "rest api", "grpc",
    "websockets", "microservices", "serverless",

    # Databases & Caching
    "postgresql", "mysql", "mongodb", "redis", "sqlite", "cassandra",
    "dynamodb", "elasticsearch", "neo4j", "snowflake", "bigquery", "mariadb",
    "prisma", "sqlalchemy", "hibernate", "supabase", "firebase", "couchbase",
    "clickhouse", "pinecone", "chromadb", "weaviate", "milvus",

    # Cloud, DevOps & Infrastructure
    "aws", "azure", "gcp", "docker", "kubernetes", "terraform", "ansible",
    "helm", "jenkins", "github actions", "gitlab ci", "ci/cd", "prometheus",
    "grafana", "nginx", "apache", "linux", "cloudflare", "datadog", "new relic",
    "rabbitmq", "celery", "sqs", "pulumi", "cloudformation",

    # AI, ML & Data Science
    "machine learning", "deep learning", "nlp", "computer vision", "generative ai",
    "llm", "tensorflow", "pytorch", "scikit-learn", "keras", "pandas", "numpy",
    "matplotlib", "seaborn", "opencv", "huggingface", "langchain", "llamaindex", "rag",
    "transformers", "data analysis", "data engineering", "apache spark",
    "kafka", "airflow", "dbt", "databricks", "vector databases",

    # Mobile Development
    "react native", "flutter", "ios", "android", "swiftui", "jetpack compose",

    # Testing & Security
    "jest", "cypress", "playwright", "selenium", "pytest", "junit", "vitest",
    "unit testing", "integration testing", "oauth", "jwt", "cybersecurity",
    "sonarqube", "postman", "swagger",

    # Methodologies & Soft Skills
    "agile", "scrum", "kanban", "jira", "git", "leadership", "communication",
    "problem solving", "teamwork", "critical thinking", "mentoring",
    "project management", "system design"
]

def normalize_skill(skill: str) -> str:
    """Normalize skill name using canonical alias mapping"""
    cleaned = skill.strip().lower()
    return SKILL_ALIASES.get(cleaned, cleaned)

def build_skill_pattern(skill: str) -> re.Pattern:
    """
    Build a regex pattern with strict word-boundary protection to avoid false positives:
    - Avoids 'go' matching in 'google', 'algorithm', 'mango'
    - Avoids 'java' matching in 'javascript'
    - Avoids 'c' matching in 'c#', 'c++', 'react', etc.
    - Handles special characters like 'c#', 'c++', '.net', 'ci/cd', 'next.js', 'node.js'
    """
    skill_lower = skill.strip().lower()

    if skill_lower == "c#":
        return re.compile(r'(?<![\w#+])c#(?:[0-9]+)?(?![a-zA-Z#+])', re.IGNORECASE)
    elif skill_lower == "c++":
        return re.compile(r'(?<![\w#+])c\+\+(?:11|14|17|20|23)?(?![a-zA-Z#+])', re.IGNORECASE)
    elif skill_lower == ".net":
        return re.compile(r'(?<![\w])(?:\.net|dotnet|asp\.net)(?![\w])', re.IGNORECASE)
    elif skill_lower == "c":
        return re.compile(r'(?<![\w#+])\bc\b(?![\w#+])', re.IGNORECASE)
    elif skill_lower == "r":
        return re.compile(r'(?<![\w#+])\br\b(?![\w#+])', re.IGNORECASE)
    elif skill_lower == "go":
        return re.compile(r'\b(?:go|golang)\b(?![\w])', re.IGNORECASE)
    elif skill_lower == "java":
        return re.compile(r'\bjava\b(?!script|[\w])', re.IGNORECASE)
    elif skill_lower in ("ci/cd", "ci-cd"):
        return re.compile(r'\bci[\/\-]cd\b', re.IGNORECASE)
    elif skill_lower in ("next.js", "nextjs"):
        return re.compile(r'\bnext(?:\.js|js)\b', re.IGNORECASE)
    elif skill_lower in ("nodejs", "node.js"):
        return re.compile(r'\bnode(?:\.js|js)\b', re.IGNORECASE)
    elif skill_lower in ("react", "react.js", "reactjs"):
        return re.compile(r'\breact(?:\.js|js)?\b', re.IGNORECASE)
    elif skill_lower in ("vue", "vue.js", "vuejs"):
        return re.compile(r'\bvue(?:\.js|js)?\b', re.IGNORECASE)
    elif skill_lower == "kubernetes":
        return re.compile(r'\b(?:kubernetes|k8s)\b', re.IGNORECASE)
    elif skill_lower == "postgresql":
        return re.compile(r'\b(?:postgresql|postgres)\b', re.IGNORECASE)
    elif skill_lower == "mongodb":
        return re.compile(r'\b(?:mongodb|mongo)\b', re.IGNORECASE)
    elif skill_lower == "problem solving":
        return re.compile(r'\bproblem[\s\-]solving\b', re.IGNORECASE)
    elif skill_lower == "teamwork":
        return re.compile(r'\b(?:teamwork|team\-work)\b', re.IGNORECASE)
    elif skill_lower == "tailwind":
        return re.compile(r'\btailwind(?:css)?\b', re.IGNORECASE)
    else:
        # Strict word boundary with lookarounds to prevent boundary truncation
        escaped = re.escape(skill_lower)
        return re.compile(rf'(?<![\w]){escaped}(?![\w])', re.IGNORECASE)

# Cache precompiled patterns for default taxonomy
SKILL_PATTERNS = [(skill, build_skill_pattern(skill)) for skill in SKILLS_DB]

def extract_skills(text: str, custom_skills: list = None) -> list:
    """
    Extract skills from text using precompiled regex patterns with word boundary protections.
    Strictly avoids false positives (e.g. 'go' in 'google' or 'java' in 'javascript').
    Preserves specialized technical tokens like C#, C++, .NET.
    """
    if not text:
        return []

    found_skills = set()

    if custom_skills is not None:
        # Dynamic search using provided skill list (e.g. from Gemini LLM or external source)
        for skill in custom_skills:
            clean_s = skill.strip().lower()
            if not clean_s:
                continue
            pat = build_skill_pattern(clean_s)
            if pat.search(text):
                found_skills.add(normalize_skill(clean_s))
    else:
        for canonical_skill, pattern in SKILL_PATTERNS:
            if pattern.search(text):
                normalized = normalize_skill(canonical_skill)
                found_skills.add(normalized)

    return sorted(list(found_skills))

def lemmatize_text(text: str) -> str:
    """
    Lemmatize text using spaCy while preserving technical compound tokens
    (e.g., c#, c++, .net, react.js, node.js, ci/cd).
    Transforms words like 'managed', 'managing', 'management' to base forms like 'manage'
    so TF-IDF and semantic similarity comparisons treat them equivalently.
    """
    if not text:
        return ""

    # Replace special tokens with safe placeholders to protect them from tokenizer stripping
    placeholder_map = {
        r'(?<![\w#+])c#(?![a-zA-Z#+])': '__SKILL_CSHARP__',
        r'(?<![\w#+])c\+\+(?![a-zA-Z#+])': '__SKILL_CPP__',
        r'(?<![\w])(?:\.net|dotnet)(?![\w])': '__SKILL_DOTNET__',
        r'\bci[\/\-]cd\b': '__SKILL_CICD__',
        r'\bnode(?:\.js|js)\b': '__SKILL_NODEJS__',
        r'\bnext(?:\.js|js)\b': '__SKILL_NEXTJS__',
        r'\breact(?:\.js|js)\b': '__SKILL_REACTJS__'
    }

    protected_text = text
    for pattern, placeholder in placeholder_map.items():
        protected_text = re.sub(pattern, placeholder, protected_text, flags=re.IGNORECASE)

    # Process through spaCy pipeline (capped to 30k chars for speed)
    doc = nlp(protected_text[:30000])
    lemmatized_tokens = []

    for token in doc:
        if token.is_space:
            continue
        lemma = token.lemma_.lower().strip()
        # Restore placeholders
        if lemma == "__skill_csharp__":
            lemmatized_tokens.append("c#")
        elif lemma == "__skill_cpp__":
            lemmatized_tokens.append("c++")
        elif lemma == "__skill_dotnet__":
            lemmatized_tokens.append(".net")
        elif lemma == "__skill_cicd__":
            lemmatized_tokens.append("ci/cd")
        elif lemma == "__skill_nodejs__":
            lemmatized_tokens.append("nodejs")
        elif lemma == "__skill_nextjs__":
            lemmatized_tokens.append("next.js")
        elif lemma == "__skill_reactjs__":
            lemmatized_tokens.append("react")
        elif not token.is_stop and len(lemma) > 1 and lemma.isalnum():
            lemmatized_tokens.append(lemma)

    return " ".join(lemmatized_tokens)

def extract_entities(text: str) -> dict:
    """Use spaCy to extract named entities (organizations, locations, dates)"""
    if not text:
        return {"organizations": [], "locations": [], "dates": []}

    doc = nlp(text[:25000])  # Cap characters to maintain instant response
    entities = {
        "organizations": [],
        "locations": [],
        "dates": []
    }
    for ent in doc.ents:
        clean_name = ent.text.strip()
        if not clean_name:
            continue
        if ent.label_ == "ORG" and clean_name not in entities["organizations"]:
            entities["organizations"].append(clean_name)
        elif ent.label_ == "GPE" and clean_name not in entities["locations"]:
            entities["locations"].append(clean_name)
        elif ent.label_ == "DATE" and clean_name not in entities["dates"]:
            entities["dates"].append(clean_name)

    # Limit to top unique entries for clean UI display
    entities["organizations"] = entities["organizations"][:10]
    entities["locations"] = entities["locations"][:8]
    entities["dates"] = entities["dates"][:8]
    return entities

def extract_email(text: str) -> str:
    """Extract email address with RFC-compliant regex pattern"""
    if not text:
        return ""
    pattern = r'[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}'
    match = re.search(pattern, text)
    return match.group().lower() if match else ""

def extract_phone(text: str) -> str:
    """Extract phone number safely"""
    if not text:
        return ""
    pattern = r'(?:(?:\+?1\s*(?:[.-]\s*)?)?(?:\(\s*([2-9]1[02-9]|[2-9][02-8]1|[2-9][02-8][02-9])\s*\)|([2-9]1[02-9]|[2-9][02-8]1|[2-9][02-8][02-9]))\s*(?:[.-]\s*)?)?([2-9]1[02-9]|[2-9][02-8]1|[2-9][02-8]{2})\s*(?:[.-]\s*)?([0-9]{4})(?:\s*(?:#|x\.?|ext\.?|extension)\s*(\d+))?'
    match = re.search(pattern, text)
    if match and len(match.group().strip()) >= 10:
        return match.group().strip()
    
    # Fallback pattern for international numbers
    pattern_fallback = r'[\+]?[0-9]{1,3}[-\s\.]?[(]?[0-9]{2,4}[)]?[-\s\.]?[0-9]{3,4}[-\s\.]?[0-9]{3,4}'
    match_fallback = re.search(pattern_fallback, text)
    return match_fallback.group().strip() if match_fallback else ""

def extract_links(text: str) -> dict:
    """Extract professional profile links (LinkedIn, GitHub, Portfolio)"""
    linkedin_match = re.search(r'linkedin\.com/in/[\w\-]+', text, re.IGNORECASE)
    github_match = re.search(r'github\.com/[\w\-]+', text, re.IGNORECASE)
    return {
        "linkedin": f"https://{linkedin_match.group()}" if linkedin_match else "",
        "github": f"https://{github_match.group()}" if github_match else ""
    }

def extract_education(text: str) -> list:
    """Extract education degrees and qualifications"""
    if not text:
        return []
    education_patterns = [
        r'\b(?:bachelor|b\.s\.|b\.tech|b\.sc|b\.e\.|bca)\b',
        r'\b(?:master|m\.s\.|m\.tech|m\.sc|m\.e\.|mca|mba)\b',
        r'\b(?:phd|doctorate)\b',
        r'\b(?:associate degree|diploma)\b'
    ]
    found = []
    text_lower = text.lower()
    for pattern in education_patterns:
        matches = re.findall(pattern, text_lower)
        for m in matches:
            clean = m.replace(".", "").strip().upper()
            if clean not in found:
                found.append(clean)
    return found

def evaluate_ats_compatibility(
    text: str,
    page_count: int = 1,
    total_images: int = 0,
    tables_count: int = 0,
    has_multicol_layout: bool = False,
    non_standard_fonts: list = None
) -> dict:
    """
    Advanced ATS Compatibility Evaluator (Feature 12):
    Flags formatting issues that break real-world ATS parsers:
    - Tables / nested grid cells
    - Multi-column layouts
    - Embedded graphics/photos
    - Non-standard fonts
    - Standard section headers & contact info
    """
    text_lower = text.lower()
    checklist = []
    recommendations = []
    formatting_issues = []
    score = 100

    # 1. Contact Information Check
    email = extract_email(text)
    phone = extract_phone(text)
    links = extract_links(text)
    has_contact = bool(email and phone)

    if email and phone:
        checklist.append({"item": "Contact Details", "status": "pass", "desc": "Both email address and phone number cleanly extracted."})
    elif email or phone:
        checklist.append({"item": "Contact Details", "status": "warning", "desc": "Only partial contact info found (missing email or phone)."})
        score -= 10
        recommendations.append("Ensure both your professional email and contact phone are clearly placed in the header.")
    else:
        checklist.append({"item": "Contact Details", "status": "fail", "desc": "Neither email nor phone number could be parsed."})
        score -= 20
        recommendations.append("Add clear, plain-text contact information at the top of your resume.")

    # 2. Standard Section Headers Check
    has_exp = bool(re.search(r'\b(?:experience|employment|work history|career history)\b', text_lower))
    has_edu = bool(re.search(r'\b(?:education|academic|degrees|university|college)\b', text_lower))
    has_skills = bool(re.search(r'\b(?:skills|technical skills|technologies|competencies)\b', text_lower))
    has_summary = bool(re.search(r'\b(?:summary|profile|about me|objective)\b', text_lower))

    core_sections_found = sum([has_exp, has_edu, has_skills])
    if core_sections_found == 3:
        checklist.append({"item": "Standard Section Headers", "status": "pass", "desc": "Experience, Education, and Skills headers clearly identified."})
    elif core_sections_found >= 2:
        checklist.append({"item": "Standard Section Headers", "status": "warning", "desc": "Missing at least one core section header (Experience, Education, or Skills)."})
        score -= 15
        recommendations.append("Use standard ATS headers like 'Work Experience', 'Education', and 'Skills' rather than creative aliases.")
    else:
        checklist.append({"item": "Standard Section Headers", "status": "fail", "desc": "Core resume sections could not be reliably detected."})
        score -= 25
        recommendations.append("Structure your resume with standard heading titles (Experience, Education, Skills).")

    # 3. Document Length & Word Density Check
    words = len(text.split())
    if 350 <= words <= 1500:
        checklist.append({"item": "Content Length & Density", "status": "pass", "desc": f"Optimal resume length ({words} words across {page_count} page(s))."})
    elif words < 350:
        checklist.append({"item": "Content Length & Density", "status": "warning", "desc": f"Slightly brief content ({words} words). May lack sufficient keyword depth."})
        score -= 10
        recommendations.append("Expand on bullet points with quantified achievements and technologies used.")
    else:
        checklist.append({"item": "Content Length & Density", "status": "warning", "desc": f"High word count ({words} words). Consider condensing to 1-2 concise pages."})
        score -= 5

    # 4. Tables Check (Major ATS Parsing Hazard)
    if tables_count > 0:
        score -= min(20, tables_count * 10)
        formatting_issues.append({
            "type": "tables",
            "severity": "high",
            "issue": f"{tables_count} table(s) detected",
            "fix": "Convert tabular data into plain bullet points with clear text dividers."
        })
        checklist.append({
            "item": "Table-Free Layout",
            "status": "warning",
            "desc": f"Detected {tables_count} table(s). Complex tables often cause ATS column scrambling."
        })
        recommendations.append("Avoid using tables or grids for layout; use clean bulleted lists instead.")
    else:
        checklist.append({
            "item": "Table-Free Layout",
            "status": "pass",
            "desc": "No tables detected. Clean, linear flow friendly for ATS parsers."
        })

    # 5. Multi-Column Layout Check
    if has_multicol_layout:
        score -= 15
        formatting_issues.append({
            "type": "multi_column",
            "severity": "medium",
            "issue": "Multi-column layout detected",
            "fix": "Use a single-column layout so ATS software reads your resume from top to bottom."
        })
        checklist.append({
            "item": "Single-Column Flow",
            "status": "warning",
            "desc": "Multi-column layout detected. ATS readers may merge text horizontally across columns."
        })
        recommendations.append("Use a single-column format to ensure ATS systems parse sections in the intended order.")
    else:
        checklist.append({
            "item": "Single-Column Flow",
            "status": "pass",
            "desc": "Single-column format detected, ideal for linear top-to-bottom parsing."
        })

    # 6. Embedded Graphics / Images Check
    if total_images == 0:
        checklist.append({"item": "Image-Free Text", "status": "pass", "desc": "No embedded graphic blocks or icons interfering with text extraction."})
    elif total_images <= 2:
        checklist.append({"item": "Image-Free Text", "status": "pass", "desc": f"Low image count ({total_images} graphic elements). Minimal ATS parsing risk."})
    else:
        score -= 10
        formatting_issues.append({
            "type": "images",
            "severity": "medium",
            "issue": f"{total_images} images or graphic icons found",
            "fix": "Remove photos, charts, and decorative icons. Ensure all text is written in body text."
        })
        checklist.append({"item": "Image-Free Text", "status": "warning", "desc": f"Detected {total_images} embedded images/icons. Text inside graphics is invisible to ATS."})
        recommendations.append("Avoid placing key skills, contact info, or timelines inside graphics or image headers.")

    # 7. Non-Standard Fonts Check
    if non_standard_fonts and len(non_standard_fonts) > 0:
        score -= 10
        font_names = ", ".join(non_standard_fonts[:3])
        formatting_issues.append({
            "type": "fonts",
            "severity": "low",
            "issue": f"Non-standard fonts: {font_names}",
            "fix": "Stick to universal ATS-safe fonts (Arial, Calibri, Helvetica, Georgia, Garamond)."
        })
        checklist.append({
            "item": "Standard Font Families",
            "status": "warning",
            "desc": f"Detected non-standard font(s): {font_names}. May cause font substitution glitches."
        })
        recommendations.append(f"Use standard ATS-friendly fonts (Arial, Calibri, Times New Roman, Georgia) instead of {font_names}.")
    else:
        checklist.append({
            "item": "Standard Font Families",
            "status": "pass",
            "desc": "Standard, universally recognized fonts detected."
        })

    # 8. Professional Links Check
    if links["linkedin"] or links["github"]:
        checklist.append({"item": "Digital Profile Links", "status": "pass", "desc": "Professional profile (LinkedIn/GitHub) present."})
    else:
        checklist.append({"item": "Digital Profile Links", "status": "info", "desc": "No direct LinkedIn or GitHub URL detected."})
        recommendations.append("Include your LinkedIn profile and GitHub URL to enhance candidate credibility.")

    final_score = max(20, min(100, score))
    
    return {
        "score": final_score,
        "rating": "Excellent ATS Compatibility" if final_score >= 85 else
                  "Good ATS Compatibility" if final_score >= 70 else
                  "Moderate ATS Compatibility" if final_score >= 50 else
                  "Needs ATS Formatting Fixes",
        "has_contact": has_contact,
        "has_experience": has_exp,
        "has_education": has_edu,
        "has_skills": has_skills,
        "has_summary": has_summary,
        "tables_count": tables_count,
        "has_multicol_layout": has_multicol_layout,
        "formatting_issues": formatting_issues,
        "checklist": checklist,
        "recommendations": recommendations
    }

def analyze_resume(
    text: str,
    page_count: int = 1,
    total_images: int = 0,
    tables_count: int = 0,
    has_multicol_layout: bool = False,
    non_standard_fonts: list = None,
    custom_skills: list = None
) -> dict:
    """Full NLP and structural ATS analysis of resume"""
    return {
        "skills": extract_skills(text, custom_skills=custom_skills),
        "entities": extract_entities(text),
        "email": extract_email(text),
        "phone": extract_phone(text),
        "links": extract_links(text),
        "education": extract_education(text),
        "ats_compatibility": evaluate_ats_compatibility(
            text,
            page_count=page_count,
            total_images=total_images,
            tables_count=tables_count,
            has_multicol_layout=has_multicol_layout,
            non_standard_fonts=non_standard_fonts
        )
    }