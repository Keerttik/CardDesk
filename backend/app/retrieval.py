"""In-memory BM25/keyword policy retrieval, strictly filtered by program_id first."""

import logging
import math
import re
from collections import Counter
from app.data.mock_accounts import RAW_ACCOUNTS
from app.data.policies import POLICY_CHUNKS
from app.models import PolicyChunk

logger = logging.getLogger("carddesk.retrieval")

_STOPWORDS = {
    "a", "an", "and", "are", "as", "at", "be", "by", "can", "do", "for", "from",
    "get", "have", "how", "i", "if", "in", "is", "it", "me", "my", "of", "on",
    "or", "the", "this", "to", "was", "what", "when", "why", "will", "with", "you",
    "your",
}

_SYNONYMS: dict[str, list[str]] = {
    "charged": ["fee", "fees", "late"],
    "charge": ["fee", "dispute", "transaction"],
    "late": ["late", "due", "payment"],
    "owe": ["minimum", "balance", "payment"],
    "min": ["minimum"],
    "interest": ["grace", "period"],
    "claim": ["dispute", "disputes"],
    "fraud": ["dispute", "unauthorized"],
    "waive": ["waiver", "fee"],
    "refund": ["waiver", "fee"],
    "credit": ["waiver", "provisional"],
}


def _tokenize(text: str, expand: bool = False) -> list[str]:
    tokens = re.findall(r"[a-z0-9]+", text.lower())
    filtered = [t for t in tokens if t not in _STOPWORDS and len(t) > 1]
    if expand:
        expanded = list(filtered)
        for tok in filtered:
            expanded.extend(_SYNONYMS.get(tok, []))
        return expanded
    return filtered


def retrieve_policy_chunks(
    question: str,
    program_id: str,
    top_k: int = 3,
    min_score: float = 0.5,
) -> list[tuple[PolicyChunk, float]]:
    """
    Filter chunks by program_id FIRST, then score with BM25 over that program's
    6 sections. Never returns chunks from any other program.
    """
    q_lower = question.lower()
    mentions_waiver = any(
        kw in q_lower
        for kw in ("waive", "waiver", "refund", "credit", "reversal", "reverse", "forgive")
    )
    program_chunks = [
        c
        for c in POLICY_CHUNKS
        if c.program_id == program_id
        and (mentions_waiver or c.section_id != "fee_waiver_policy")
    ]
    if not program_chunks:
        return []

    query_tokens = _tokenize(question, expand=True)
    if not query_tokens:
        return []

    docs_tokens = [
        _tokenize(f"{c.section_title} {c.content}", expand=False)
        for c in program_chunks
    ]
    n_docs = len(program_chunks)
    avg_dl = sum(len(dt) for dt in docs_tokens) / max(n_docs, 1)

    df: Counter[str] = Counter()
    for dt in docs_tokens:
        for term in set(dt):
            df[term] += 1

    k1 = 1.5
    b = 0.75
    scored: list[tuple[PolicyChunk, float]] = []

    for chunk, dt in zip(program_chunks, docs_tokens):
        tf = Counter(dt)
        dl = len(dt)
        score = 0.0
        for q_term in query_tokens:
            if tf[q_term] == 0:
                continue
            idf = math.log((n_docs - df[q_term] + 0.5) / (df[q_term] + 0.5) + 1.0)
            num = tf[q_term] * (k1 + 1.0)
            den = tf[q_term] + k1 * (1.0 - b + b * (dl / max(avg_dl, 1.0)))
            score += idf * (num / den)

        # Boost exact section title keyword overlap
        title_tokens = set(_tokenize(chunk.section_title, expand=False))
        title_hits = len(title_tokens.intersection(query_tokens))
        if title_hits > 0:
            score += 0.6 * title_hits

        if score >= min_score:
            scored.append((chunk, round(score, 4)))

    scored.sort(key=lambda item: item[1], reverse=True)
    return scored[:top_k]


def run_startup_sanity_check() -> None:
    """Log startup sanity check for policy chunks, mock accounts, and program isolation."""
    programs = sorted({c.program_id for c in POLICY_CHUNKS})
    logger.info(
        "Sanity check: loaded %d policy chunks across %d programs (%s) and %d mock cardholders.",
        len(POLICY_CHUNKS),
        len(programs),
        ", ".join(programs),
        len(RAW_ACCOUNTS),
    )
    for pid in programs:
        hits = retrieve_policy_chunks("Why was I charged a late fee?", program_id=pid, top_k=3)
        leaked = [c for c, _ in hits if c.program_id != pid]
        assert not leaked, f"Program isolation failed for {pid}: {leaked}"
    off_policy = retrieve_policy_chunks("Can I get a mortgage?", program_id="northwind_home", top_k=3)
    logger.info(
        "Sanity check passed: program_id isolation verified; off-policy query returned %d chunks.",
        len(off_policy),
    )
