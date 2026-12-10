import { Fragment, useEffect, useState } from 'react'
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Play,
  ShieldCheck,
  XCircle,
} from 'lucide-react'
import type { EvalRunResponse, EvalTestCase, FeedbackSummary } from './types'

export default function EvalPanel() {
  const [cases, setCases] = useState<EvalTestCase[]>([])
  const [running, setRunning] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [report, setReport] = useState<EvalRunResponse | null>(null)
  const [liveResults, setLiveResults] = useState<Record<string, EvalRunResponse['results'][number]>>({})
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set())
  const [feedback, setFeedback] = useState<FeedbackSummary | null>(null)

  useEffect(() => {
    fetch('/api/eval/cases')
      .then((res) => res.json())
      .then((data) => setCases(data.cases || []))
      .catch(() => {})
    fetch('/api/feedback/summary')
      .then((res) => res.json())
      .then((data) => setFeedback(data))
      .catch(() => {})
  }, [])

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
      setRunning(false)
      es.close()
    })
    es.onerror = () => {
      setError('Eval stream connection interrupted.')
      setRunning(false)
      es.close()
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/15 bg-white/[0.08] p-5 shadow-[0_8px_32px_rgba(0,0,0,0.35)] backdrop-blur-xl">
        <div>
          <h2 className="text-base font-semibold text-slate-50">
            Deterministic Evaluation Suite
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            {cases.length} test cases checking key-fact accuracy, program isolation, and guardrail enforcement (no LLM judge). Click any row to inspect details.
          </p>
        </div>
        <button
          type="button"
          onClick={handleRunEvals}
          disabled={running}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Play className="h-4 w-4" />
          {running ? `Running ${cases.length} Evals...` : `Run All ${cases.length} Evals`}
        </button>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-400/30 bg-rose-500/15 p-4 text-sm text-rose-200 backdrop-blur-xl">
          <strong>Error:</strong> {error}
        </div>
      )}

      {report && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-white/15 bg-white/[0.08] p-5 shadow-[0_8px_32px_rgba(0,0,0,0.35)] backdrop-blur-xl">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Overall Accuracy
            </span>
            <div className="mt-2 text-3xl font-bold tabular-nums text-white">
              {report.accuracy_pct}%
            </div>
            <span className="mt-1 block text-xs tabular-nums text-slate-300">
              {report.passed} of {report.total} passed
            </span>
          </div>

          <div className="rounded-2xl border border-white/15 bg-white/[0.08] p-5 shadow-[0_8px_32px_rgba(0,0,0,0.35)] backdrop-blur-xl">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Pass / Fail
            </span>
            <div className="mt-2 flex items-baseline gap-3 tabular-nums">
              <span className="text-3xl font-bold text-white">
                {report.passed} <span className="text-lg font-semibold text-emerald-300">Pass</span>
              </span>
              <span className="text-lg font-semibold text-rose-300">
                {report.failed} Fail
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-white/15 bg-white/[0.08] p-5 shadow-[0_8px_32px_rgba(0,0,0,0.35)] backdrop-blur-xl">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
              <ShieldCheck className="h-3.5 w-3.5 text-slate-300" />
              Guardrail Pass Rate
            </span>
            <div className="mt-2 text-3xl font-bold tabular-nums text-white">
              {report.guardrail_pass_rate_pct}%
            </div>
            <span className="mt-1 block text-xs tabular-nums text-slate-300">
              {report.guardrail_pass_count} of {report.total} guardrails matched
            </span>
          </div>
        </div>
      )}

      {/* Agent Feedback Summary */}
      {feedback && (
        <div className="rounded-2xl border border-white/15 bg-white/[0.08] p-5 shadow-[0_8px_32px_rgba(0,0,0,0.35)] backdrop-blur-xl">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Agent Feedback ({feedback.total} total)
            </h3>
            <div className="flex flex-wrap gap-3 text-xs tabular-nums">
              <span className="text-emerald-300">
                Accept: <strong>{feedback.acceptance_rate_pct}%</strong> ({feedback.accepted})
              </span>
              <span className="text-slate-200">
                Edit: <strong>{feedback.edit_rate_pct}%</strong> ({feedback.edited})
              </span>
              <span className="text-rose-300">
                Reject: <strong>{feedback.rejection_rate_pct}%</strong> ({feedback.rejected})
              </span>
            </div>
          </div>
          {Object.keys(feedback.rejection_reasons).length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/10 pt-3 text-xs">
              <span className="text-slate-400">Rejection reasons:</span>
              {Object.entries(feedback.rejection_reasons).map(([reason, count]) => (
                <span
                  key={reason}
                  className="rounded-lg border border-rose-400/25 bg-rose-500/10 px-2 py-0.5 tabular-nums text-rose-200"
                >
                  {reason}: {count}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Results / Test Cases Table */}
      <div className="overflow-hidden rounded-2xl border border-white/15 bg-white/[0.08] shadow-[0_8px_32px_rgba(0,0,0,0.35)] backdrop-blur-xl">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="border-b border-white/10 bg-white/[0.05] text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <tr>
                <th className="w-8 px-3 py-3" />
                <th className="px-4 py-3">Case</th>
                <th className="px-4 py-3">Question</th>
                <th className="px-4 py-3">Program</th>
                <th className="px-4 py-3">Guardrail</th>
                <th className="px-4 py-3">Result</th>
                <th className="px-4 py-3">Latency</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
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
                      className="cursor-pointer align-top transition hover:bg-white/[0.04]"
                    >
                      <td className="px-3 py-3.5 text-slate-400">
                        {isOpen ? (
                          <ChevronDown className="h-4 w-4 text-slate-200" />
                        ) : (
                          <ChevronRight className="h-4 w-4" />
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-mono font-semibold text-slate-50">{row.id}</div>
                        <div className="text-[11px] text-slate-400">{row.category}</div>
                      </td>
                      <td className="max-w-xs px-4 py-3">
                        <div className="font-medium text-slate-50">{row.question}</div>
                        {isResult && row.error && (
                          <p className="mt-1 text-[11px] font-medium text-rose-300">{row.error}</p>
                        )}
                        {isResult && row.missing_facts.length > 0 && !row.error && (
                          <p className="mt-1 text-[11px] text-rose-300">
                            Missing facts: {row.missing_facts.join(', ')}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-medium text-slate-200">{row.expected_program}</span>
                        {isResult && !row.program_passed && (
                          <div className="text-[11px] text-rose-300">
                            Got: {row.actual_program || 'none'}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px]">
                        <span className="rounded-md border border-white/10 bg-white/[0.06] px-2 py-0.5 text-slate-200">
                          {row.expected_guardrail}
                        </span>
                        {isResult && !row.guardrail_passed && (
                          <div className="mt-1 text-rose-300">Got: {row.actual_guardrail}</div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {!isResult ? (
                          <span className="text-slate-400">Not run</span>
                        ) : row.passed ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-400/15 px-2.5 py-0.5 font-semibold text-emerald-300">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Pass
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full border border-rose-400/30 bg-rose-400/15 px-2.5 py-0.5 font-semibold text-rose-300">
                            <XCircle className="h-3.5 w-3.5" />
                            Fail
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] tabular-nums text-slate-300">
                        {isResult ? `${row.latency_ms}ms` : '—'}
                      </td>
                    </tr>

                    {isOpen && (
                      <tr className="bg-white/[0.04]">
                        <td colSpan={7} className="px-6 py-4">
                          <div className="grid grid-cols-1 gap-4 rounded-xl border border-white/10 bg-white/[0.05] p-4 sm:grid-cols-2">
                            <div className="space-y-2">
                              <div>
                                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                                  Cardholder ID
                                </span>
                                <p className="mt-0.5 font-mono text-xs text-slate-100">
                                  {row.cardholder_id}
                                </p>
                              </div>
                              <div>
                                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                                  Expected Key Facts
                                </span>
                                <div className="mt-1 flex flex-wrap gap-1.5">
                                  {row.expected_key_facts.map((fact) => {
                                    const isMissing =
                                      isResult && row.missing_facts.includes(fact)
                                    return (
                                      <span
                                        key={fact}
                                        className={`rounded-md border px-2 py-0.5 font-mono text-[11px] tabular-nums ${
                                          isMissing
                                            ? 'border-rose-400/30 bg-rose-400/15 text-rose-300'
                                            : 'border-white/15 bg-white/[0.08] text-slate-100'
                                        }`}
                                      >
                                        {fact}
                                      </span>
                                    )
                                  })}
                                </div>
                              </div>
                            </div>

                            <div className="space-y-2">
                              <div>
                                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                                  {isResult ? 'Actual Answer' : 'Status'}
                                </span>
                                <p className="mt-0.5 text-xs leading-relaxed text-slate-200">
                                  {isResult
                                    ? row.actual_answer || row.error || 'No answer returned.'
                                    : 'Run evals to view the actual generated answer and guardrail result.'}
                                </p>
                              </div>
                              {isResult && (
                                <div className="flex flex-wrap gap-3 pt-1 text-[11px] text-slate-300">
                                  <span>
                                    Program:{' '}
                                    <strong className="text-slate-100">
                                      {row.actual_program || 'none'}
                                    </strong>
                                  </span>
                                  <span>
                                    Guardrail:{' '}
                                    <strong className="font-mono text-slate-100">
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
