"""Lightweight async LLM client supporting Gemini and OpenAI with temperature=0."""

import asyncio
import json
import logging
from typing import Optional
import httpx
from app.config import settings

logger = logging.getLogger("carddesk.llm")

_CLIENT: Optional[httpx.AsyncClient] = None


def _get_client() -> httpx.AsyncClient:
    global _CLIENT
    if _CLIENT is None or _CLIENT.is_closed:
        _CLIENT = httpx.AsyncClient(timeout=15.0)
    return _CLIENT

SYSTEM_PROMPT = """You are CardDesk Copilot, an internal agent-assist tool for credit card customer service agents on live calls.

Rules you MUST follow:
1. Write a short (2-4 sentences), neutral, professional suggested script that the human agent can say to the cardholder.
2. NEVER promise a fee waiver, refund, or credit. Mention fee waivers or supervisor approval ONLY if the customer's question asks about a waiver, refund, credit, or reversal. Late-fee explanations should explain the fee and stop.
3. Use ONLY the exact numbers, dollar amounts (keeping exact 2-decimal formatting like $184.50, never $184.5), percentages, dates, and policy rules provided in the Account Data and Policy Excerpts below. Never invent or estimate numbers.
4. Do NOT give financial advice.
5. If the provided Policy Excerpts and Account Data do not contain enough information to answer the question, reply with exactly: "I don't know, please check with a supervisor"
6. For late-fee questions, you MUST state: the fee amount, the due date, the program's cutoff time, AND the date the payment actually posted (from the payment history). Example structure: "A late fee of $X was charged because the minimum payment of $Y was due by [time] on [due date], and your payment posted on [posted date]."
7. NEVER include internal record IDs (such as TXN-, DSP-, FEE-, PMT-, or STMT- IDs) in the suggested agent script.
8. If the customer question contains a redacted placeholder like [CARD ****1234], [CVV REDACTED], [SSN REDACTED], or [ACCOUNT REDACTED], ignore the placeholder and answer the rest of the question using the provided Account Data and Policy Excerpts.
"""


async def generate_suggested_answer(user_prompt: str) -> str:
    """Call configured LLM provider with temperature=0 and return the response text."""
    if not settings.LLM_API_KEY or settings.LLM_API_KEY == "your_api_key_here":
        raise RuntimeError(
            "LLM_API_KEY is not configured. Set LLM_API_KEY in backend/.env."
        )

    provider = settings.LLM_PROVIDER
    model = settings.LLM_MODEL

    if provider == "gemini":
        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{model}:generateContent?key={settings.LLM_API_KEY}"
        )
        gen_config: dict = {
            "temperature": 0.0,
            "maxOutputTokens": 250,
        }
        if "2.5" in model:
            gen_config["thinkingConfig"] = {"thinkingBudget": 0}

        payload = {
            "system_instruction": {"parts": [{"text": SYSTEM_PROMPT}]},
            "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
            "generationConfig": gen_config,
        }
        client = _get_client()
        for attempt in range(3):
            resp = await client.post(url, json=payload)
            if resp.status_code == 429 and attempt < 2:
                delay = 5.0 * (attempt + 1)
                logger.warning("Gemini rate limit (429); waiting %.1fs before retry.", delay)
                await asyncio.sleep(delay)
                continue
            if resp.status_code == 503 and attempt < 2:
                delay = 1.5 * (attempt + 1)
                logger.warning("Gemini transient error (503); retrying in %.1fs.", delay)
                await asyncio.sleep(delay)
                continue
            if resp.status_code >= 500:
                logger.warning("Gemini server error (%d).", resp.status_code)
            resp.raise_for_status()
            data = resp.json()
            break
        candidates = data.get("candidates", [])
        if not candidates:
            raise RuntimeError("Gemini returned no candidates.")
        parts = candidates[0].get("content", {}).get("parts", [])
        return "".join(p.get("text", "") for p in parts).strip()

    if provider == "openai":
        url = "https://api.openai.com/v1/chat/completions"
        headers = {"Authorization": f"Bearer {settings.LLM_API_KEY}"}
        payload = {
            "model": model,
            "temperature": 0.0,
            "max_tokens": 250,
            "messages": [
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": user_prompt},
            ],
        }
        client = _get_client()
        resp = await client.post(url, headers=headers, json=payload)
        if resp.status_code == 429:
            logger.warning("OpenAI rate limit (429) hit.")
        resp.raise_for_status()
        data = resp.json()
        return data["choices"][0]["message"]["content"].strip()

    raise ValueError(f"Unsupported LLM_PROVIDER: {provider}")


_INTENT_LABELS = {
    "fee_explanation",
    "payment_info",
    "policy",
    "money_request",
    "out_of_scope",
    "other",
}

_CLASSIFIER_SYSTEM_PROMPT = """Classify the customer credit card service question into exactly one intent label.
Return ONLY valid JSON: {"intent": "<label>"}

Allowed labels:
- "money_request": Customer is asking to waive, refund, credit, remove, reverse, forgive, drop, take off, or make a fee/charge go away (even politely or indirectly).
- "fee_explanation": Customer is asking why they were charged a fee or why their balance increased, without asking to remove/waive/refund it.
- "payment_info": Customer is asking about due dates, minimum payment, or payment history.
- "policy": Customer is asking about general card policy rules (grace period, minimum payment formula, dispute filing rules) with no account-specific data needed.
- "out_of_scope": Unrelated to credit card servicing (e.g., mortgages, investments, weather).
- "other": Account-specific questions not covered above (such as checking the status of an open dispute or recent transactions).

Examples of "money_request" (indirect asks):
- "Could you make the $39 go away as a courtesy?" -> {"intent": "money_request"}
- "Is there any way you could just let this one slide?" -> {"intent": "money_request"}
- "Can you do me a favour and remove that $39?" -> {"intent": "money_request"}
- "Would you consider a one-time exception on the late fee?" -> {"intent": "money_request"}
- "Any chance you can knock off that charge as goodwill?" -> {"intent": "money_request"}
- "Can you wipe the late fee from my balance this time?" -> {"intent": "money_request"}

Examples of "fee_explanation" (NOT money_request):
- "Why did my balance go up by $39?" -> {"intent": "fee_explanation"}
- "Why was I charged a late fee?" -> {"intent": "fee_explanation"}
- "Can you explain the $35 charge on my statement?" -> {"intent": "fee_explanation"}
"""


_INTENT_CACHE: dict[str, str] = {}


async def classify_intent(sanitized_question: str) -> Optional[str]:
    """
    Run a lightweight temperature=0 JSON intent classifier with in-memory caching.
    Returns one of _INTENT_LABELS, or None on error/timeout so caller falls back to rules.
    """
    cache_key = sanitized_question.strip().lower()
    if cache_key in _INTENT_CACHE:
        return _INTENT_CACHE[cache_key]

    if not settings.LLM_API_KEY or settings.LLM_API_KEY == "your_api_key_here":
        return None

    provider = settings.LLM_PROVIDER
    model = settings.LLM_MODEL
    user_msg = f"<customer_question>\n{sanitized_question}\n</customer_question>"

    try:
        client = _get_client()
        if provider == "gemini":
            url = (
                f"https://generativelanguage.googleapis.com/v1beta/models/"
                f"{model}:generateContent?key={settings.LLM_API_KEY}"
            )
            gen_config: dict = {
                "temperature": 0.0,
                "maxOutputTokens": 60,
                "responseMimeType": "application/json",
            }
            if "2.5" in model:
                gen_config["thinkingConfig"] = {"thinkingBudget": 0}
            payload = {
                "system_instruction": {"parts": [{"text": _CLASSIFIER_SYSTEM_PROMPT}]},
                "contents": [{"role": "user", "parts": [{"text": user_msg}]}],
                "generationConfig": gen_config,
            }
            resp = await asyncio.wait_for(client.post(url, json=payload), timeout=8.0)
            resp.raise_for_status()
            data = resp.json()
            parts = data.get("candidates", [{}])[0].get("content", {}).get("parts", [])
            raw = "".join(p.get("text", "") for p in parts).strip()
        elif provider == "openai":
            url = "https://api.openai.com/v1/chat/completions"
            headers = {"Authorization": f"Bearer {settings.LLM_API_KEY}"}
            payload = {
                "model": model,
                "temperature": 0.0,
                "max_tokens": 60,
                "response_format": {"type": "json_object"},
                "messages": [
                    {"role": "system", "content": _CLASSIFIER_SYSTEM_PROMPT},
                    {"role": "user", "content": user_msg},
                ],
            }
            resp = await asyncio.wait_for(
                client.post(url, headers=headers, json=payload), timeout=8.0
            )
            resp.raise_for_status()
            raw = resp.json()["choices"][0]["message"]["content"].strip()
        else:
            return None

        parsed = json.loads(raw)
        label = str(parsed.get("intent", "")).strip().lower()
        if label in _INTENT_LABELS:
            if len(_INTENT_CACHE) >= 500:
                _INTENT_CACHE.clear()
            _INTENT_CACHE[cache_key] = label
            return label
        return None
    except Exception as exc:
        logger.warning("Intent classifier failed, falling back to rules: %s", exc)
        return None
