"""FastAPI application entrypoint for CardDesk Copilot."""

import logging
from contextlib import asynccontextmanager
from pathlib import Path
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from app import tools
from app.copilot import handle_ask
from app.eval_suite import EVAL_CASES, run_eval_suite
from app.models import AskRequest, AskResponse, EvalRunResponse
from app.retrieval import run_startup_sanity_check

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    run_startup_sanity_check()
    yield


app = FastAPI(title="CardDesk Copilot", version="0.1.0", lifespan=lifespan)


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
async def ask_copilot(request: AskRequest):
    if not request.question.strip():
        raise HTTPException(status_code=400, detail="Question cannot be empty.")
    try:
        return await handle_ask(request.cardholder_id, request.question)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@app.get("/api/eval/cases")
async def get_eval_cases():
    return {"cases": [c.model_dump() for c in EVAL_CASES]}


@app.post("/api/eval/run", response_model=EvalRunResponse)
async def run_evals():
    return await run_eval_suite()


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
