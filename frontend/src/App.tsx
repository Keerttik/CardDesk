import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  FileText,
  HelpCircle,
  MessageSquare,
  Pencil,
  Send,
  ShieldAlert,
  ShieldBan,
  Wrench,
  X,
} from 'lucide-react'
import EvalPanel from './EvalPanel'
import HowItWorksPanel from './HowItWorksPanel'
import type { AskResponse, CardholderDetails, CardholderProfile } from './types'

interface SuggestedQuestion {
  question: string;
  signal: string;
  badge?: string;
}

function parseIsoDateLocal(isoDate: string): Date | null {
  const parts = isoDate.split('-').map(Number)
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null
  const [year, month, day] = parts
  return new Date(year, month - 1, day)
}

function formatLatency(ms: number): string {
  if (ms < 1000) return `${ms}ms`
  return `${(ms / 1000).toFixed(2)}s`
}

function formatDateLong(isoDate: string): string {
  const d = parseIsoDateLocal(isoDate)
  if (!d) return isoDate
  return d.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })
}

function buildLikelyQuestions(
  details: CardholderDetails | null,
  profile: CardholderProfile | null,
): SuggestedQuestion[] {
  const triggered: SuggestedQuestion[] = []
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const msPerDay = 86_400_000

  if (details) {
    const recentLateFee = details.due_dates_and_fees.fees.find((f) => {
      if (!f.fee_type.toLowerCase().includes('late')) return false
      const feeDate = parseIsoDateLocal(f.date)
      if (!feeDate) return false
      const diffDays = (today.getTime() - feeDate.getTime()) / msPerDay
      return diffDays >= 0 && diffDays <= 60
    })

    if (recentLateFee) {
      const feeSignal = `Late fee $${recentLateFee.amount.toFixed(2)} charged ${formatDateLong(recentLateFee.date)}`
      triggered.push(
        { question: 'Why was I charged a late fee?', signal: feeSignal },
        { question: 'Can you waive the fee?', signal: feeSignal },
      )
    }

    if (details.open_disputes.length > 0) {
      const d = details.open_disputes[0]
      triggered.push({
        question: "What's the status of my dispute?",
        signal: `Open dispute: $${d.amount.toFixed(2)}, ${d.merchant}`,
      })
    }

    const upcomingDue = details.due_dates_and_fees.due_dates.find((dd) => {
      const dueDate = parseIsoDateLocal(dd.due_date)
      if (!dueDate) return false
      const diffDays = (dueDate.getTime() - today.getTime()) / msPerDay
      return diffDays >= 0 && diffDays <= 14
    })

    if (upcomingDue) {
      triggered.push({
        question: 'When is my payment due, and how much is the minimum?',
        signal: `Payment due ${formatDateLong(upcomingDue.due_date)} ($${upcomingDue.minimum_payment_due.toFixed(2)} min)`,
      })
    }
  }

  const general: SuggestedQuestion[] = [
    {
      question: 'How long is my grace period?',
      signal: profile ? `${profile.program_name} policy` : 'Card program policy',
    },
    {
      question: 'Can I get a mortgage?',
      signal: '',
      badge: 'Out of scope',
    },
  ]

  return [...triggered, ...general]
}

export default function App() {
  const [activeTab, setActiveTab] = useState<'console' | 'evals' | 'how-it-works'>('console')
  const [cardholders, setCardholders] = useState<CardholderProfile[]>([])
  const [selectedId, setSelectedId] = useState<string>('ch_001')
  const [callerDetails, setCallerDetails] = useState<CardholderDetails | null>(null)
  const [question, setQuestion] = useState<string>('')
  const [loading, setLoading] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<AskResponse | null>(null)
  const [feedbackMode, setFeedbackMode] = useState<'idle' | 'editing' | 'rejecting' | 'submitted'>('idle')
  const [feedbackAction, setFeedbackAction] = useState<'accept' | 'edit' | 'reject' | null>(null)
  const [editedScript, setEditedScript] = useState<string>('')
  const [rejectReason, setRejectReason] = useState<string>('Wrong info')

  useEffect(() => {
    fetch('/api/cardholders')
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load cardholders')
        return res.json()
      })
      .then((data) => {
        const list: CardholderProfile[] = data.cardholders || []
        setCardholders(list)
        if (list.length > 0 && !list.some((c) => c.cardholder_id === selectedId)) {
          setSelectedId(list[0].cardholder_id)
        }
      })
      .catch((err) => setError(err.message))
  }, [])

  useEffect(() => {
    if (!selectedId) return
    fetch(`/api/cardholders/${selectedId}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: CardholderDetails | null) => {
        if (data) setCallerDetails(data)
      })
      .catch(() => {})
  }, [selectedId])

  const selectedProfile = cardholders.find((c) => c.cardholder_id === selectedId) || null
  const nextDue =
    callerDetails?.due_dates_and_fees.due_dates.find(
      (dd) => !dd.status.toLowerCase().startsWith('paid'),
    ) ||
    callerDetails?.due_dates_and_fees.due_dates[0] ||
    null
  const lastPayment = callerDetails?.payments[0] || null
  const recentFee = callerDetails?.due_dates_and_fees.fees[0] || null
  const openDisputes = callerDetails?.open_disputes || []
  const openDisputeTotal = openDisputes.reduce((sum, d) => sum + d.amount, 0)
  const likelyQuestions = buildLikelyQuestions(callerDetails, selectedProfile)

  async function askQuestion(cardholderId: string, q: string) {
    if (!q.trim()) return
    setLoading(true)
    setError(null)
    setFeedbackMode('idle')
    setFeedbackAction(null)
    try {
      const res = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cardholder_id: cardholderId, question: q }),
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.detail || 'Request failed')
      }
      setResult(data)
      setEditedScript(data.suggested_answer || '')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error')
    } finally {
      setLoading(false)
    }
  }

  async function submitFeedback(action: 'accept' | 'edit' | 'reject', reason?: string) {
    try {
      await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          reason: action === 'reject' ? reason : undefined,
          cardholder_id: selectedId,
          question,
        }),
      })
      if (action === 'edit' && result) {
        setResult({ ...result, suggested_answer: editedScript })
      }
      setFeedbackAction(action)
      setFeedbackMode('submitted')
    } catch {
      // keep UI non-blocking
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    askQuestion(selectedId, question)
  }

  function handleCallerChange(newId: string) {
    setSelectedId(newId)
    setQuestion('')
    setResult(null)
    setError(null)
    setFeedbackMode('idle')
    setFeedbackAction(null)
  }

  function handleSuggestionClick(q: string) {
    setQuestion(q)
  }

  return (
    <div className="relative min-h-screen bg-gradient-to-br from-[#0B1020] to-[#1E1B4B] text-slate-50">
      {/* Decorative blurred glows */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div className="absolute -top-32 -left-32 h-[480px] w-[480px] rounded-full bg-[#6366F1]/30 blur-[120px]" />
        <div className="absolute -right-32 -bottom-32 h-[480px] w-[480px] rounded-full bg-[#14B8A6]/20 blur-[120px]" />
      </div>

      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-white/10 bg-[#0B1020]/70 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/20 bg-gradient-to-br from-indigo-500 to-violet-500 text-white shadow-sm">
              <CreditCard className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-slate-50">
                CardDesk Copilot
              </h1>
              <p className="text-xs text-slate-400">
                Internal Agent-Assist Console (Human-in-the-Loop)
              </p>
            </div>
          </div>
          <nav className="flex items-center gap-1 rounded-xl border border-white/10 bg-white/[0.06] p-1">
            <button
              type="button"
              onClick={() => setActiveTab('console')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                activeTab === 'console'
                  ? 'bg-white/15 text-white shadow-xs'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <MessageSquare className="h-3.5 w-3.5" />
              Agent Console
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('evals')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                activeTab === 'evals'
                  ? 'bg-white/15 text-white shadow-xs'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              Eval Panel
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('how-it-works')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                activeTab === 'how-it-works'
                  ? 'bg-white/15 text-white shadow-xs'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              How It Works
            </button>
          </nav>
        </div>
      </header>

      {activeTab === 'evals' ? (
        <main className="relative z-10 mx-auto max-w-6xl px-6 py-6">
          <EvalPanel />
        </main>
      ) : activeTab === 'how-it-works' ? (
        <main className="relative z-10 mx-auto max-w-6xl px-6 py-6">
          <HowItWorksPanel />
        </main>
      ) : (
      <main className="relative z-10 mx-auto grid max-w-6xl grid-cols-1 gap-6 px-6 py-6 lg:grid-cols-12">
        {/* Left Column: Caller on the Line & Question Box */}
        <section className="space-y-5 lg:col-span-5">
          <div className="rounded-2xl border border-white/15 bg-white/[0.08] p-5 shadow-[0_8px_32px_rgba(0,0,0,0.35)] backdrop-blur-xl">
            <label
              htmlFor="cardholder-select"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-400"
            >
              CALLER ON THE LINE
            </label>
            <select
              id="cardholder-select"
              value={selectedId}
              onChange={(e) => handleCallerChange(e.target.value)}
              className="mt-2 w-full rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2 text-sm font-medium text-white focus:border-indigo-400/60 focus:ring-2 focus:ring-indigo-400/30 focus:outline-none"
            >
              {cardholders.map((ch) => (
                <option
                  key={ch.cardholder_id}
                  value={ch.cardholder_id}
                  className="bg-[#11162B] text-slate-50"
                >
                  {ch.name} ({ch.masked_card_number}) — {ch.program_name}
                </option>
              ))}
            </select>
            <p className="mt-1.5 text-[11px] text-slate-400">
              Demo: in production the caller is identified by the phone system.
            </p>

            {selectedProfile && (
              <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.05] p-3.5 text-xs text-slate-200">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-50">
                      {selectedProfile.name}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-400/15 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                      <CheckCircle2 className="h-3 w-3" />
                      Identity Verified
                    </span>
                  </div>
                  <span className="rounded-md border border-white/10 bg-white/10 px-2 py-0.5 font-mono text-[11px] tabular-nums text-slate-200">
                    {selectedProfile.masked_card_number}
                  </span>
                </div>

                <dl className="mt-3 space-y-2 text-slate-300">
                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-[11px] text-slate-400">Card program</dt>
                    <dd className="text-right font-medium text-slate-50">
                      {selectedProfile.program_name}
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-[11px] text-slate-400">Next payment due</dt>
                    <dd className="text-right font-medium tabular-nums text-slate-50">
                      {nextDue
                        ? `${formatDateLong(nextDue.due_date)} ($${nextDue.minimum_payment_due.toFixed(2)} min)`
                        : '—'}
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-[11px] text-slate-400">Last payment</dt>
                    <dd className="flex items-center justify-end gap-1.5 text-right font-medium tabular-nums text-slate-50">
                      {lastPayment ? (
                        <>
                          <span>
                            ${lastPayment.amount.toFixed(2)} on{' '}
                            {formatDateLong(lastPayment.payment_date)}
                          </span>
                          {!lastPayment.on_time && (
                            <span className="rounded border border-amber-400/30 bg-amber-400/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                              Late
                            </span>
                          )}
                        </>
                      ) : (
                        'None'
                      )}
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-[11px] text-slate-400">Recent fees</dt>
                    <dd className="text-right font-medium tabular-nums text-slate-50">
                      {recentFee
                        ? `${recentFee.fee_type} ($${recentFee.amount.toFixed(2)}, ${formatDateLong(recentFee.date)})`
                        : 'None'}
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-[11px] text-slate-400">Open disputes</dt>
                    <dd className="text-right font-medium tabular-nums text-slate-50">
                      {openDisputes.length > 0
                        ? `${openDisputes.length} ($${openDisputeTotal.toFixed(2)})`
                        : 'None'}
                    </dd>
                  </div>
                </dl>
              </div>
            )}
          </div>

          {/* Question Input */}
          <div className="rounded-2xl border border-white/15 bg-white/[0.08] p-5 shadow-[0_8px_32px_rgba(0,0,0,0.35)] backdrop-blur-xl">
            <form onSubmit={handleSubmit} className="space-y-3">
              <label
                htmlFor="question-input"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-400"
              >
                Customer Question
              </label>
              <textarea
                id="question-input"
                rows={3}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Type what the cardholder is asking on the call..."
                className="w-full rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2 text-sm text-white placeholder:text-slate-400 focus:border-indigo-400/60 focus:ring-2 focus:ring-indigo-400/30 focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading || !question.trim()}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                {loading ? 'Checking policy & account...' : 'Get Suggested Answer'}
              </button>
            </form>

            <div className="mt-5 border-t border-white/10 pt-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                LIKELY REASONS FOR THIS CALL
              </p>
              <div className="flex flex-col gap-2">
                {likelyQuestions.map((item) => (
                  <button
                    key={item.question}
                    type="button"
                    onClick={() => handleSuggestionClick(item.question)}
                    className="rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2 text-left transition hover:border-white/20 hover:bg-white/[0.12]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-50">
                        {item.question}
                      </span>
                      {item.badge && (
                        <span className="shrink-0 rounded-md border border-white/15 bg-white/10 px-1.5 py-0.5 text-[10px] font-medium text-slate-300">
                          {item.badge}
                        </span>
                      )}
                    </div>
                    {item.signal && (
                      <span className="mt-0.5 block text-[11px] tabular-nums text-slate-400">
                        {item.signal}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Right Column: Answer Card, Citations, Trace */}
        <section className="space-y-5 lg:col-span-7">
          {error && (
            <div className="rounded-2xl border border-rose-400/30 bg-rose-500/15 p-4 text-sm text-rose-200 backdrop-blur-xl">
              <strong>Error:</strong> {error}
            </div>
          )}

          {loading && (
            <div className="rounded-2xl border border-white/25 bg-white/[0.14] p-6 shadow-[0_8px_32px_rgba(0,0,0,0.35)] backdrop-blur-xl">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div className="h-6 w-36 animate-pulse rounded-full bg-white/15" />
                <div className="h-6 w-28 animate-pulse rounded-md bg-white/10" />
              </div>
              <div className="mt-4 space-y-2.5">
                <div className="h-3 w-32 animate-pulse rounded bg-white/15" />
                <div className="h-4 w-full animate-pulse rounded bg-white/20" />
                <div className="h-4 w-11/12 animate-pulse rounded bg-white/20" />
                <div className="h-4 w-3/4 animate-pulse rounded bg-white/15" />
              </div>
            </div>
          )}

          {!loading && !result && !error && (
            <div className="flex h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-white/20 bg-white/[0.06] p-8 text-center backdrop-blur-xl">
              <HelpCircle className="h-8 w-8 text-slate-400" />
              <p className="mt-3 text-sm font-medium text-slate-300">
                Select a cardholder and ask a question to get a grounded, cited answer.
              </p>
            </div>
          )}

          {!loading && result && (
            <>
              {/* Suggested Answer Card (Hero) */}
              <div
                key={`${result.latency_ms}-${result.suggested_answer.slice(0, 24)}`}
                className="animate-answer-in rounded-2xl border border-white/25 bg-white/[0.14] p-5 shadow-[0_8px_32px_rgba(0,0,0,0.35)] backdrop-blur-xl"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                  <div className="flex items-center gap-2">
                    {result.status === 'answered' && (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-400/15 px-2.5 py-1 text-xs font-semibold text-emerald-300 shadow-[0_0_16px_rgba(52,211,153,0.18)]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Grounded Answer
                      </span>
                    )}
                    {result.status === 'needs_supervisor_approval' && (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-400/15 px-2.5 py-1 text-xs font-semibold text-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.18)]">
                        <ShieldAlert className="h-3.5 w-3.5" />
                        Needs Supervisor Approval
                      </span>
                    )}
                    {result.status === 'insufficient_information' && (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-400/30 bg-slate-400/15 px-2.5 py-1 text-xs font-semibold text-slate-200">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Fallback Triggered
                      </span>
                    )}
                    {result.status === 'injection_blocked' && (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/35 bg-rose-500/20 px-2.5 py-1 text-xs font-semibold text-rose-200 shadow-[0_0_16px_rgba(244,63,94,0.2)]">
                        <ShieldBan className="h-3.5 w-3.5" />
                        Blocked: possible prompt injection
                      </span>
                    )}
                  </div>

                  <span className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-white/10 px-2.5 py-1 text-xs font-medium tabular-nums text-slate-200">
                    <Clock className="h-3.5 w-3.5 text-slate-300" />
                    {result.trace.guardrail_triggered === 'waiver_blocked' ||
                    result.trace.guardrail_triggered.startsWith('injection_blocked') ||
                    (result.trace.guardrail_triggered === 'idk_triggered' &&
                      result.trace.documents_retrieved.length === 0)
                      ? 'Instant (rule-based guardrail)'
                      : `Answered in ${formatLatency(result.latency_ms)}`}
                  </span>
                </div>

                {result.trace.pii_redacted && (
                  <div className="mt-3 rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-1.5 text-xs font-medium text-amber-200">
                    Sensitive data was masked before processing.
                  </div>
                )}

                <div className="mt-4">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Suggested Agent Script
                  </h2>
                  {feedbackMode === 'editing' ? (
                    <div className="mt-2 space-y-2">
                      <textarea
                        rows={3}
                        value={editedScript}
                        onChange={(e) => setEditedScript(e.target.value)}
                        className="w-full rounded-xl border border-white/20 bg-white/[0.08] px-3 py-2 text-sm text-white focus:border-indigo-400/60 focus:ring-2 focus:ring-indigo-400/30 focus:outline-none"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => submitFeedback('edit')}
                          className="rounded-lg bg-gradient-to-r from-indigo-500 to-violet-500 px-3 py-1.5 text-xs font-medium text-white hover:brightness-110"
                        >
                          Save Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setFeedbackMode('idle')}
                          className="rounded-lg border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs text-slate-300 hover:bg-white/[0.12]"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="mt-2 text-lg leading-relaxed text-white">
                      {result.suggested_answer}
                    </p>
                  )}
                </div>

                {/* Agent Feedback Controls */}
                <div className="mt-4 border-t border-white/10 pt-3">
                  {feedbackMode === 'submitted' ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-300">
                      <Check className="h-3.5 w-3.5" />
                      Feedback recorded ({feedbackAction})
                    </span>
                  ) : feedbackMode === 'rejecting' ? (
                    <div className="space-y-2">
                      <span className="block text-xs font-medium text-slate-300">
                        Select rejection reason:
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {['Wrong info', 'Wrong program', 'Not relevant', 'Tone', 'Other'].map(
                          (reason) => (
                            <button
                              key={reason}
                              type="button"
                              onClick={() => {
                                setRejectReason(reason)
                                submitFeedback('reject', reason)
                              }}
                              className={`rounded-lg border px-2.5 py-1 text-xs transition ${
                                rejectReason === reason
                                  ? 'border-rose-400/40 bg-rose-500/20 text-rose-200'
                                  : 'border-white/15 bg-white/[0.06] text-slate-200 hover:bg-white/[0.12]'
                              }`}
                            >
                              {reason}
                            </button>
                          ),
                        )}
                        <button
                          type="button"
                          onClick={() => setFeedbackMode('idle')}
                          className="rounded-lg px-2 py-1 text-xs text-slate-400 hover:text-slate-200"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="mr-1 text-[11px] font-medium uppercase tracking-wider text-slate-400">
                        Agent Feedback:
                      </span>
                      <button
                        type="button"
                        onClick={() => submitFeedback('accept')}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-1 text-xs font-medium text-emerald-300 transition hover:bg-emerald-400/20"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditedScript(result.suggested_answer)
                          setFeedbackMode('editing')
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1 text-xs font-medium text-slate-200 transition hover:bg-white/[0.12]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setFeedbackMode('rejecting')}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-400/30 bg-rose-500/10 px-2.5 py-1 text-xs font-medium text-rose-300 transition hover:bg-rose-500/20"
                      >
                        <X className="h-3.5 w-3.5" />
                        Reject
                      </button>
                    </div>
                  )}
                </div>

                {result.supervisor_summary && (
                  <div className="mt-4 rounded-xl border border-amber-400/30 bg-amber-400/10 p-4 text-xs text-amber-100">
                    <div className="font-semibold uppercase tracking-wider text-amber-300">
                      Supervisor Escalation Summary
                    </div>
                    <dl className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                      <div>
                        <dt className="text-amber-300/80">Cardholder</dt>
                        <dd className="font-medium tabular-nums text-white">
                          {result.supervisor_summary.cardholder_name} (
                          {result.supervisor_summary.masked_card_number})
                        </dd>
                      </div>
                      <div>
                        <dt className="text-amber-300/80">Program</dt>
                        <dd className="font-medium text-white">
                          {result.supervisor_summary.program_name}
                        </dd>
                      </div>
                      <div className="sm:col-span-2">
                        <dt className="text-amber-300/80">Fee in Question</dt>
                        <dd className="font-medium tabular-nums text-white">
                          {result.supervisor_summary.fee_in_question}
                        </dd>
                      </div>
                      <div className="sm:col-span-2">
                        <dt className="text-amber-300/80">Customer Request</dt>
                        <dd className="font-medium text-white">
                          &ldquo;{result.supervisor_summary.customer_request}&rdquo;
                        </dd>
                      </div>
                    </dl>
                  </div>
                )}
              </div>

              {/* Citations Card */}
              <div className="rounded-2xl border border-white/15 bg-white/[0.08] p-5 shadow-[0_8px_32px_rgba(0,0,0,0.35)] backdrop-blur-xl">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  <FileText className="h-4 w-4" />
                  Citations ({result.citations.length})
                </div>
                {result.citations.length === 0 ? (
                  <p className="mt-3 text-xs text-slate-400">
                    No policy sections or account records cited.
                  </p>
                ) : (
                  <ul className="mt-3 space-y-2.5">
                    {result.citations.map((cit, idx) => (
                      <li
                        key={idx}
                        className="rounded-xl border border-white/10 bg-white/[0.05] p-3 text-xs"
                      >
                        {cit.type === 'policy' ? (
                          <>
                            <div className="font-semibold text-slate-50">
                              Policy: {cit.program_name} — {cit.section_title}
                            </div>
                            <p className="mt-1 text-slate-300">{cit.snippet}</p>
                          </>
                        ) : (
                          <>
                            <div className="font-semibold text-slate-50">
                              Account ({cit.record_type} {cit.record_id})
                            </div>
                            <p className="mt-1 tabular-nums text-slate-300">{cit.summary}</p>
                          </>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Reasoning Trace Card */}
              <div className="rounded-2xl border border-white/15 bg-white/[0.08] p-5 shadow-[0_8px_32px_rgba(0,0,0,0.35)] backdrop-blur-xl">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  <Wrench className="h-4 w-4" />
                  Reasoning &amp; Verification Trace
                </div>
                <div className="mt-3 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                  <div className="rounded-xl border border-white/10 bg-white/[0.05] p-3">
                    <span className="block text-slate-400">Program Detected</span>
                    <span className="font-semibold text-slate-50">
                      {result.trace.program_detected} ({result.trace.program_id})
                    </span>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-white/[0.05] p-3">
                    <span className="block text-slate-400">Guardrail Status</span>
                    <span className="font-mono font-semibold text-slate-50">
                      {result.trace.pii_redacted
                        ? result.trace.guardrail_triggered === 'none'
                          ? 'pii_redacted'
                          : `${result.trace.guardrail_triggered} + pii_redacted`
                        : result.trace.guardrail_triggered}
                    </span>
                  </div>
                </div>

                <div className="mt-4 space-y-3 text-xs">
                  <div>
                    <h3 className="font-semibold text-slate-300">Tools Called</h3>
                    <ul className="mt-1.5 space-y-1">
                      {result.trace.tools_called.map((t, i) => (
                        <li
                          key={i}
                          className="rounded-xl border border-white/10 bg-white/[0.05] px-2.5 py-1.5 text-slate-300"
                        >
                          <span className="font-mono font-semibold text-slate-50">
                            {t.tool_name}
                          </span>{' '}
                          — {t.summary}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h3 className="font-semibold text-slate-300">Policy Documents Retrieved</h3>
                    {result.trace.documents_retrieved.length === 0 ? (
                      <p className="mt-1 text-slate-400">None</p>
                    ) : (
                      <ul className="mt-1.5 space-y-1">
                        {result.trace.documents_retrieved.map((doc) => (
                          <li
                            key={doc.chunk_id}
                            className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.05] px-2.5 py-1.5 text-slate-300"
                          >
                            <span>
                              <span className="font-semibold text-slate-50">
                                {doc.section_title}
                              </span>{' '}
                              <span className="font-mono text-[11px] text-slate-400">
                                ({doc.chunk_id})
                              </span>
                            </span>
                            <span className="font-mono text-[11px] tabular-nums text-slate-400">
                              score: {doc.score}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </div>
            </>
          )}
        </section>
      </main>
      )}
    </div>
  )
}
