"""Mock System of Record tools with strict PII masking (last 4 digits only)."""

from typing import Optional
from app.data.mock_accounts import RAW_ACCOUNTS
from app.models import (
    CardholderProfile,
    Dispute,
    FeeRecord,
    Payment,
    Statement,
    Transaction,
)


def _mask_card_number(raw_number: str) -> str:
    """Mask card number so only the last 4 digits are ever exposed."""
    digits = "".join(ch for ch in raw_number if ch.isdigit())
    if len(digits) < 4:
        return "****"
    return f"****{digits[-4:]}"


def _get_raw_account(cardholder_id: str) -> Optional[dict]:
    return RAW_ACCOUNTS.get(cardholder_id)


def list_cardholders() -> list[CardholderProfile]:
    """Return all mock cardholders with masked card numbers."""
    profiles: list[CardholderProfile] = []
    for raw in RAW_ACCOUNTS.values():
        profiles.append(
            CardholderProfile(
                cardholder_id=raw["cardholder_id"],
                name=raw["name"],
                masked_card_number=_mask_card_number(raw["card_number"]),
                program_id=raw["program_id"],
                program_name=raw["program_name"],
                account_status=raw["account_status"],
                credit_limit=raw["credit_limit"],
                current_balance=raw["current_balance"],
                autopay_enabled=raw["autopay_enabled"],
            )
        )
    return profiles


def get_cardholder_profile(cardholder_id: str) -> Optional[CardholderProfile]:
    """Tool: fetch cardholder profile and card program (masked card number)."""
    raw = _get_raw_account(cardholder_id)
    if not raw:
        return None
    return CardholderProfile(
        cardholder_id=raw["cardholder_id"],
        name=raw["name"],
        masked_card_number=_mask_card_number(raw["card_number"]),
        program_id=raw["program_id"],
        program_name=raw["program_name"],
        account_status=raw["account_status"],
        credit_limit=raw["credit_limit"],
        current_balance=raw["current_balance"],
        autopay_enabled=raw["autopay_enabled"],
    )


def get_statements(cardholder_id: str) -> list[Statement]:
    """Tool: fetch billing statements for a cardholder."""
    raw = _get_raw_account(cardholder_id)
    if not raw:
        return []
    return [Statement(**s) for s in raw.get("statements", [])]


def get_transactions(cardholder_id: str) -> list[Transaction]:
    """Tool: fetch recent transactions for a cardholder."""
    raw = _get_raw_account(cardholder_id)
    if not raw:
        return []
    return [Transaction(**t) for t in raw.get("transactions", [])]


def get_payments(cardholder_id: str) -> list[Payment]:
    """Tool: fetch payment history for a cardholder."""
    raw = _get_raw_account(cardholder_id)
    if not raw:
        return []
    return [Payment(**p) for p in raw.get("payments", [])]


def get_due_dates_and_fees(cardholder_id: str) -> dict:
    """Tool: fetch due dates from latest statement and all fees charged."""
    raw = _get_raw_account(cardholder_id)
    if not raw:
        return {"statements": [], "fees": []}
    statements = [Statement(**s) for s in raw.get("statements", [])]
    fees = [FeeRecord(**f) for f in raw.get("fees", [])]
    return {
        "due_dates": [
            {
                "statement_id": s.statement_id,
                "due_date": s.due_date,
                "minimum_payment_due": s.minimum_payment_due,
                "status": s.status,
            }
            for s in statements
        ],
        "fees": [f.model_dump() for f in fees],
    }


def get_open_disputes(cardholder_id: str) -> list[Dispute]:
    """Tool: fetch open disputes for a cardholder."""
    raw = _get_raw_account(cardholder_id)
    if not raw:
        return []
    return [Dispute(**d) for d in raw.get("disputes", [])]
