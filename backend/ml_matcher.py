from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
import re
import numpy as np
from nlp_extractor import lemmatize_text

# Global lazy-loaded SentenceTransformer embedder cache
_embedder = None
_embedder_attempted = False

def get_sentence_embedder():
    """Lazy load SentenceTransformer model 'all-MiniLM-L6-v2' on demand"""
    global _embedder, _embedder_attempted
    if not _embedder_attempted:
        _embedder_attempted = True
        try:
            from sentence_transformers import SentenceTransformer
            _embedder = SentenceTransformer("all-MiniLM-L6-v2")
        except Exception as e:
            print(f"[Info] SentenceTransformer not loaded (will use lemmatized TF-IDF fallback): {e}")
            _embedder = None
    return _embedder

def compute_embedding_similarity(text1: str, text2: str) -> float:
    """
    Semantic embedding similarity using all-MiniLM-L6-v2.
    Recognizes semantic paraphrases (e.g. 'led engineering team' vs 'managed developers').
    Returns similarity score between 0.0 and 100.0%.
    """
    if not text1 or not text2:
        return 0.0

    embedder = get_sentence_embedder()
    if embedder is None:
        return -1.0  # Sentinel indicating embedding model is unavailable

    try:
        # Cap text to 1000 tokens for inference speed
        e1 = embedder.encode(text1[:3000], convert_to_numpy=True, normalize_embeddings=True)
        e2 = embedder.encode(text2[:3000], convert_to_numpy=True, normalize_embeddings=True)
        sim = float(np.dot(e1, e2))
        return round(max(0.0, min(100.0, sim * 100)), 2)
    except Exception as e:
        print(f"[Warning] Embedding calculation error: {e}")
        return -1.0

def tfidf_match_score(resume_text: str, job_text: str, use_lemmatization: bool = True) -> float:
    """
    Calculate text similarity score using TF-IDF with bi-grams + Cosine Similarity.
    Applies spaCy lemmatization so word variants ('manage' / 'managed' / 'management') match.
    Guards against empty documents, stopword-only texts, and vocabulary errors.
    """
    if not resume_text or not job_text:
        return 0.0

    r_text = lemmatize_text(resume_text) if use_lemmatization else resume_text
    j_text = lemmatize_text(job_text) if use_lemmatization else job_text

    resume_words = [w for w in re.split(r'\s+', r_text.strip()) if len(w) > 1]
    job_words = [w for w in re.split(r'\s+', j_text.strip()) if len(w) > 1]
    if len(resume_words) < 3 or len(job_words) < 3:
        return 0.0

    vectorizer = TfidfVectorizer(
        stop_words='english',
        ngram_range=(1, 2),
        min_df=1
    )
    try:
        tfidf_matrix = vectorizer.fit_transform([r_text, j_text])
        score = cosine_similarity(tfidf_matrix[0:1], tfidf_matrix[1:2])[0][0]
        return round(float(score) * 100, 2)
    except ValueError:
        # Happens when documents only contain stopwords
        return 0.0
    except Exception:
        return 0.0

def semantic_match_score(resume_skills: list, job_skills: list) -> float:
    """
    Calculate skill alignment score.
    Uses target requirement coverage (80% weight) + Jaccard similarity (20% weight).
    """
    if not job_skills:
        return 0.0
        
    resume_set = set([s.lower().strip() for s in resume_skills if s.strip()])
    job_set = set([s.lower().strip() for s in job_skills if s.strip()])
    
    if not job_set:
        return 0.0

    matching = resume_set.intersection(job_set)
    union = resume_set.union(job_set)

    # 1. Target requirement coverage (percentage of required skills met)
    req_coverage = (len(matching) / len(job_set)) * 100

    # 2. Jaccard similarity for overall profile alignment
    jaccard = (len(matching) / len(union)) * 100 if union else 0.0

    # Weighted blend: 80% coverage + 20% Jaccard
    blended_score = (0.80 * req_coverage) + (0.20 * jaccard)
    return round(float(blended_score), 2)

def get_missing_skills(resume_skills: list, job_skills: list) -> list:
    """Find skills in job description that are missing from candidate's resume"""
    resume_set = set([s.lower().strip() for s in resume_skills if s.strip()])
    job_set = set([s.lower().strip() for s in job_skills if s.strip()])
    missing = job_set - resume_set
    return sorted(list(missing))

def get_matching_skills(resume_skills: list, job_skills: list) -> list:
    """Find skills that match between resume and job description"""
    resume_set = set([s.lower().strip() for s in resume_skills if s.strip()])
    job_set = set([s.lower().strip() for s in job_skills if s.strip()])
    matching = resume_set & job_set
    return sorted(list(matching))

def generate_keyword_heatmap(resume_text: str, job_text: str, matching_skills: list) -> list:
    """
    Generate keyword heatmap items indicating terms that positively contributed
    to the match score (Feature 10: Keyword Heatmap).
    """
    heatmap_items = []
    seen = set()

    # 1. First add explicit matching skills (highest positive contribution)
    for skill in matching_skills:
        skill_clean = skill.lower().strip()
        if skill_clean and skill_clean not in seen:
            seen.add(skill_clean)
            count = len(re.findall(rf'\b{re.escape(skill_clean)}\b', resume_text, re.IGNORECASE))
            heatmap_items.append({
                "term": skill_clean,
                "type": "skill",
                "importance": 1.0,
                "occurrences": max(1, count),
                "label": "Required Skill Match"
            })

    # 2. Extract shared keywords using TF-IDF weights
    try:
        vec = TfidfVectorizer(stop_words='english', max_features=40, ngram_range=(1, 2))
        matrix = vec.fit_transform([resume_text, job_text])
        feature_names = vec.get_feature_names_out()
        r_weights = matrix[0].toarray()[0]
        j_weights = matrix[1].toarray()[0]

        for idx, term in enumerate(feature_names):
            if r_weights[idx] > 0.05 and j_weights[idx] > 0.05:
                term_clean = term.lower().strip()
                if term_clean not in seen and len(term_clean) > 2:
                    seen.add(term_clean)
                    combined_weight = round(float(r_weights[idx] * j_weights[idx]), 3)
                    heatmap_items.append({
                        "term": term_clean,
                        "type": "keyword",
                        "importance": min(0.9, max(0.4, combined_weight * 5)),
                        "occurrences": len(re.findall(rf'\b{re.escape(term_clean)}\b', resume_text, re.IGNORECASE)),
                        "label": "Shared Context Keyword"
                    })
    except Exception:
        pass

    # Sort heatmap by importance descending
    heatmap_items.sort(key=lambda x: x["importance"], reverse=True)
    return heatmap_items[:25]

def calculate_final_score(tfidf_score: float, semantic_score: float, embedding_score: float = -1.0) -> float:
    """
    Combine TF-IDF keyword overlap, semantic skill coverage, and sentence embeddings (Item 7):
    - If Sentence-Transformers is available:
      25% TF-IDF + 35% Sentence Embeddings + 40% Skill Requirement Coverage
    - Fallback:
      40% TF-IDF + 60% Skill Requirement Coverage
    """
    if embedding_score >= 0:
        final = (0.25 * tfidf_score) + (0.35 * embedding_score) + (0.40 * semantic_score)
    else:
        final = (0.40 * tfidf_score) + (0.60 * semantic_score)

    return round(min(100.0, max(0.0, final)), 2)

def match_resume_to_job(
    resume_text: str,
    job_text: str,
    resume_skills: list,
    job_skills: list
) -> dict:
    """
    Main matching engine:
    - Calculates Lemmatized TF-IDF similarity (Item 8)
    - Calculates Sentence-Transformer embedding similarity (Item 7)
    - Calculates Skill Coverage & Jaccard alignment
    - Generates Keyword Heatmap weights (Item 10)
    - Distinguishes 'insufficient data' from 'genuinely low match' in verdict (Item 5)
    """
    tfidf_score = tfidf_match_score(resume_text, job_text, use_lemmatization=True)
    embedding_score = compute_embedding_similarity(resume_text, job_text)
    semantic_score = semantic_match_score(resume_skills, job_skills)
    final_score = calculate_final_score(tfidf_score, semantic_score, embedding_score)

    matching_skills = get_matching_skills(resume_skills, job_skills)
    missing_skills = get_missing_skills(resume_skills, job_skills)

    # Requirement coverage ratio
    coverage_ratio = round((len(matching_skills) / len(job_skills) * 100), 1) if job_skills else 0.0

    # CRITICAL FIX 5: Distinguish "insufficient data" from "genuinely low match"
    if len(job_skills) == 0 or len(resume_skills) == 0 or (len(job_skills) <= 1 and len(matching_skills) == 0 and tfidf_score < 8):
        verdict = "Not enough information to score this pair"
        verdict_status = "insufficient_data"
    else:
        verdict_status = "scored"
        if final_score >= 75:
            verdict = "Excellent Match! 🎉"
        elif final_score >= 50:
            verdict = "Good Match! 👍"
        elif final_score >= 30:
            verdict = "Partial Match 😐"
        else:
            verdict = "Low Match ❌"

    heatmap = generate_keyword_heatmap(resume_text, job_text, matching_skills)

    return {
        "tfidf_score": tfidf_score,
        "embedding_score": embedding_score if embedding_score >= 0 else None,
        "semantic_score": semantic_score,
        "final_score": final_score,
        "requirement_coverage": coverage_ratio,
        "matching_skills": matching_skills,
        "missing_skills": missing_skills,
        "total_required_skills": len(job_skills),
        "verdict": verdict,
        "verdict_status": verdict_status,
        "keyword_heatmap": heatmap
    }