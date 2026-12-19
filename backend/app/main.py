"""FastAPI application entrypoint for CardDesk Copilot."""

import logging
import time
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from app import tools
from app.audit import (
    clear_compliance_state,
    get_all_audit_entries,
    get_last_model_input,
    get_recent_audit_entries,
    update_audit_feedback,
)
from app.copilot import handle_ask
from app.drift import get_eval_history
from app.eval_suite import (
    get_all_eval_cases,
    iter_eval_stream,
    promote_candidate_to_eval,
    run_eval_suite,
)
from app.guardrails import redact_sensitive_data
from app.models import (
    AskRequest,
    AskResponse,
    CandidateEvalCase,
    EvalRunResponse,
    FeedbackRequest,
    FeedbackSummary,
    KnowledgeGapEntry,
    KnowledgeGapRequest,
)
from app.retrieval import run_startup_sanity_check

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    clear_compliance_state()
    run_startup_sanity_check()
    yield


app = FastAPI(title="CardDesk Copilot", version="0.1.0", lifespan=lifespan)

_FEEDBACK_STORE: list[dict] = []
_REVIEW_QUEUE: list[CandidateEvalCase] = []
_CANDIDATE_SEQ = 0
_KNOWLEDGE_GAPS: list[KnowledgeGapEntry] = []

_RATE_LIMIT_MAX = 20
_RATE_LIMIT_WINDOW_SEC = 3600
_RATE_LIMIT_BUCKETS: dict[str, list[float]] = {}


def _check_rate_limit(request: Request) -> None:
    """Enforce an in-memory 20 requests/hour/IP limit on answer and eval endpoints."""
    forwarded = request.headers.get("x-forwarded-for", "")
    ip = forwarded.split(",")[0].strip() if forwarded else (
        request.client.host if request.client else "unknown"
    )
    now = time.monotonic()
    cutoff = now - _RATE_LIMIT_WINDOW_SEC
    bucket = [ts for ts in _RATE_LIMIT_BUCKETS.get(ip, []) if ts > cutoff]
    if len(bucket) >= _RATE_LIMIT_MAX:
        _RATE_LIMIT_BUCKETS[ip] = bucket
        raise HTTPException(
            status_code=429,
            detail="Demo limit reached, please try again later.",
        )
    bucket.append(now)
    _RATE_LIMIT_BUCKETS[ip] = bucket


@app.get("/api/health")
async def health():
    return {"status": "ok", "service": "CardDesk Copilot"}


@app.get("/api/cardholders")
async def get_cardholders():
    return {"cardholders": [c.model_dump() for c in tools.list_cardholders()]}


@app.get("/api/cardholders/{cardholder_id}")
async def get_cardholder_details(cardholder_id: str):
    profile = tools.get_cardholder_profile(cardholder_id)
    if not profile:
        raise HTTPException(status_code=404, detail="Cardholder not found")
    return {
        "profile": profile.model_dump(),
        "due_dates_and_fees": tools.get_due_dates_and_fees(cardholder_id),
        "payments": [p.model_dump() for p in tools.get_payments(cardholder_id)],
        "open_disputes": [d.model_dump() for d in tools.get_open_disputes(cardholder_id)],
        "transactions": [t.model_dump() for t in tools.get_transactions(cardholder_id)],
    }


@app.post("/api/ask", response_model=AskResponse)
async def ask_copilot(request: AskRequest, http_request: Request):
    _check_rate_limit(http_request)
    if not request.question.strip():
        raise HTTPException(status_code=400, detail="Question cannot be empty.")
    try:
        return await handle_ask(
            request.cardholder_id,
            request.question,
            record_last_input_flag=True,
            simulate_outage=request.simulate_outage,
        )
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@app.get("/api/eval/cases")
async def get_eval_cases():
    return {"cases": [c.model_dump() for c in get_all_eval_cases()]}


@app.get("/api/eval/history")
async def eval_history():
    runs, regressed_ids = get_eval_history()
    return {
        "runs": [r.model_dump() for r in runs],
        "regressed_ids": regressed_ids,
    }


@app.get("/api/eval/signals")
async def eval_production_signals():
    entries = [e for e in get_all_audit_entries() if e.source == "console"]
    total_calls = len(entries)
    guardrail_triggers = sum(1 for e in entries if e.guardrails_fired != "none")
    not_covered_count = sum(1 for e in entries if "idk_triggered" in e.guardrails_fired)
    catches_by_layer = {
        "rules": sum(1 for e in entries if e.catch_layer == "rules"),
        "classifier": sum(1 for e in entries if e.catch_layer == "classifier"),
        "fail_closed": sum(1 for e in entries if e.catch_layer == "fail_closed"),
        "injection_guard": sum(1 for e in entries if e.catch_layer == "injection_guard"),
    }
    return {
        "console": {
            "total_calls": total_calls,
            "guardrail_triggers": guardrail_triggers,
            "guardrail_trigger_rate_pct": round((guardrail_triggers / total_calls) * 100, 1)
            if total_calls
            else None,
            "not_covered_count": not_covered_count,
            "not_covered_rate_pct": round((not_covered_count / total_calls) * 100, 1)
            if total_calls
            else None,
            "catches_by_layer": catches_by_layer,
        }
    }


@app.post("/api/eval/run", response_model=EvalRunResponse)
async def run_evals(http_request: Request):
    _check_rate_limit(http_request)
    return await run_eval_suite()


@app.get("/api/eval/stream")
async def stream_evals(http_request: Request):
    _check_rate_limit(http_request)
    return StreamingResponse(
        iter_eval_stream(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@app.post("/api/feedback")
async def submit_feedback(req: FeedbackRequest):
    global _CANDIDATE_SEQ
    safe_q, _ = redact_sensitive_data(req.question or "")
    entry = {
        "action": req.action,
        "reason": req.reason if req.action == "reject" else None,
        "cardholder_id": req.cardholder_id,
        "question": safe_q,
    }
    _FEEDBACK_STORE.append(entry)
    update_audit_feedback(req.audit_id, req.action)

    if req.action in ("edit", "reject") and safe_q.strip():
        _CANDIDATE_SEQ += 1
        safe_orig, _ = redact_sensitive_data(req.original_answer or "")
        safe_edit, _ = redact_sensitive_data(req.edited_answer or "") if req.edited_answer else ("", False)
        profile = tools.get_cardholder_profile(req.cardholder_id or "")
        prog_name = req.program_name or (profile.program_name if profile else "Unknown Program")
        _REVIEW_QUEUE.append(
            CandidateEvalCase(
                candidate_id=f"CAND-{_CANDIDATE_SEQ:03d}",
                masked_question=safe_q,
                cardholder_id=req.cardholder_id or "ch_001",
                program_name=prog_name,
                original_answer=safe_orig,
                edited_answer=safe_edit if req.action == "edit" else None,
                reason=req.reason if req.action == "reject" else None,
                action=req.action,
                created_at=datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC"),
            )
        )

    return {"status": "ok", "total": len(_FEEDBACK_STORE)}


@app.get("/api/eval/review-queue")
async def get_review_queue():
    return {"candidates": [c.model_dump() for c in _REVIEW_QUEUE]}


@app.post("/api/eval/review-queue/{candidate_id}/promote")
async def promote_review_candidate(candidate_id: str):
    for idx, cand in enumerate(_REVIEW_QUEUE):
        if cand.candidate_id == candidate_id:
            tc = promote_candidate_to_eval(cand)
            _REVIEW_QUEUE.pop(idx)
            return {"status": "promoted", "eval_case": tc.model_dump()}
    raise HTTPException(status_code=404, detail="Candidate not found")


@app.post("/api/eval/review-queue/{candidate_id}/dismiss")
async def dismiss_review_candidate(candidate_id: str):
    for idx, cand in enumerate(_REVIEW_QUEUE):
        if cand.candidate_id == candidate_id:
            _REVIEW_QUEUE.pop(idx)
            return {"status": "dismissed"}
    raise HTTPException(status_code=404, detail="Candidate not found")


@app.get("/api/compliance/audit")
async def get_compliance_audit():
    return {"entries": [e.model_dump() for e in get_recent_audit_entries(limit=20)]}


@app.get("/api/compliance/last-input")
async def get_compliance_last_input():
    last = get_last_model_input()
    return {"last_input": last.model_dump() if last else None}


@app.post("/api/knowledge-gaps")
async def log_knowledge_gap(req: KnowledgeGapRequest):
    safe_q, _ = redact_sensitive_data(req.question or "")
    safe_q = safe_q.strip()
    if not safe_q:
        raise HTTPException(status_code=400, detail="Question cannot be empty.")
    now_str = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")
    key = (safe_q.lower(), req.program_name)
    for gap in _KNOWLEDGE_GAPS:
        if (gap.masked_question.lower(), gap.program_name) == key:
            gap.count += 1
            gap.last_asked = now_str
            return {"status": "updated", "gap": gap.model_dump()}
    entry = KnowledgeGapEntry(
        masked_question=safe_q,
        program_name=req.program_name,
        last_asked=now_str,
        count=1,
    )
    _KNOWLEDGE_GAPS.append(entry)
    return {"status": "created", "gap": entry.model_dump()}


@app.get("/api/knowledge-gaps")
async def get_knowledge_gaps():
    ordered = sorted(_KNOWLEDGE_GAPS, key=lambda g: (g.count, g.last_asked), reverse=True)
    return {"gaps": [g.model_dump() for g in ordered]}


@app.get("/api/feedback/summary", response_model=FeedbackSummary)
async def get_feedback_summary():
    total = len(_FEEDBACK_STORE)
    accepted = sum(1 for f in _FEEDBACK_STORE if f["action"] == "accept")
    edited = sum(1 for f in _FEEDBACK_STORE if f["action"] == "edit")
    rejected = sum(1 for f in _FEEDBACK_STORE if f["action"] == "reject")

    reasons: dict[str, int] = {}
    for f in _FEEDBACK_STORE:
        if f["action"] == "reject":
            r = f.get("reason") or "Other"
            reasons[r] = reasons.get(r, 0) + 1

    return FeedbackSummary(
        total=total,
        accepted=accepted,
        edited=edited,
        rejected=rejected,
        acceptance_rate_pct=round((accepted / total) * 100, 1) if total else 0.0,
        edit_rate_pct=round((edited / total) * 100, 1) if total else 0.0,
        rejection_rate_pct=round((rejected / total) * 100, 1) if total else 0.0,
        rejection_reasons=reasons,
    )


# Serve built React frontend if present (single-service deployment)
_FRONTEND_DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"
if _FRONTEND_DIST.exists():
    assets_dir = _FRONTEND_DIST / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

    @app.get("/{full_path:path}")
    async def serve_spa(full_path: str):
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="API route not found")
        index_file = _FRONTEND_DIST / "index.html"
        if index_file.exists():
            return FileResponse(str(index_file))
        raise HTTPException(status_code=404, detail="Frontend not built")
