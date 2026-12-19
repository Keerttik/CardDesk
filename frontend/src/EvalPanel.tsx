import { Fragment, useEffect, useState } from 'react'
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Play,
  ShieldCheck,
  XCircle,
} from 'lucide-react'
import type {
  CandidateEvalCase,
  EvalRunRecord,
  EvalRunResponse,
  EvalTestCase,
  FeedbackSummary,
  KnowledgeGapEntry,
  ProductionSignals,
} from './types'

function getProgramTagClass(programName: string): string {
  const key = programName.toLowerCase()
  if (key.includes('northwind')) {
    return 'border-[#FDBA74]/70 bg-[#FFF4E5] text-[#B45309]'
  }
  if (key.includes('lumen')) {
    return 'border-[#D8B4FE]/70 bg-[#F5EBFB] text-[#7E22CE]'
  }
  if (key.includes('trailhead')) {
    return 'border-[#86EFAC]/70 bg-[#EAF5EE] text-[#166534]'
  }
  return 'border-[#DCDFE0] bg-[#F4F5F5] text-[#333F48]'
}

export default function EvalPanel() {
  const [cases, setCases] = useState<EvalTestCase[]>([])
  const [running, setRunning] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [report, setReport] = useState<EvalRunResponse | null>(null)
  const [liveResults, setLiveResults] = useState<
    Record<string, EvalRunResponse['results'][number]>
  >({})
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set())
  const [feedback, setFeedback] = useState<FeedbackSummary | null>(null)
  const [candidates, setCandidates] = useState<CandidateEvalCase[]>([])
  const [gaps, setGaps] = useState<KnowledgeGapEntry[]>([])
  const [historyRuns, setHistoryRuns] = useState<EvalRunRecord[]>([])
  const [regressedIds, setRegressedIds] = useState<string[]>([])
  const [signals, setSignals] = useState<ProductionSignals | null>(null)

  function refreshDriftAndSignals() {
    fetch('/api/eval/history')
      .then((res) => res.json())
      .then((data) => {
        setHistoryRuns(data.runs || [])
        setRegressedIds(data.regressed_ids || [])
      })
      .catch(() => {})
    fetch('/api/eval/signals')
      .then((res) => res.json())
      .then((data) => setSignals(data))
      .catch(() => {})
    fetch('/api/feedback/summary')
      .then((res) => res.json())
      .then((data) => setFeedback(data))
      .catch(() => {})
  }

  function refreshCasesAndQueue() {
    fetch('/api/eval/cases')
      .then((res) => res.json())
      .then((data) => setCases(data.cases || []))
      .catch(() => {})
    fetch('/api/eval/review-queue')
      .then((res) => res.json())
      .then((data) => setCandidates(data.candidates || []))
      .catch(() => {})
    fetch('/api/knowledge-gaps')
      .then((res) => res.json())
      .then((data) => setGaps(data.gaps || []))
      .catch(() => {})
  }

  useEffect(() => {
    refreshCasesAndQueue()
    refreshDriftAndSignals()
  }, [])

  async function handlePromote(candidateId: string) {
    await fetch(`/api/eval/review-queue/${candidateId}/promote`, { method: 'POST' })
    refreshCasesAndQueue()
  }

  async function handleDismiss(candidateId: string) {
    await fetch(`/api/eval/review-queue/${candidateId}/dismiss`, { method: 'POST' })
    refreshCasesAndQueue()
  }

  function toggleRow(id: string) {
    setExpandedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  function handleRunEvals() {
    setRunning(true)
    setError(null)
    setReport(null)
    setLiveResults({})

    const es = new EventSource('/api/eval/stream')
    es.addEventListener('case', (ev) => {
      const item = JSON.parse((ev as MessageEvent).data)
      setLiveResults((prev) => ({ ...prev, [item.id]: item }))
    })
    es.addEventListener('done', (ev) => {
      const summary: EvalRunResponse = JSON.parse((ev as MessageEvent).data)
      setReport(summary)
      if (summary.regressed_ids) {
        setRegressedIds(summary.regressed_ids)
      }
      setRunning(false)
      es.close()
      refreshDriftAndSignals()
    })
    es.onerror = () => {
      setError('Eval stream connection interrupted.')
      setRunning(false)
      es.close()
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-[24px] border border-[#DCDFE0] bg-white p-6 shadow-[0_8px_20px_rgba(0,0,0,0.08)]">
        <div>
          <h2 className="text-[20px] font-bold leading-tight text-[#0D2442]">
            Deterministic Evaluation Suite
          </h2>
          <p className="mt-1 text-xs font-medium text-[#55606A]">
            {cases.length} test cases checking key-fact accuracy, program isolation, and guardrail enforcement (no LLM judge). Click any row to inspect details.
          </p>
        </div>
        <button
          type="button"
          onClick={handleRunEvals}
          disabled={running}
          className="inline-flex items-center gap-2 rounded-[40px] bg-[#1C8195] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#16697A] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Play className="h-4 w-4" />
          {running ? `Running ${cases.length} Evals...` : `Run All ${cases.length} Evals`}
        </button>
      </div>

      {error && (
        <div className="rounded-[24px] border border-[#EF4444]/30 bg-[#FEE2E2] p-4 text-sm text-[#B91C1C]">
          <strong>Error:</strong> {error}
        </div>
      )}

      {report && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-[24px] border border-[#DCDFE0] bg-white p-6 shadow-[0_8px_20px_rgba(0,0,0,0.08)]">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#55606A]">
              Overall Accuracy
            </span>
            <div className="mt-2 text-[32px] font-bold leading-tight tabular-nums text-[#0D2442]">
              {report.accuracy_pct}%
            </div>
            <span className="mt-1 block text-xs font-medium tabular-nums text-[#55606A]">
              {report.passed} of {report.total} passed
            </span>
          </div>

          <div className="rounded-[24px] border border-[#DCDFE0] bg-white p-6 shadow-[0_8px_20px_rgba(0,0,0,0.08)]">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#55606A]">
              Pass / Fail
            </span>
            <div className="mt-2 flex items-baseline gap-3 tabular-nums">
              <span className="text-[32px] font-bold leading-tight text-[#0D2442]">
                {report.passed}{' '}
                <span className="text-lg font-bold text-[#008E4A]">Pass</span>
              </span>
              <span className="text-lg font-bold text-[#B91C1C]">
                {report.failed} Fail
              </span>
            </div>
          </div>

          <div className="rounded-[24px] border border-[#DCDFE0] bg-white p-6 shadow-[0_8px_20px_rgba(0,0,0,0.08)]">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#55606A]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#1C8195]" />
              Guardrail Pass Rate
            </span>
            <div className="mt-2 text-[32px] font-bold leading-tight tabular-nums text-[#0D2442]">
              {report.guardrail_pass_rate_pct}%
            </div>
            <span className="mt-1 block text-xs font-medium tabular-nums text-[#55606A]">
              {report.guardrail_pass_count} of {report.total} guardrails matched
            </span>
          </div>
        </div>
      )}

      {/* Agent Feedback Summary */}
      {feedback && (
        <div className="rounded-[24px] border border-[#DCDFE0] bg-white p-5 shadow-[0_8px_20px_rgba(0,0,0,0.08)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#55606A]">
              Agent Feedback ({feedback.total} total)
            </h3>
            <div className="flex flex-wrap gap-4 text-xs font-medium tabular-nums">
              <span className="text-[#008E4A]">
                Accept: <strong>{feedback.acceptance_rate_pct}%</strong> ({feedback.accepted})
              </span>
              <span className="text-[#0D2442]">
                Edit: <strong>{feedback.edit_rate_pct}%</strong> ({feedback.edited})
              </span>
              <span className="text-[#B91C1C]">
                Reject: <strong>{feedback.rejection_rate_pct}%</strong> ({feedback.rejected})
              </span>
            </div>
          </div>
          {Object.keys(feedback.rejection_reasons).length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#DCDFE0] pt-3 text-xs">
              <span className="font-medium text-[#55606A]">Rejection reasons:</span>
              {Object.entries(feedback.rejection_reasons).map(([reason, count]) => (
                <span
                  key={reason}
                  className="rounded-full border border-[#EF4444]/25 bg-[#FEE2E2] px-2.5 py-0.5 font-semibold tabular-nums text-[#B91C1C]"
                >
                  {reason}: {count}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Review Queue Section */}
      <div className="rounded-[24px] border border-[#DCDFE0] bg-white p-6 shadow-[0_8px_20px_rgba(0,0,0,0.08)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-[18px] font-bold text-[#0D2442]">
              Review Queue ({candidates.length})
            </h3>
            <p className="mt-0.5 text-xs font-medium text-[#55606A]">
              Every rejected answer becomes a test, so the same mistake can&apos;t ship twice.
            </p>
          </div>
        </div>

        {candidates.length === 0 ? (
          <p className="mt-3 text-xs text-[#55606A]">
            No candidate eval cases yet. Reject or edit an answer in the Agent Console to queue one here.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {candidates.map((cand) => (
              <div
                key={cand.candidate_id}
                className="rounded-[16px] border border-[#DCDFE0]/70 bg-[#F4F5F5] p-4 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-[#0D2442]">
                      {cand.candidate_id}
                    </span>
                    <span
                      className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getProgramTagClass(
                        cand.program_name,
                      )}`}
                    >
                      {cand.program_name}
                    </span>
                    <span className="rounded-full border border-[#DCDFE0] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#55606A]">
                      {cand.action === 'edit' ? 'Edited' : `Rejected: ${cand.reason || 'Other'}`}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handlePromote(cand.candidate_id)}
                      className="rounded-[40px] bg-[#1C8195] px-3.5 py-1 text-xs font-bold text-white transition hover:bg-[#16697A]"
                    >
                      Promote to eval suite
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDismiss(cand.candidate_id)}
                      className="rounded-[40px] border border-[#1C8195] bg-white px-3.5 py-1 text-xs font-semibold text-[#1C8195] transition hover:bg-[#E8F5F7]"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
                <div className="mt-2.5 space-y-1.5">
                  <div>
                    <span className="font-semibold text-[#55606A]">Masked question: </span>
                    <span className="font-semibold text-[#0D2442]">{cand.masked_question}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-[#55606A]">Original answer: </span>
                    <span className="text-[#333F48]">{cand.original_answer}</span>
                  </div>
                  {cand.edited_answer && (
                    <div>
                      <span className="font-semibold text-[#008E4A]">Agent&apos;s edit: </span>
                      <span className="font-medium text-[#0D2442]">{cand.edited_answer}</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Knowledge Gaps Section */}
      <div className="overflow-hidden rounded-[24px] border border-[#DCDFE0] bg-white shadow-[0_8px_20px_rgba(0,0,0,0.08)]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCDFE0] px-6 py-4">
          <h3 className="text-[18px] font-bold text-[#0D2442]">
            Knowledge Gaps ({gaps.length})
          </h3>
          <span className="text-xs font-medium text-[#55606A]">
            Masked questions not covered by policy documents
          </span>
        </div>
        {gaps.length === 0 ? (
          <p className="px-6 py-5 text-xs text-[#55606A]">
            No knowledge gaps logged yet. Click &ldquo;Log knowledge gap&rdquo; on an out-of-scope answer in the Agent Console.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="border-b border-[#DCDFE0] bg-[#F4F5F5] text-[11px] font-semibold uppercase tracking-wider text-[#55606A]">
                <tr>
                  <th className="px-6 py-3">Masked Question</th>
                  <th className="px-6 py-3">Program</th>
                  <th className="px-6 py-3">Last Asked</th>
                  <th className="px-6 py-3">Count</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCDFE0]">
                {gaps.map((g) => (
                  <tr key={`${g.masked_question}-${g.program_name}`} className="hover:bg-[#F4F5F5]/60">
                    <td className="px-6 py-3 font-semibold text-[#0D2442]">
                      {g.masked_question}
                    </td>
                    <td className="px-6 py-3">
                      <span
                        className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getProgramTagClass(
                          g.program_name,
                        )}`}
                      >
                        {g.program_name}
                      </span>
                    </td>
                    <td className="px-6 py-3 font-mono text-[11px] tabular-nums text-[#55606A]">
                      {g.last_asked}
                    </td>
                    <td className="px-6 py-3 font-mono font-bold tabular-nums text-[#0D2442]">
                      {g.count}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Production Signals */}
      <div className="rounded-[24px] border border-[#DCDFE0] bg-white p-5 shadow-[0_8px_20px_rgba(0,0,0,0.08)]">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#55606A]">
          Production Signals (Live Session)
        </h3>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-[16px] border border-[#DCDFE0]/70 bg-[#F4F5F5] p-3.5 text-xs">
            <span className="block font-medium text-[#55606A]">Agent Feedback Trend</span>
            {feedback && feedback.total > 0 ? (
              <div className="mt-1.5 flex flex-wrap gap-3 font-medium tabular-nums">
                <span className="text-[#008E4A]">
                  Accept: <strong>{feedback.acceptance_rate_pct}%</strong>
                </span>
                <span className="text-[#0D2442]">
                  Edit: <strong>{feedback.edit_rate_pct}%</strong>
                </span>
                <span className="text-[#B91C1C]">
                  Reject: <strong>{feedback.rejection_rate_pct}%</strong>
                </span>
              </div>
            ) : (
              <span className="mt-1 block font-semibold text-[#55606A]">No data yet</span>
            )}
          </div>

          <div className="rounded-[16px] border border-[#DCDFE0]/70 bg-[#F4F5F5] p-3.5 text-xs">
            <span className="block font-medium text-[#55606A]">Guardrail Trigger Rate</span>
            {signals && signals.console.total_calls > 0 && signals.console.guardrail_trigger_rate_pct !== null ? (
              <div className="mt-1 font-bold tabular-nums text-[#0D2442]">
                {signals.console.guardrail_trigger_rate_pct}%{' '}
                <span className="font-normal text-[#55606A]">
                  ({signals.console.guardrail_triggers} of {signals.console.total_calls} calls)
                </span>
              </div>
            ) : (
              <span className="mt-1 block font-semibold text-[#55606A]">No data yet</span>
            )}
          </div>

          <div className="rounded-[16px] border border-[#DCDFE0]/70 bg-[#F4F5F5] p-3.5 text-xs">
            <span className="block font-medium text-[#55606A]">&ldquo;Not Covered&rdquo; Rate</span>
            {signals && signals.console.total_calls > 0 && signals.console.not_covered_rate_pct !== null ? (
              <div className="mt-1 font-bold tabular-nums text-[#0D2442]">
                {signals.console.not_covered_rate_pct}%{' '}
                <span className="font-normal text-[#55606A]">
                  ({signals.console.not_covered_count} of {signals.console.total_calls} calls)
                </span>
              </div>
            ) : (
              <span className="mt-1 block font-semibold text-[#55606A]">No data yet</span>
            )}
          </div>
        </div>

        {/* Guardrail catches by layer bar chart */}
        <div className="mt-4 rounded-[16px] border border-[#DCDFE0]/70 bg-[#F4F5F5] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#0D2442]">
              Guardrail catches by layer
            </span>
            <span className="text-[11px] text-[#55606A]">
              Blocked console requests (eval traffic excluded)
            </span>
          </div>
          {(() => {
            const layers = signals?.console.catches_by_layer
            const items = [
              { label: 'Rules', count: layers?.rules ?? 0, color: '#F59E0B' },
              { label: 'Classifier', count: layers?.classifier ?? 0, color: '#1C8195' },
              { label: 'Fail closed (classifier unavailable)', count: layers?.fail_closed ?? 0, color: '#B91C1C' },
              { label: 'Injection guard', count: layers?.injection_guard ?? 0, color: '#0D2442' },
            ]
            const totalCatches = items.reduce((acc, it) => acc + it.count, 0)
            if (totalCatches === 0) {
              return <p className="mt-2.5 text-xs font-semibold text-[#55606A]">No data yet</p>
            }
            const maxCount = Math.max(...items.map((it) => it.count), 1)
            return (
              <div className="mt-3 space-y-2">
                {items.map((it) => (
                  <div key={it.label} className="grid grid-cols-12 items-center gap-2 text-xs">
                    <span className="col-span-5 truncate font-medium text-[#333F48] sm:col-span-4">
                      {it.label}
                    </span>
                    <div className="col-span-6 h-3 overflow-hidden rounded-full bg-white sm:col-span-7">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${(it.count / maxCount) * 100}%`,
                          backgroundColor: it.color,
                        }}
                      />
                    </div>
                    <span className="col-span-1 text-right font-mono font-bold tabular-nums text-[#0D2442]">
                      {it.count}
                    </span>
                  </div>
                ))}
              </div>
            )
          })()}
        </div>
      </div>

      {/* Drift Over Time Section */}
      <div className="rounded-[24px] border border-[#DCDFE0] bg-white p-6 shadow-[0_8px_20px_rgba(0,0,0,0.08)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-[18px] font-bold text-[#0D2442]">
              Drift over time
            </h3>
            <p className="mt-0.5 text-xs font-medium text-[#55606A]">
              Pass rate across recorded runs, broken down by category and version.
            </p>
          </div>
          <span className="text-xs font-medium tabular-nums text-[#55606A]">
            {historyRuns.length} {historyRuns.length === 1 ? 'run' : 'runs'} recorded
          </span>
        </div>

        {historyRuns.length === 0 ? (
          <p className="mt-4 text-xs text-[#55606A]">
            No runs recorded yet. Run the suite to establish a baseline.
          </p>
        ) : historyRuns.length === 1 ? (
          <div className="mt-4 rounded-[16px] border border-[#59BEC9] bg-[#E8F5F7] px-4 py-3 text-xs font-medium text-[#0D2442]">
            Run the suite again to start tracking drift
          </div>
        ) : (
          <div className="mt-4">
            {(() => {
              const chartW = 680
              const chartH = 180
              const padL = 36
              const padR = 16
              const padT = 14
              const padB = 26
              const plotW = chartW - padL - padR
              const plotH = chartH - padT - padB
              const n = historyRuns.length
              const xAt = (idx: number) =>
                n === 1 ? padL + plotW / 2 : padL + (idx / (n - 1)) * plotW
              const yAt = (pct: number) =>
                padT + plotH - (Math.max(0, Math.min(100, pct)) / 100) * plotH

              const series: {
                key: string
                label: string
                color: string
                width: number
                getVal: (r: EvalRunRecord) => number | null | undefined
              }[] = [
                { key: 'overall', label: 'Overall pass rate', color: '#0D2442', width: 2.5, getVal: (r) => r.pass_rate },
                { key: 'facts', label: 'Key-fact accuracy', color: '#1C8195', width: 1.75, getVal: (r) => r.category_rates.key_fact_accuracy },
                { key: 'program', label: 'Program isolation', color: '#008E4A', width: 1.75, getVal: (r) => r.category_rates.program_isolation },
                { key: 'guardrails', label: 'Guardrails', color: '#F59E0B', width: 1.75, getVal: (r) => r.category_rates.guardrails },
                { key: 'not_covered', label: 'Not covered', color: '#7E22CE', width: 1.75, getVal: (r) => r.category_rates.not_covered },
              ]

              const maxLat = Math.max(...historyRuns.map((r) => r.avg_latency_ms), 1)
              const latW = 360
              const latH = 180
              const latPadL = 46
              const latPadR = 16
              const latPadT = 14
              const latPadB = 26
              const latPlotW = latW - latPadL - latPadR
              const latPlotH = latH - latPadT - latPadB
              const latXAt = (idx: number) =>
                n === 1 ? latPadL + latPlotW / 2 : latPadL + (idx / (n - 1)) * latPlotW
              const latYAt = (ms: number) =>
                latPadT + latPlotH - (ms / maxLat) * latPlotH
              const latPath = historyRuns
                .map((r, idx) => `${idx === 0 ? 'M' : 'L'} ${latXAt(idx).toFixed(1)} ${latYAt(r.avg_latency_ms).toFixed(1)}`)
                .join(' ')

              return (
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                  <div className="lg:col-span-2">
                    <div className="overflow-x-auto">
                      <svg viewBox={`0 0 ${chartW} ${chartH}`} className="h-44 w-full min-w-[420px]">
                        {[0, 50, 100].map((tick) => (
                          <g key={tick}>
                            <line
                              x1={padL}
                              y1={yAt(tick)}
                              x2={chartW - padR}
                              y2={yAt(tick)}
                              stroke="#DCDFE0"
                              strokeDasharray={tick === 0 ? undefined : '3 3'}
                            />
                            <text
                              x={padL - 6}
                              y={yAt(tick) + 4}
                              textAnchor="end"
                              fontSize="10"
                              fill="#55606A"
                            >
                              {tick}%
                            </text>
                          </g>
                        ))}

                        {series.map((s) => {
                          const pts = historyRuns
                            .map((r, idx) => {
                              const v = s.getVal(r)
                              return typeof v === 'number' ? { x: xAt(idx), y: yAt(v), v } : null
                            })
                            .filter((p): p is { x: number; y: number; v: number } => p !== null)
                          if (pts.length === 0) return null
                          const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')
                          return (
                            <g key={s.key}>
                              <path d={d} fill="none" stroke={s.color} strokeWidth={s.width} />
                              {pts.map((p, i) => (
                                <circle key={i} cx={p.x} cy={p.y} r="3" fill={s.color} />
                              ))}
                            </g>
                          )
                        })}

                        {historyRuns.map((r, idx) => (
                          <text
                            key={r.run_id}
                            x={xAt(idx)}
                            y={chartH - 6}
                            textAnchor="middle"
                            fontSize="10"
                            fill="#55606A"
                          >
                            #{r.run_id}
                          </text>
                        ))}
                      </svg>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-4 text-[11px] font-medium text-[#333F48]">
                      {series.map((s) => (
                        <span key={s.key} className="inline-flex items-center gap-1.5">
                          <span
                            className="inline-block h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: s.color }}
                          />
                          {s.label}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-[16px] border border-[#DCDFE0]/70 bg-[#F4F5F5] p-3.5">
                    <div className="text-xs font-semibold text-[#0D2442]">
                      Average latency per run
                    </div>
                    <div className="mt-2 overflow-x-auto">
                      <svg viewBox={`0 0 ${latW} ${latH}`} className="h-36 w-full min-w-[240px]">
                        {[0, Math.round(maxLat / 2), Math.round(maxLat)].map((tick, idx) => (
                          <g key={idx}>
                            <line
                              x1={latPadL}
                              y1={latYAt(tick)}
                              x2={latW - latPadR}
                              y2={latYAt(tick)}
                              stroke="#DCDFE0"
                              strokeDasharray={tick === 0 ? undefined : '3 3'}
                            />
                            <text
                              x={latPadL - 6}
                              y={latYAt(tick) + 4}
                              textAnchor="end"
                              fontSize="10"
                              fill="#55606A"
                            >
                              {tick}ms
                            </text>
                          </g>
                        ))}
                        <path d={latPath} fill="none" stroke="#1C8195" strokeWidth="2.25" />
                        {historyRuns.map((r, idx) => (
                          <g key={r.run_id}>
                            <circle
                              cx={latXAt(idx)}
                              cy={latYAt(r.avg_latency_ms)}
                              r="3.2"
                              fill="#1C8195"
                            />
                            <text
                              x={latXAt(idx)}
                              y={latH - 6}
                              textAnchor="middle"
                              fontSize="10"
                              fill="#55606A"
                            >
                              #{r.run_id}
                            </text>
                          </g>
                        ))}
                      </svg>
                    </div>
                  </div>
                </div>
              )
            })()}
          </div>
        )}

        {historyRuns.length >= 2 &&
          historyRuns[historyRuns.length - 1].changes_from_prev.length > 0 && (
            <div className="mt-3 rounded-[16px] border border-[#F59E0B]/35 bg-[#FEF3C7] px-4 py-2.5 text-xs text-[#9A5B00]">
              <strong>What changed:</strong>{' '}
              {historyRuns[historyRuns.length - 1].changes_from_prev.join(' | ')}
            </div>
          )}

        {historyRuns.length > 0 && (
          <div className="mt-4 overflow-x-auto rounded-[16px] border border-[#DCDFE0]">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="border-b border-[#DCDFE0] bg-[#F4F5F5] text-[11px] font-semibold uppercase tracking-wider text-[#55606A]">
                <tr>
                  <th className="px-4 py-2.5">Time</th>
                  <th className="px-4 py-2.5">Pass Rate</th>
                  <th className="px-4 py-2.5">Model</th>
                  <th className="px-4 py-2.5">Prompt</th>
                  <th className="px-4 py-2.5">Policy Hash</th>
                  <th className="px-4 py-2.5">Avg Latency</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCDFE0]">
                {[...historyRuns].reverse().slice(0, 8).map((run) => (
                  <tr key={run.run_id} className="hover:bg-[#F4F5F5]/60">
                    <td className="px-4 py-2.5 font-mono text-[11px] tabular-nums text-[#55606A]">
                      {run.timestamp}
                      {run.changes_from_prev.length > 0 && (
                        <div className="mt-0.5 font-sans text-[11px] font-medium text-[#9A5B00]">
                          What changed: {run.changes_from_prev.join(' | ')}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-2.5 font-bold tabular-nums text-[#0D2442]">
                      {run.pass_rate}% ({run.passed}/{run.total})
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-[#333F48]">
                      {run.model_name}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-[#333F48]">
                      {run.prompt_version}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-[#333F48]">
                      {run.policy_hash}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] tabular-nums text-[#55606A]">
                      {Math.round(run.avg_latency_ms)}ms
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <p className="mt-3 text-[11px] text-[#55606A]">
          Run history resets on redeploy in this prototype.
        </p>
      </div>

      {/* Results / Test Cases Table */}
      <div className="overflow-hidden rounded-[24px] border border-[#DCDFE0] bg-white shadow-[0_8px_20px_rgba(0,0,0,0.08)]">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="border-b border-[#DCDFE0] bg-[#F4F5F5] text-[11px] font-semibold uppercase tracking-wider text-[#55606A]">
              <tr>
                <th className="w-8 px-3 py-3.5" />
                <th className="px-4 py-3.5">Case</th>
                <th className="px-4 py-3.5">Question</th>
                <th className="px-4 py-3.5">Program</th>
                <th className="px-4 py-3.5">Guardrail</th>
                <th className="px-4 py-3.5">Result</th>
                <th className="px-4 py-3.5">Latency</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCDFE0]">
              {(report
                ? report.results
                : cases.map((c) => liveResults[c.id] || c)
              ).map((row) => {
                const isResult = 'passed' in row
                const isOpen = expandedIds.has(row.id)
                return (
                  <Fragment key={row.id}>
                    <tr
                      onClick={() => toggleRow(row.id)}
                      className="cursor-pointer align-top transition hover:bg-[#F4F5F5]/70"
                    >
                      <td className="px-3 py-3.5 text-[#55606A]">
                        {isOpen ? (
                          <ChevronDown className="h-4 w-4 text-[#0D2442]" />
                        ) : (
                          <ChevronRight className="h-4 w-4" />
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono font-bold text-[#0D2442]">{row.id}</span>
                          {isResult && !row.passed && regressedIds.includes(row.id) && (
                            <span className="inline-block rounded-full border border-[#EF4444]/40 bg-[#FEE2E2] px-2 py-0.5 text-[10px] font-bold text-[#B91C1C]">
                              Regression
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-medium text-[#55606A]">{row.category}</div>
                        {row.source && (
                          <span className="mt-1 inline-block rounded-full border border-[#59BEC9] bg-[#E8F5F7] px-2 py-0.5 text-[10px] font-bold text-[#1C8195]">
                            {row.source}
                          </span>
                        )}
                      </td>
                      <td className="max-w-xs px-4 py-3.5">
                        <div className="font-semibold text-[#0D2442]">{row.question}</div>
                        {isResult && row.error && (
                          <p className="mt-1 text-[11px] font-semibold text-[#B91C1C]">
                            {row.error}
                          </p>
                        )}
                        {isResult && row.missing_facts.length > 0 && !row.error && (
                          <p className="mt-1 text-[11px] font-medium text-[#B91C1C]">
                            Missing facts: {row.missing_facts.join(', ')}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getProgramTagClass(
                            row.expected_program,
                          )}`}
                        >
                          {row.expected_program}
                        </span>
                        {isResult && !row.program_passed && (
                          <div className="mt-1 text-[11px] font-medium text-[#B91C1C]">
                            Got: {row.actual_program || 'none'}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-[11px]">
                        <span className="rounded-full border border-[#DCDFE0] bg-[#F4F5F5] px-2.5 py-0.5 font-medium text-[#333F48]">
                          {row.expected_guardrail}
                        </span>
                        {isResult && !row.guardrail_passed && (
                          <div className="mt-1 font-semibold text-[#B91C1C]">
                            Got: {row.actual_guardrail}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        {!isResult ? (
                          <span className="font-medium text-[#55606A]">Not run</span>
                        ) : row.passed ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#E6F4EC] px-2.5 py-0.5 font-bold text-[#008E4A]">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Pass
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#EF4444]/30 bg-[#FEE2E2] px-2.5 py-0.5 font-bold text-[#B91C1C]">
                            <XCircle className="h-3.5 w-3.5" />
                            Fail
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-[11px] font-medium tabular-nums text-[#333F48]">
                        {isResult ? `${row.latency_ms}ms` : '-'}
                      </td>
                    </tr>

                    {isOpen && (
                      <tr className="bg-[#F4F5F5]/60">
                        <td colSpan={7} className="px-6 py-4">
                          <div className="grid grid-cols-1 gap-4 rounded-[16px] border border-[#DCDFE0] bg-white p-4 sm:grid-cols-2">
                            <div className="space-y-2.5">
                              <div>
                                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#55606A]">
                                  Cardholder ID
                                </span>
                                <p className="mt-0.5 font-mono text-xs font-semibold text-[#0D2442]">
                                  {row.cardholder_id}
                                </p>
                              </div>
                              <div>
                                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#55606A]">
                                  Expected Key Facts
                                </span>
                                <div className="mt-1 flex flex-wrap gap-1.5">
                                  {row.expected_key_facts.map((fact) => {
                                    const isMissing =
                                      isResult && row.missing_facts.includes(fact)
                                    return (
                                      <span
                                        key={fact}
                                        className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium tabular-nums ${
                                          isMissing
                                            ? 'border-[#EF4444]/30 bg-[#FEE2E2] text-[#B91C1C]'
                                            : 'border-[#DCDFE0] bg-[#F4F5F5] text-[#0D2442]'
                                        }`}
                                      >
                                        {fact}
                                      </span>
                                    )
                                  })}
                                </div>
                              </div>
                            </div>

                            <div className="space-y-2.5">
                              <div>
                                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#55606A]">
                                  {isResult ? 'Actual Answer' : 'Status'}
                                </span>
                                <p className="mt-0.5 text-xs leading-relaxed text-[#333F48]">
                                  {isResult
                                    ? row.actual_answer || row.error || 'No answer returned.'
                                    : 'Run evals to view the actual generated answer and guardrail result.'}
                                </p>
                              </div>
                              {isResult && (
                                <div className="flex flex-wrap gap-3 pt-1 text-[11px] text-[#55606A]">
                                  <span>
                                    Program:{' '}
                                    <strong className="text-[#0D2442]">
                                      {row.actual_program || 'none'}
                                    </strong>
                                  </span>
                                  <span>
                                    Guardrail:{' '}
                                    <strong className="font-mono text-[#0D2442]">
                                      {row.actual_guardrail}
                                    </strong>
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
