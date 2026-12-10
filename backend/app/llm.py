"""Lightweight async LLM client supporting Gemini and OpenAI with temperature=0."""

import asyncio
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
            if resp.status_code in (429, 503) and attempt < 2:
                delay = 1.5 * (attempt + 1)
                logger.warning("Gemini transient error (%d); retrying in %.1fs.", resp.status_code, delay)
                await asyncio.sleep(delay)
                continue
            if resp.status_code == 429:
                logger.warning("Gemini rate limit (429) hit.")
            elif resp.status_code >= 500:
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
