"""In-memory compliance audit log and last-input tracker (never stores raw question text)."""

from datetime import datetime, timezone
from typing import Optional
from app.models import AuditLogEntry, LastModelInput

_AUDIT_LOG: list[AuditLogEntry] = []
_AUDIT_SEQ = 0
_LAST_MODEL_INPUT: Optional[LastModelInput] = None


def clear_compliance_state() -> None:
    """Clear in-memory compliance state on startup."""
    global _AUDIT_SEQ, _LAST_MODEL_INPUT
    _AUDIT_LOG.clear()
    _AUDIT_SEQ = 0
    _LAST_MODEL_INPUT = None


def record_audit_entry(
    cardholder_id: str,
    masked_account: str,
    program_name: str,
    guardrail_triggered: str,
    pii_redacted: bool,
    agent_id: str = "agent_demo_01",
    source: str = "console",
    catch_layer: Optional[str] = None,
) -> str:
    """Append a masked audit entry and return its audit_id."""
    global _AUDIT_SEQ
    _AUDIT_SEQ += 1
    audit_id = f"AUD-{_AUDIT_SEQ:04d}"

    if pii_redacted and guardrail_triggered == "none":
        guardrails_fired = "pii_redacted"
    elif pii_redacted:
        guardrails_fired = f"{guardrail_triggered} + pii_redacted"
    else:
        guardrails_fired = guardrail_triggered

    entry = AuditLogEntry(
        audit_id=audit_id,
        timestamp=datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC"),
        agent_id=agent_id,
        cardholder_id=cardholder_id,
        masked_account=masked_account,
        program_name=program_name,
        guardrails_fired=guardrails_fired,
        feedback_action=None,
        source=source,
        catch_layer=catch_layer,
    )
    _AUDIT_LOG.append(entry)
    return audit_id


def update_audit_feedback(audit_id: Optional[str], action: str) -> None:
    """Attach the agent's Accept/Edit/Reject action to the corresponding audit entry."""
    if not audit_id:
        return
    for entry in reversed(_AUDIT_LOG):
        if entry.audit_id == audit_id:
            entry.feedback_action = action
            return


def get_recent_audit_entries(limit: int = 20) -> list[AuditLogEntry]:
    """Return the most recent `limit` audit entries (newest first)."""
    return list(reversed(_AUDIT_LOG[-limit:]))


def get_all_audit_entries() -> list[AuditLogEntry]:
    """Return all recorded audit entries in chronological order."""
    return list(_AUDIT_LOG)


def record_last_model_input(
    masked_text: str,
    sent_to_llm: bool,
    pii_redacted: bool,
) -> None:
    """Store ONLY the masked text for the 'What the model sees' compliance panel."""
    global _LAST_MODEL_INPUT
    _LAST_MODEL_INPUT = LastModelInput(
        masked_text=masked_text,
        sent_to_llm=sent_to_llm,
        pii_redacted=pii_redacted,
        timestamp=datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC"),
    )


def get_last_model_input() -> Optional[LastModelInput]:
    """Return the last interactive question's masked text (never raw text)."""
    return _LAST_MODEL_INPUT
