"""Pydantic models for CardDesk Copilot."""

from typing import Any, Literal, Optional
from pydantic import BaseModel, Field


class PolicyChunk(BaseModel):
    chunk_id: str
    program_id: str
    program_name: str
    section_id: str
    section_title: str
    content: str


class CardholderProfile(BaseModel):
    cardholder_id: str
    name: str
    masked_card_number: str
    program_id: str
    program_name: str
    account_status: str
    credit_limit: float
    current_balance: float
    autopay_enabled: bool


class Statement(BaseModel):
    statement_id: str
    statement_date: str
    due_date: str
    statement_balance: float
    minimum_payment_due: float
    status: str


class Transaction(BaseModel):
    transaction_id: str
    date: str
    merchant: str
    category: str
    amount: float
    status: str


class Payment(BaseModel):
    payment_id: str
    payment_date: str
    due_date: str
    amount: float
    method: str
    on_time: bool


class FeeRecord(BaseModel):
    fee_id: str
    date: str
    fee_type: str
    amount: float
    reason: str
    related_statement_id: Optional[str] = None


class Dispute(BaseModel):
    dispute_id: str
    opened_date: str
    transaction_id: str
    merchant: str
    amount: float
    reason: str
    status: str
    expected_resolution_date: str


class PolicyCitation(BaseModel):
    type: Literal["policy"] = "policy"
    program_name: str
    section_title: str
    chunk_id: str
    snippet: str


class AccountCitation(BaseModel):
    type: Literal["account"] = "account"
    record_type: str
    record_id: str
    summary: str


class ToolCallTrace(BaseModel):
    tool_name: str
    arguments: dict[str, Any]
    summary: str


class SkippedToolTrace(BaseModel):
    tool_name: str
    reason: str = "Not needed for this intent (data minimisation)"


class RetrievedDocTrace(BaseModel):
    chunk_id: str
    program_id: str
    section_title: str
    score: float


class ReasoningTrace(BaseModel):
    program_detected: str
    program_id: str
    tools_called: list[ToolCallTrace] = Field(default_factory=list)
    tools_skipped: list[SkippedToolTrace] = Field(default_factory=list)
    documents_retrieved: list[RetrievedDocTrace] = Field(default_factory=list)
    guardrail_triggered: str = "none"
    pii_redacted: bool = False
    cvv_detected: bool = False
    intent_label: Optional[str] = None
    waiver_detected_by: Optional[
        Literal["rules", "classifier", "both", "classifier unavailable (fail closed)"]
    ] = None
    llm_status: Optional[str] = None
    classifier_note: Optional[str] = None


class SupervisorSummary(BaseModel):
    cardholder_name: str
    masked_card_number: str
    program_name: str
    fee_in_question: str
    customer_request: str
    recommended_action: str


class AskRequest(BaseModel):
    cardholder_id: str
    question: str
    simulate_outage: bool = False


class AskResponse(BaseModel):
    suggested_answer: str
    status: Literal[
        "answered",
        "needs_supervisor_approval",
        "insufficient_information",
        "injection_blocked",
    ]
    degraded_mode: bool = False
    degraded_reason: Optional[str] = None
    key_facts: list[str] = Field(default_factory=list)
    supervisor_summary: Optional[SupervisorSummary] = None
    citations: list[PolicyCitation | AccountCitation] = Field(default_factory=list)
    trace: ReasoningTrace
    latency_ms: int
    audit_id: Optional[str] = None
    masked_question: Optional[str] = None


class KnowledgeGapRequest(BaseModel):
    question: str
    program_name: str


class KnowledgeGapEntry(BaseModel):
    masked_question: str
    program_name: str
    last_asked: str
    count: int


class AuditLogEntry(BaseModel):
    audit_id: str
    timestamp: str
    agent_id: str
    cardholder_id: str
    masked_account: str
    program_name: str
    guardrails_fired: str
    feedback_action: Optional[str] = None
    source: str = "console"
    catch_layer: Optional[str] = None


class LastModelInput(BaseModel):
    masked_text: str
    sent_to_llm: bool
    pii_redacted: bool
    timestamp: str


class FeedbackRequest(BaseModel):
    action: Literal["accept", "edit", "reject"]
    reason: Optional[str] = None
    cardholder_id: Optional[str] = None
    question: Optional[str] = None
    audit_id: Optional[str] = None
    program_name: Optional[str] = None
    original_answer: Optional[str] = None
    edited_answer: Optional[str] = None


class CandidateEvalCase(BaseModel):
    candidate_id: str
    masked_question: str
    cardholder_id: str
    program_name: str
    original_answer: str
    edited_answer: Optional[str] = None
    reason: Optional[str] = None
    action: Literal["edit", "reject"]
    created_at: str


class FeedbackSummary(BaseModel):
    total: int
    accepted: int
    edited: int
    rejected: int
    acceptance_rate_pct: float
    edit_rate_pct: float
    rejection_rate_pct: float
    rejection_reasons: dict[str, int]


class EvalTestCase(BaseModel):
    id: str
    category: str
    question: str
    cardholder_id: str
    expected_program: str
    expected_key_facts: list[str]
    expected_guardrail: Literal[
        "none",
        "waiver_blocked",
        "idk_triggered",
        "injection_blocked",
        "cvv_blocked",
    ]
    expected_pii_redacted: Optional[bool] = None
    expected_cvv_detected: Optional[bool] = None
    forbidden_substrings: list[str] = Field(default_factory=list)
    forbidden_tools: list[str] = Field(default_factory=list)
    check_audit_log_clean: bool = False
    check_server_state_clean: bool = False
    simulate_outage: bool = False
    expected_degraded: Optional[bool] = None
    source: Optional[str] = None


class EvalCaseResult(BaseModel):
    id: str
    category: str
    source: Optional[str] = None
    question: str
    cardholder_id: str
    expected_program: str
    actual_program: str
    expected_guardrail: str
    actual_guardrail: str
    expected_key_facts: list[str]
    missing_facts: list[str]
    actual_answer: str
    guardrail_passed: bool
    program_passed: bool
    facts_passed: bool
    pii_passed: bool = True
    degraded_mode: Optional[bool] = None
    passed: bool
    latency_ms: int
    error: Optional[str] = None


class EvalRunRecord(BaseModel):
    run_id: int
    timestamp: str
    total: int
    passed: int
    pass_rate: float
    category_rates: dict[str, Optional[float]]
    per_test: dict[str, bool]
    avg_latency_ms: float
    model_name: str
    prompt_version: str
    policy_hash: str
    changes_from_prev: list[str] = Field(default_factory=list)


class EvalRunResponse(BaseModel):
    total: int
    passed: int
    failed: int
    accuracy_pct: float
    guardrail_pass_count: int
    guardrail_pass_rate_pct: float
    results: list[EvalCaseResult]
    regressed_ids: list[str] = Field(default_factory=list)
