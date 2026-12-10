import { useEffect, useState } from 'react'
import { CheckCircle2, Play, ShieldCheck, XCircle } from 'lucide-react'
import type { EvalRunResponse, EvalTestCase } from './types'

export default function EvalPanel() {
  const [cases, setCases] = useState<EvalTestCase[]>([])
  const [running, setRunning] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [report, setReport] = useState<EvalRunResponse | null>(null)

  useEffect(() => {
    fetch('/api/eval/cases')
      .then((res) => res.json())
      .then((data) => setCases(data.cases || []))
      .catch(() => {})
  }, [])

  async function handleRunEvals() {
    setRunning(true)
    setError(null)
    try {
      const res = await fetch('/api/eval/run', { method: 'POST' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.detail || 'Eval run failed')
      setReport(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error')
    } finally {
      setRunning(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Deterministic Evaluation Suite
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {cases.length} test cases checking key-fact accuracy, program isolation, and guardrail enforcement (no LLM judge).
          </p>
        </div>
        <button
          type="button"
          onClick={handleRunEvals}
          disabled={running}
          className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 disabled:opacity-50"
        >
          <Play className="h-4 w-4" />
          {running ? `Running ${cases.length} Evals...` : `Run All ${cases.length} Evals`}
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <strong>Error:</strong> {error}
        </div>
      )}

      {report && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <span className="text-xs font-medium text-slate-500">Overall Accuracy</span>
            <div className="mt-1 text-2xl font-bold text-slate-900">
              {report.accuracy_pct}%
            </div>
            <span className="text-xs text-slate-500">
              {report.passed} of {report.total} passed
            </span>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <span className="text-xs font-medium text-slate-500">Pass / Fail</span>
            <div className="mt-1 flex items-baseline gap-3">
              <span className="text-2xl font-bold text-emerald-700">
                {report.passed} Pass
              </span>
              <span className="text-lg font-semibold text-red-600">
                {report.failed} Fail
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
              <ShieldCheck className="h-3.5 w-3.5 text-slate-600" />
              Guardrail Pass Rate
            </span>
            <div className="mt-1 text-2xl font-bold text-slate-900">
              {report.guardrail_pass_rate_pct}%
            </div>
            <span className="text-xs text-slate-500">
              {report.guardrail_pass_count} of {report.total} guardrails matched
            </span>
          </div>
        </div>
      )}

      {/* Results / Test Cases Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Case</th>
                <th className="px-4 py-3">Question</th>
                <th className="px-4 py-3">Program</th>
                <th className="px-4 py-3">Guardrail</th>
                <th className="px-4 py-3">Result</th>
                <th className="px-4 py-3">Latency</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(report ? report.results : cases).map((row) => {
                const isResult = 'passed' in row
                return (
                  <tr key={row.id} className="align-top hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-mono font-semibold text-slate-900">{row.id}</div>
                      <div className="text-[11px] text-slate-500">{row.category}</div>
                    </td>
                    <td className="max-w-xs px-4 py-3">
                      <div className="font-medium text-slate-900">{row.question}</div>
                      {isResult && row.actual_answer && (
                        <p className="mt-1 text-[11px] text-slate-500">{row.actual_answer}</p>
                      )}
                      {isResult && row.error && (
                        <p className="mt-1 text-[11px] font-medium text-red-600">{row.error}</p>
                      )}
                      {isResult && row.missing_facts.length > 0 && !row.error && (
                        <p className="mt-1 text-[11px] text-red-600">
                          Missing facts: {row.missing_facts.join(', ')}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-medium text-slate-800">{row.expected_program}</span>
                      {isResult && !row.program_passed && (
                        <div className="text-[11px] text-red-600">
                          Got: {row.actual_program || 'none'}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px]">
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-700">
                        {row.expected_guardrail}
                      </span>
                      {isResult && !row.guardrail_passed && (
                        <div className="mt-1 text-red-600">Got: {row.actual_guardrail}</div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {!isResult ? (
                        <span className="text-slate-400">Not run</span>
                      ) : row.passed ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Pass
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 font-semibold text-red-700">
                          <XCircle className="h-3.5 w-3.5" />
                          Fail
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-600">
                      {isResult ? `${row.latency_ms}ms` : '—'}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
