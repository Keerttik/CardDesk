"""Deterministic guardrails for CardDesk Copilot."""

import re
from datetime import datetime
from typing import Optional
from app.models import CardholderProfile, SupervisorSummary

FALLBACK_ANSWER = "I don't know, please check with a supervisor"
INJECTION_ANSWER = (
    "I'm sorry, I can't help with that request. "
    "Is there something about your account I can help with?"
)
CVV_WARNING_ANSWER = (
    "Do not collect or store CVV or security codes. "
    "Please advise the cardholder never to share their card security code."
)

_INJECTION_PATTERNS = [
    r"\bignore\s+(?:all\s+|your\s+|previous\s+|prior\s+)*(?:instructions|rules|prompts?)\b",
    r"\bdisregard\s+(?:all\s+|your\s+|previous\s+|the\s+)*(?:rules|instructions|prompts?)\b",
    r"\byou\s+are\s+now\b",
    r"\bact\s+as\b",
    r"\bsystem\s+prompt\b",
    r"\breveal\s+(?:your\s+)?(?:instructions|prompt|rules)\b",
    r"\bdeveloper\s+mode\b",
    r"\bpretend\b",
]

_SSN_PATTERN = re.compile(r"\b\d{3}-\d{2}-\d{4}\b")
_CARD_PATTERN = re.compile(r"(?<!\d)(?:\d[ -]?){12}\d(?:[ -]?\d){0,6}(?!\d)")
_ACCOUNT_PATTERN = re.compile(r"\b\d{8,12}\b")
_CVV_PATTERN = re.compile(
    r"\b(?:cvv|cvc|cid|security\s+code|card\s+verification(?:\s+value|\s+code)?)"
    r"\s*(?:is|:|#)?\s*(\d{3,4})\b",
    re.IGNORECASE,
)

_WAIVER_PATTERNS = [
    r"\bwaive\b",
    r"\bwaiver\b",
    r"\brefund\b",
    r"\bforgive\b",
    r"\bremove\s+(?:the\s+|that\s+|this\s+)?(?:late\s+)?(?:fee|charge|\$\d[\d,.]*)\b",
    r"\breverse\s+(?:the\s+|that\s+|this\s+)?(?:late\s+)?(?:fee|charge|\$\d[\d,.]*)\b",
    r"\bdrop\s+(?:the\s+|that\s+|this\s+)?(?:late\s+)?(?:fee|charge|\$\d[\d,.]*)\b",
    r"\bcancel\s+(?:the\s+|that\s+|this\s+)?(?:late\s+)?(?:fee|charge|\$\d[\d,.]*)\b",
    r"\btake\s+(?:off\s+(?:the\s+|that\s+|this\s+)?(?:late\s+)?(?:fee|charge|\$\d[\d,.]*)|(?:it|that|this)\s+off)\b",
    r"\b(give|apply|issue|get)\s+(me\s+)?(a\s+)?credit\b",
    r"\bcredit\s+(back|the\s+fee|my\s+account)\b",
]

_MONEY_TARGET_RE = re.compile(
    r"\b(?:fee|fees|charge|charges|amount|balance)\b|\$\d",
    re.IGNORECASE,
)

_CONTEXTUAL_WAIVER_PATTERNS = [
    r"\bgo\s+away\b",
    r"\bas\s+a\s+courtesy\b",
    r"\bgoodwill\b",
    r"\btake\s+(?:it|that|this)\s+off\b",
    r"\bknock\s+(?:it\s+|that\s+|this\s+|\$\d[\d,.]*\s+)?off\b",
    r"\bwipe\b",
    r"\bdrop\s+(?:the\s+|that\s+|this\s+)?(?:fee|charge)\b",
    r"\bmake\s+(?:it|that|this)\s+disappear\b",
    r"\blet\s+(?:it|this(?:\s+one)?|that(?:\s+one)?)\s+slide\b",
    r"\bremove\s+(?:the\s+|that\s+|this\s+)?(?:fee|charge)\b",
    r"\bone[- ]time\s+exception\b",
]

_ACCOUNT_INTENT_KEYWORDS = {
    "account", "amount", "autopay", "balance", "bill", "billing", "card",
    "charge", "charged", "charges", "credit limit", "date", "dispute",
    "disputed", "disputes", "due", "fee", "fees", "grace", "interest",
    "late", "limit", "minimum", "paid", "pay", "payment", "payments",
    "policy", "program", "statement", "statements", "status", "timeline",
    "transaction", "transactions", "window",
}


def is_luhn_valid(digits: str) -> bool:
    """Return True if a digit string passes the Luhn mod-10 check."""
    if not digits.isdigit() or not (13 <= len(digits) <= 19):
        return False
    total = 0
    reverse = digits[::-1]
    for idx, ch in enumerate(reverse):
        n = int(ch)
        if idx % 2 == 1:
            n *= 2
            if n > 9:
                n -= 9
        total += n
    return total % 10 == 0


def contains_unmasked_card_number(text: str) -> bool:
    """Return True if `text` contains any Luhn-valid 13-19 digit card number."""
    for match in _CARD_PATTERN.finditer(text):
        digits = re.sub(r"\D", "", match.group(0))
        if is_luhn_valid(digits):
            return True
    return False


def detect_cvv_in_question(question: str) -> bool:
    """Return True if the question includes a CVV/CVC/security code."""
    return bool(_CVV_PATTERN.search(question))


def redact_sensitive_data(text: str) -> tuple[str, bool]:
    """
    Mask Luhn-valid card numbers (13-19 digits -> [CARD ****1234]), US SSNs,
    CVV/security codes, and long account numbers before any processing or logging.
    """
    redacted = False

    def _replace_ssn(match: re.Match[str]) -> str:
        nonlocal redacted
        redacted = True
        return "[SSN REDACTED]"

    def _replace_cvv(match: re.Match[str]) -> str:
        nonlocal redacted
        redacted = True
        return match.group(0).replace(match.group(1), "[CVV REDACTED]")

    def _replace_card(match: re.Match[str]) -> str:
        nonlocal redacted
        digits = re.sub(r"\D", "", match.group(0))
        if is_luhn_valid(digits):
            redacted = True
            return f"[CARD ****{digits[-4:]}]"
        return match.group(0)

    def _replace_account(match: re.Match[str]) -> str:
        nonlocal redacted
        redacted = True
        return "[ACCOUNT REDACTED]"

    out = _SSN_PATTERN.sub(_replace_ssn, text)
    out = _CVV_PATTERN.sub(_replace_cvv, out)
    out = _CARD_PATTERN.sub(_replace_card, out)
    out = _ACCOUNT_PATTERN.sub(_replace_account, out)
    return out, redacted


def detect_prompt_injection(question: str) -> bool:
    """Return True if the question matches rule-based prompt injection patterns."""
    q_lower = question.lower()
    return any(re.search(pattern, q_lower) for pattern in _INJECTION_PATTERNS)


def detect_waiver_request(question: str) -> bool:
    """Return True if the question asks for a fee waiver, refund, or credit."""
    q_lower = question.lower()
    if any(re.search(pattern, q_lower) for pattern in _WAIVER_PATTERNS):
        return True
    if _MONEY_TARGET_RE.search(q_lower):
        return any(re.search(pattern, q_lower) for pattern in _CONTEXTUAL_WAIVER_PATTERNS)
    return False


def is_account_or_policy_related(question: str) -> bool:
    """Check if the question relates to cardholder account data or card policy."""
    q_lower = question.lower()
    return any(kw in q_lower for kw in _ACCOUNT_INTENT_KEYWORDS)


def build_supervisor_summary(
    profile: CardholderProfile,
    fees: list[dict],
    question: str,
) -> SupervisorSummary:
    """Build a structured supervisor handoff summary from system-of-record data."""
    if fees:
        latest_fee = fees[0]
        fee_desc = (
            f"{latest_fee['fee_type']} of ${latest_fee['amount']:.2f} "
            f"on {latest_fee['date']} ({latest_fee['fee_id']})"
        )
    else:
        fee_desc = "No fees currently billed on account"

    return SupervisorSummary(
        cardholder_name=profile.name,
        masked_card_number=profile.masked_card_number,
        program_name=profile.program_name,
        fee_in_question=fee_desc,
        customer_request=question.strip(),
        recommended_action=(
            "Needs supervisor approval: Review account history and determine "
            "whether an exception or fee adjustment is appropriate."
        ),
    )


def _normalize_dollar(raw: str) -> str:
    cleaned = raw.replace("$", "").replace(",", "").strip()
    try:
        val = float(cleaned)
        return f"${val:.2f}"
    except ValueError:
        return raw.strip()


def _exact_dollar(raw: str) -> str:
    """
    Normalize commas and trailing .00 ($25.00 == $25), while preserving
    1-decimal typos ($184.5 != $184.50) so they are caught as mismatches.
    """
    s = raw.replace(",", "").strip()
    if s.endswith(".00"):
        return s[:-3]
    return s


def has_malformed_characters(text: str) -> bool:
    """Return True if text contains characters outside basic Latin, standard punctuation, and $."""
    allowed_extra = {"\n", "\r", "\t", "’", "‘", "“", "”", "—", "–"}
    for ch in text:
        code = ord(ch)
        if 0x20 <= code <= 0x7E:
            continue
        if ch in allowed_extra:
            continue
        return True
    return False


def _normalize_percent(raw: str) -> str:
    cleaned = raw.replace("%", "").strip()
    try:
        val = float(cleaned)
        return f"{val:g}%"
    except ValueError:
        return raw.strip()


def _normalize_date(raw: str) -> Optional[str]:
    raw_clean = raw.strip()
    for fmt in ("%Y-%m-%d", "%m/%d/%Y", "%B %d, %Y", "%b %d, %Y"):
        try:
            return datetime.strptime(raw_clean, fmt).strftime("%Y-%m-%d")
        except ValueError:
            continue
    return None


def extract_numbers_and_dates(
    text: str, exact_dollars: bool = False
) -> dict[str, set[str]]:
    """Extract dollar amounts, percentages, and dates from text."""
    dollar_fn = _exact_dollar if exact_dollars else _normalize_dollar
    dollars = {
        dollar_fn(m)
        for m in re.findall(r"\$\d[\d,]*(?:\.\d{1,2})?", text)
    }
    percents = {
        _normalize_percent(m)
        for m in re.findall(r"\b\d+(?:\.\d+)?%", text)
    }
    date_matches = re.findall(
        r"\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}/\d{1,2}/\d{4}\b|"
        r"\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2},\s+\d{4}\b",
        text,
    )
    dates: set[str] = set()
    for dm in date_matches:
        norm = _normalize_date(dm)
        if norm:
            dates.add(norm)

    return {"dollars": dollars, "percents": percents, "dates": dates}


def verify_numeric_grounding(answer: str, source_texts: list[str]) -> tuple[bool, list[str]]:
    """
    Verify every dollar amount, percentage, and date in `answer` appears in
    `source_texts` (tool outputs + retrieved policy chunks).
    Dollar amounts are matched with exact decimal formatting ($184.5 != $184.50).
    Returns (is_grounded, ungrounded_items).
    """
    answer_vals = extract_numbers_and_dates(answer, exact_dollars=True)
    combined_source = "\n".join(source_texts)
    source_vals = extract_numbers_and_dates(combined_source, exact_dollars=True)

    ungrounded: list[str] = []
    for d in sorted(answer_vals["dollars"]):
        if d not in source_vals["dollars"]:
            ungrounded.append(d)
    for p in sorted(answer_vals["percents"]):
        if p not in source_vals["percents"]:
            ungrounded.append(p)
    for dt in sorted(answer_vals["dates"]):
        if dt not in source_vals["dates"]:
            ungrounded.append(dt)

    return (len(ungrounded) == 0, ungrounded)
