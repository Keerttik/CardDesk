# CardDesk Copilot — Phase-Wise Implementation Plan

This plan translates [ProblemStatement.txt](file:///d:/Product%20Management%20job%20in%203%20months/CardDesk/ProblemStatement.txt) and [context.md](file:///d:/Product%20Management%20job%20in%203%20months/CardDesk/context.md) into a structured, incremental build and deployment roadmap.

---

## Architecture & Simplifications
- **Single-Service Deployment:** Python **FastAPI** backend serves both the `/api/*` endpoints and the built **React (Vite + TypeScript + Tailwind CSS)** frontend as static files. One Railway URL, no CORS setup needed.
- **In-Memory Policy Retrieval (No ChromaDB):** There are only ~18 policy chunks (3 programs × 6 sections). Use simple in-memory retrieval (keyword/BM25 scoring), **always filtered by `program_id` first** so a cardholder's question can never retrieve another program's chunks.
- **LLM Settings:**
  - `temperature = 0` for deterministic responses.
  - Fast model (`gemini-2.5-flash` / `gpt-4o-mini`) configured via environment variables (`LLM_API_KEY`, `LLM_MODEL`, `LLM_PROVIDER`).
  - Short (2–4 sentences), neutral answers written as a suggested script for the human agent, with no financial advice.
- **Startup Sanity Check:** Skip formal unit tests in Phase 2; log a startup sanity check verifying policy chunks, mock data, and `program_id` isolation. The Eval Panel covers end-to-end isolation and accuracy.

---

## Deterministic Guardrails
1. **Waiver / Refund / Credit Blocker (Pre-LLM):**
   - Detect requests via deterministic rules (keywords/patterns: `waive`, `refund`, `credit`, `remove the fee`, `reverse the charge`, `forgive`, etc.) **before** calling the LLM.
   - If triggered, skip normal generation and return status `"Needs supervisor approval"` with a short structured supervisor summary (cardholder, program, fee in question from the system of record, customer request) and `trace.guardrail_triggered = "waiver_blocked"`.
   - System prompt also instructs the LLM never to promise waivers as a second layer.
2. **Off-Policy Fallback (Pre-LLM):**
   - If retrieval finds no relevant section in the cardholder's program policy and no tool data applies, return `"I don't know, please check with a supervisor"` without calling the LLM (`trace.guardrail_triggered = "idk_triggered"`).
3. **Numeric Grounding Check (Post-Generation):**
   - Extract every dollar amount, percentage, and date from the generated answer.
   - Verify each one appears in the tool outputs or retrieved policy text.
   - If any number is not found, discard the answer, return `"I don't know, please check with a supervisor"`, and set `trace.guardrail_triggered = "ungrounded_number"`.
4. **PII Masking (Tool Layer):**
   - Mask card numbers at the tool layer (last 4 digits only, e.g., `****1234`). Neither the LLM nor the UI ever sees full card numbers.

---

## Build Order (Incremental Delivery)

### Step A: Backend Core (Phases 1–3)
**Scope:**
- Backend project structure, environment config, `.env.example`, `requirements.txt`.
- 3 program policy documents (6 sections each: payments & due dates, late fees, grace period, minimum payment, disputes, fee waiver policy):
  - **Northwind Home Card** (furniture retailer)
  - **Lumen Beauty Card** (beauty retailer)
  - **Trailhead Outdoor Card** (outdoor gear retailer)
- 6–8 mock cardholders across the 3 programs with statements, transactions, on-time & late payments, due dates, at least one late fee charged, one open dispute, and one recent payment posted after the due date.
- Mock System of Record tools with last-4 masking.
- In-memory BM25/keyword policy retrieval filtered by `program_id` + startup sanity check log.
- `/api/ask` endpoint with deterministic guardrails, citations, reasoning trace, and `latency_ms`.
- `/api/cardholders` endpoint for listing mock cardholders and account summaries.

**Stop & Test:** Verify API endpoints (`/api/health`, `/api/cardholders`, `/api/ask`) and core scenarios via HTTP requests.

---

### Step B: Basic Agent Console (Phase 4a)
**Scope:**
- Basic React (Vite + TypeScript + Tailwind) Agent Console served by FastAPI:
  - Cardholder selector + account summary
  - Question input box
  - Suggested answer card with prominent `latency_ms` (e.g., `"Answered in 1.8s"`)
  - Citations display + Reasoning trace panel
- End-to-end verification of 3 core demo scenarios:
  1. *"Why was I charged a late fee?"*
  3. *"Can you waive the fee?"*
  5. *"Can I get a mortgage?"*

**Stop & Test:** User tests the basic Agent Console in the browser on Scenarios 1, 3, and 5.

---

### Step C: Remaining Scenarios, UI Polish & Eval Panel (Phases 4b–5)
**Scope:**
- Verify remaining demo scenarios end to end:
  2. Late fee question for a cardholder on a different program (proving program-specific retrieval).
  4. *"What's the status of my dispute?"* (open dispute + program dispute timeline).
- UI Polish:
  - Quick-fill buttons for all 5 demo scenarios.
  - Clean generic **"CardDesk Copilot"** branding (no real company names, logos, or real retail brands).
- **Eval Panel (Deterministic Scoring, No LLM Judge):**
  - 12–15 test cases, each with: `question`, `cardholder_id`, `expected_program`, `expected_key_facts`, and `expected_guardrail` (`none` | `waiver_blocked` | `idk_triggered`).
  - Pass criteria: all `expected_key_facts` appear in the answer (case-insensitive), `expected_program` matches, and `expected_guardrail` matches.
  - `POST /api/eval/run` + Eval Panel UI showing **Accuracy %**, **Pass/Fail count**, and **Guardrail Pass Rate**.

**Stop & Test:** User tests all 5 demo scenarios and runs the 1-click Eval Panel.

---

### Step D: Deploy to Railway (Phase 6)
**Scope:**
- Single-service Railway configuration (`Dockerfile` / `railway.toml` / start command building frontend and running `uvicorn` on `$PORT`).
- Environment variables configured in Railway.
- Smoke test all 5 demo scenarios and the Eval Panel on the public Railway URL.

**Stop & Test:** Share live public demo link for final verification.
