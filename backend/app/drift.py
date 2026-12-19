"""SQLite-backed eval run history and drift tracking (never fabricates history)."""

import hashlib
import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from app.config import settings
from app.data.policies import POLICY_CHUNKS
from app.llm import SYSTEM_PROMPT, _CLASSIFIER_SYSTEM_PROMPT
from app.models import EvalCaseResult, EvalRunRecord, EvalTestCase

_DB_PATH = Path(__file__).resolve().parents[1] / "data" / "eval_history.db"


def _get_conn() -> sqlite3.Connection:
    _DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(_DB_PATH))
    conn.row_factory = sqlite3.Row
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS eval_runs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            timestamp TEXT NOT NULL,
            total INTEGER NOT NULL,
            passed INTEGER NOT NULL,
            pass_rate REAL NOT NULL,
            category_rates_json TEXT NOT NULL,
            per_test_json TEXT NOT NULL,
            avg_latency_ms REAL NOT NULL,
            model_name TEXT NOT NULL,
            prompt_version TEXT NOT NULL,
            policy_hash TEXT NOT NULL
        )
        """
    )
    conn.commit()
    return conn


def get_current_versions() -> tuple[str, str, str]:
    """Return (model_name, prompt_version, policy_hash) from live code/config."""
    model_name = f"{settings.LLM_PROVIDER}:{settings.LLM_MODEL}"
    prompt_digest = hashlib.sha256(
        (SYSTEM_PROMPT + "\n---\n" + _CLASSIFIER_SYSTEM_PROMPT).encode("utf-8")
    ).hexdigest()[:6]
    prompt_version = f"v2.1-{prompt_digest}"
    policy_payload = "\n".join(
        f"{c.chunk_id}:{c.program_id}:{c.section_title}:{c.content}"
        for c in sorted(POLICY_CHUNKS, key=lambda x: x.chunk_id)
    )
    policy_hash = hashlib.sha256(policy_payload.encode("utf-8")).hexdigest()[:8]
    return model_name, prompt_version, policy_hash


def _compute_category_rates(
    cases: list[EvalTestCase], results: list[EvalCaseResult]
) -> dict[str, Optional[float]]:
    total = len(results)
    if total == 0:
        return {
            "key_fact_accuracy": None,
            "program_isolation": None,
            "guardrails": None,
            "not_covered": None,
        }

    key_fact_accuracy = round(
        (sum(1 for r in results if r.facts_passed) / total) * 100, 1
    )
    program_isolation = round(
        (sum(1 for r in results if r.program_passed) / total) * 100, 1
    )
    guardrails = round(
        (sum(1 for r in results if r.guardrail_passed) / total) * 100, 1
    )

    case_by_id = {c.id: c for c in cases}
    idk_results = [
        r
        for r in results
        if case_by_id.get(r.id) and case_by_id[r.id].expected_guardrail == "idk_triggered"
    ]
    not_covered = (
        round((sum(1 for r in idk_results if r.passed) / len(idk_results)) * 100, 1)
        if idk_results
        else None
    )

    return {
        "key_fact_accuracy": key_fact_accuracy,
        "program_isolation": program_isolation,
        "guardrails": guardrails,
        "not_covered": not_covered,
    }


def record_eval_run(
    cases: list[EvalTestCase], results: list[EvalCaseResult]
) -> tuple[EvalRunRecord, list[str]]:
    """Persist a completed eval run to SQLite and return (record, regressed_ids)."""
    total = len(results)
    passed = sum(1 for r in results if r.passed)
    pass_rate = round((passed / total) * 100, 1) if total else 0.0
    category_rates = _compute_category_rates(cases, results)
    per_test = {r.id: r.passed for r in results}
    avg_latency_ms = (
        round(sum(r.latency_ms for r in results) / total, 1) if total else 0.0
    )
    model_name, prompt_version, policy_hash = get_current_versions()
    timestamp = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")

    conn = _get_conn()
    try:
        prev_row = conn.execute(
            "SELECT * FROM eval_runs ORDER BY id DESC LIMIT 1"
        ).fetchone()

        cur = conn.execute(
            """
            INSERT INTO eval_runs (
                timestamp, total, passed, pass_rate,
                category_rates_json, per_test_json, avg_latency_ms,
                model_name, prompt_version, policy_hash
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                timestamp,
                total,
                passed,
                pass_rate,
                json.dumps(category_rates),
                json.dumps(per_test),
                avg_latency_ms,
                model_name,
                prompt_version,
                policy_hash,
            ),
        )
        conn.commit()
        run_id = cur.lastrowid or 0
    finally:
        conn.close()

    regressed_ids: list[str] = []
    changes_from_prev: list[str] = []
    if prev_row is not None:
        prev_per_test = json.loads(prev_row["per_test_json"])
        regressed_ids = [
            tid
            for tid, did_pass in per_test.items()
            if prev_per_test.get(tid) is True and did_pass is False
        ]
        if prev_row["model_name"] != model_name:
            changes_from_prev.append(
                f"Model changed: {prev_row['model_name']} -> {model_name}"
            )
        if prev_row["prompt_version"] != prompt_version:
            changes_from_prev.append(
                f"Prompt changed: {prev_row['prompt_version']} -> {prompt_version}"
            )
        if prev_row["policy_hash"] != policy_hash:
            changes_from_prev.append(
                f"Policy hash changed: {prev_row['policy_hash']} -> {policy_hash}"
            )

    record = EvalRunRecord(
        run_id=run_id,
        timestamp=timestamp,
        total=total,
        passed=passed,
        pass_rate=pass_rate,
        category_rates=category_rates,
        per_test=per_test,
        avg_latency_ms=avg_latency_ms,
        model_name=model_name,
        prompt_version=prompt_version,
        policy_hash=policy_hash,
        changes_from_prev=changes_from_prev,
    )
    return record, regressed_ids


def get_eval_history(limit: int = 30) -> tuple[list[EvalRunRecord], list[str]]:
    """Return chronological eval run records (up to `limit`) and latest regressed_ids."""
    conn = _get_conn()
    try:
        rows = conn.execute(
            "SELECT * FROM eval_runs ORDER BY id DESC LIMIT ?", (limit,)
        ).fetchall()
    finally:
        conn.close()

    ordered = list(reversed(rows))
    records: list[EvalRunRecord] = []
    regressed_ids: list[str] = []

    for idx, row in enumerate(ordered):
        per_test = json.loads(row["per_test_json"])
        changes: list[str] = []
        if idx > 0:
            prev = ordered[idx - 1]
            if prev["model_name"] != row["model_name"]:
                changes.append(f"Model changed: {prev['model_name']} -> {row['model_name']}")
            if prev["prompt_version"] != row["prompt_version"]:
                changes.append(
                    f"Prompt changed: {prev['prompt_version']} -> {row['prompt_version']}"
                )
            if prev["policy_hash"] != row["policy_hash"]:
                changes.append(
                    f"Policy hash changed: {prev['policy_hash']} -> {row['policy_hash']}"
                )
            if idx == len(ordered) - 1:
                prev_tests = json.loads(prev["per_test_json"])
                regressed_ids = [
                    tid
                    for tid, did_pass in per_test.items()
                    if prev_tests.get(tid) is True and did_pass is False
                ]

        records.append(
            EvalRunRecord(
                run_id=row["id"],
                timestamp=row["timestamp"],
                total=row["total"],
                passed=row["passed"],
                pass_rate=row["pass_rate"],
                category_rates=json.loads(row["category_rates_json"]),
                per_test=per_test,
                avg_latency_ms=row["avg_latency_ms"],
                model_name=row["model_name"],
                prompt_version=row["prompt_version"],
                policy_hash=row["policy_hash"],
                changes_from_prev=changes,
            )
        )

    return records, regressed_ids
