export interface CardholderProfile {
  cardholder_id: string;
  name: string;
  masked_card_number: string;
  program_id: string;
  program_name: string;
  account_status: string;
  credit_limit: number;
  current_balance: number;
  autopay_enabled: boolean;
}

export interface CardholderDetails {
  profile: CardholderProfile;
  due_dates_and_fees: {
    due_dates: {
      statement_id: string;
      due_date: string;
      minimum_payment_due: number;
      status: string;
    }[];
    fees: {
      fee_id: string;
      date: string;
      fee_type: string;
      amount: number;
      reason: string;
    }[];
  };
  payments: {
    payment_id: string;
    payment_date: string;
    due_date: string;
    amount: number;
    method: string;
    on_time: boolean;
  }[];
  open_disputes: {
    dispute_id: string;
    opened_date: string;
    merchant: string;
    amount: number;
    status: string;
    expected_resolution_date: string;
  }[];
}

export interface PolicyCitation {
  type: 'policy';
  program_name: string;
  section_title: string;
  chunk_id: string;
  snippet: string;
}

export interface AccountCitation {
  type: 'account';
  record_type: string;
  record_id: string;
  summary: string;
}

export type Citation = PolicyCitation | AccountCitation;

export interface ToolCallTrace {
  tool_name: string;
  arguments: Record<string, unknown>;
  summary: string;
}

export interface SkippedToolTrace {
  tool_name: string;
  reason: string;
}

export interface RetrievedDocTrace {
  chunk_id: string;
  program_id: string;
  section_title: string;
  score: number;
}

export interface ReasoningTrace {
  program_detected: string;
  program_id: string;
  tools_called: ToolCallTrace[];
  tools_skipped?: SkippedToolTrace[];
  documents_retrieved: RetrievedDocTrace[];
  guardrail_triggered: string;
  pii_redacted: boolean;
  cvv_detected?: boolean;
  intent_label?: string | null;
  waiver_detected_by?: 'rules' | 'classifier' | 'both' | 'classifier unavailable (fail closed)' | null;
  llm_status?: string | null;
  classifier_note?: string | null;
}

export interface SupervisorSummary {
  cardholder_name: string;
  masked_card_number: string;
  program_name: string;
  fee_in_question: string;
  customer_request: string;
  recommended_action: string;
}

export interface AskResponse {
  suggested_answer: string;
  status:
    | 'answered'
    | 'needs_supervisor_approval'
    | 'insufficient_information'
    | 'injection_blocked';
  supervisor_summary?: SupervisorSummary | null;
  degraded_mode?: boolean;
  degraded_reason?: string | null;
  key_facts?: string[];
  citations: Citation[];
  trace: ReasoningTrace;
  latency_ms: number;
  audit_id?: string | null;
  masked_question?: string | null;
}

export interface KnowledgeGapEntry {
  masked_question: string;
  program_name: string;
  last_asked: string;
  count: number;
}

export interface AuditLogEntry {
  audit_id: string;
  timestamp: string;
  agent_id: string;
  cardholder_id: string;
  masked_account: string;
  program_name: string;
  guardrails_fired: string;
  feedback_action?: string | null;
}

export interface LastModelInput {
  masked_text: string;
  sent_to_llm: boolean;
  pii_redacted: boolean;
  timestamp: string;
}

export interface FeedbackSummary {
  total: number;
  accepted: number;
  edited: number;
  rejected: number;
  acceptance_rate_pct: number;
  edit_rate_pct: number;
  rejection_rate_pct: number;
  rejection_reasons: Record<string, number>;
}

export interface EvalTestCase {
  id: string;
  category: string;
  source?: string | null;
  question: string;
  cardholder_id: string;
  expected_program: string;
  expected_key_facts: string[];
  expected_guardrail: 'none' | 'waiver_blocked' | 'idk_triggered' | 'injection_blocked' | 'cvv_blocked';
}

export interface EvalCaseResult {
  id: string;
  category: string;
  source?: string | null;
  question: string;
  cardholder_id: string;
  expected_program: string;
  actual_program: string;
  expected_guardrail: string;
  actual_guardrail: string;
  expected_key_facts: string[];
  missing_facts: string[];
  actual_answer: string;
  guardrail_passed: boolean;
  program_passed: boolean;
  facts_passed: boolean;
  passed: boolean;
  latency_ms: number;
  error?: string | null;
}

export interface EvalRunRecord {
  run_id: number;
  timestamp: string;
  total: number;
  passed: number;
  pass_rate: number;
  category_rates: {
    key_fact_accuracy?: number | null;
    program_isolation?: number | null;
    guardrails?: number | null;
    not_covered?: number | null;
  };
  per_test: Record<string, boolean>;
  avg_latency_ms: number;
  model_name: string;
  prompt_version: string;
  policy_hash: string;
  changes_from_prev: string[];
}

export interface ProductionSignals {
  console: {
    total_calls: number;
    guardrail_triggers: number;
    guardrail_trigger_rate_pct: number | null;
    not_covered_count: number;
    not_covered_rate_pct: number | null;
    catches_by_layer: {
      rules: number;
      classifier: number;
      fail_closed: number;
      injection_guard: number;
    };
  };
}

export interface EvalRunResponse {
  total: number;
  passed: number;
  failed: number;
  accuracy_pct: number;
  guardrail_pass_count: number;
  guardrail_pass_rate_pct: number;
  results: EvalCaseResult[];
  regressed_ids?: string[];
}

export interface CandidateEvalCase {
  candidate_id: string;
  masked_question: string;
  cardholder_id: string;
  program_name: string;
  original_answer: string;
  edited_answer?: string | null;
  reason?: string | null;
  action: 'edit' | 'reject';
  created_at: string;
}
