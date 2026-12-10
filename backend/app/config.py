"""Application configuration loaded from environment variables."""

import os
from dotenv import load_dotenv

load_dotenv()


class Settings:
    """Runtime settings for CardDesk Copilot."""

    LLM_PROVIDER: str = os.getenv("LLM_PROVIDER", "gemini").strip().lower()
    LLM_MODEL: str = os.getenv("LLM_MODEL", "gemini-2.5-flash").strip()
    LLM_API_KEY: str = os.getenv("LLM_API_KEY", "").strip()
    PORT: int = int(os.getenv("PORT", "8000"))


settings = Settings()
