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
  ShieldCheck,
  TrendingUp,
  Wrench,
  X,
} from 'lucide-react'
import BusinessImpactPanel from './BusinessImpactPanel'
import EvalPanel from './EvalPanel'
import HowItWorksPanel from './HowItWorksPanel'
import SecurityCompliancePanel from './SecurityCompliancePanel'
import type { AskResponse, CardholderDetails, CardholderProfile } from './types'

interface SuggestedQuestion {
  question: string;
  signal: string;
  badge?: string;
}

function getProgramTagClass(programIdOrName: string): string {
  const key = programIdOrName.toLowerCase()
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
  const [activeTab, setActiveTab] = useState<'console' | 'evals' | 'how-it-works' | 'business-impact' | 'security'>('console')
  const [cardholders, setCardholders] = useState<CardholderProfile[]>([])
  const [selectedId, setSelectedId] = useState<string>('ch_001')
  const [callerDetails, setCallerDetails] = useState<CardholderDetails | null>(null)
  const [question, setQuestion] = useState<string>('')
  const [loading, setLoading] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<AskResponse | null>(null)
  const [lastAskedQuestion, setLastAskedQuestion] = useState<string | null>(null)
  const [feedbackMode, setFeedbackMode] = useState<'idle' | 'editing' | 'rejecting' | 'submitted'>('idle')
  const [feedbackAction, setFeedbackAction] = useState<'accept' | 'edit' | 'reject' | null>(null)
  const [editedScript, setEditedScript] = useState<string>('')
  const [rejectReason, setRejectReason] = useState<string>('Wrong info')
  const [escalateIdkOpen, setEscalateIdkOpen] = useState<boolean>(false)
  const [gapLogged, setGapLogged] = useState<boolean>(false)
  const [simulateOutage, setSimulateOutage] = useState<boolean>(false)
  const [realOutageDetected, setRealOutageDetected] = useState<boolean>(false)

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
    setLastAskedQuestion(q)
    setLoading(true)
    setError(null)
    setFeedbackMode('idle')
    setFeedbackAction(null)
    setEscalateIdkOpen(false)
    setGapLogged(false)
    try {
      const res = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cardholder_id: cardholderId,
          question: q,
          simulate_outage: simulateOutage,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.detail || 'Request failed')
      }
      setRealOutageDetected(Boolean(data.degraded_mode) && !simulateOutage)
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
          audit_id: result?.audit_id ?? undefined,
          program_name: result?.trace.program_detected,
          original_answer: result?.suggested_answer,
          edited_answer: action === 'edit' ? editedScript : undefined,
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
    setEscalateIdkOpen(false)
    setGapLogged(false)
  }

  async function handleLogKnowledgeGap() {
    if (!result) return
    try {
      const res = await fetch('/api/knowledge-gaps', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: result.masked_question || '',
          program_name: result.trace.program_detected,
        }),
      })
      if (res.ok) setGapLogged(true)
    } catch {
      // non-blocking
    }
  }

  function handleSuggestionClick(q: string) {
    setQuestion(q)
  }

  return (
    <div className="flex min-h-screen flex-col bg-white text-[#333F48]">
      {/* Full-width Header Bar */}
      <header className="sticky top-0 z-20 bg-[#13294B] text-white shadow-sm">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1C8195] text-white">
              <CreditCard className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-[22px] font-bold leading-tight tracking-tight text-white">
                CardDesk
              </h1>
              <p className="text-xs font-medium text-white/75">
                Agent Assist Console
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2.5">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                  simulateOutage || realOutageDetected
                    ? 'border-[#F59E0B]/50 bg-[#FEF3C7] text-[#9A5B00]'
                    : 'border-[#10B981]/50 bg-[#D1FAE5] text-[#065F46]'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    simulateOutage || realOutageDetected ? 'bg-[#F59E0B]' : 'bg-[#10B981]'
                  }`}
                />
                {simulateOutage || realOutageDetected ? 'AI: Degraded' : 'AI: Online'}
              </span>

              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-xs font-medium text-white/90 transition hover:bg-white/15">
                <input
                  type="checkbox"
                  checked={simulateOutage}
                  onChange={(e) => {
                    setSimulateOutage(e.target.checked)
                    if (!e.target.checked) setRealOutageDetected(false)
                  }}
                  className="h-3.5 w-3.5 accent-[#F59E0B]"
                />
                Simulate AI outage
              </label>
            </div>

            <nav className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setActiveTab('console')}
              className={`inline-flex items-center gap-1.5 border-b-2 pb-1.5 text-sm font-semibold text-white transition ${
                activeTab === 'console'
                  ? 'border-[#59BEC9]'
                  : 'border-transparent text-white/75 hover:text-white'
              }`}
            >
              <MessageSquare className="h-4 w-4" />
              Agent Console
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('evals')}
              className={`inline-flex items-center gap-1.5 border-b-2 pb-1.5 text-sm font-semibold text-white transition ${
                activeTab === 'evals'
                  ? 'border-[#59BEC9]'
                  : 'border-transparent text-white/75 hover:text-white'
              }`}
            >
              <BarChart3 className="h-4 w-4" />
              Eval Panel
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('how-it-works')}
              className={`inline-flex items-center gap-1.5 border-b-2 pb-1.5 text-sm font-semibold text-white transition ${
                activeTab === 'how-it-works'
                  ? 'border-[#59BEC9]'
                  : 'border-transparent text-white/75 hover:text-white'
              }`}
            >
              <BookOpen className="h-4 w-4" />
              How It Works
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('business-impact')}
              className={`inline-flex items-center gap-1.5 border-b-2 pb-1.5 text-sm font-semibold text-white transition ${
                activeTab === 'business-impact'
                  ? 'border-[#59BEC9]'
                  : 'border-transparent text-white/75 hover:text-white'
              }`}
            >
              <TrendingUp className="h-4 w-4" />
              Business Impact
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('security')}
              className={`inline-flex items-center gap-1.5 border-b-2 pb-1.5 text-sm font-semibold text-white transition ${
                activeTab === 'security'
                  ? 'border-[#59BEC9]'
                  : 'border-transparent text-white/75 hover:text-white'
              }`}
            >
              <ShieldCheck className="h-4 w-4" />
              Security &amp; Compliance
            </button>
          </nav>
          </div>
        </div>
      </header>

      {/* Thin Full-Width Info Banner */}
      <div className="bg-[#1C8195] px-6 py-2 text-center text-xs font-medium text-white">
        Agent-assist prototype: suggestions are reviewed by a human agent before anything is said to the customer.
      </div>

      {/* Main Content */}
      <div className="flex-1">
        {activeTab === 'evals' ? (
          <main className="mx-auto max-w-6xl px-6 py-8">
            <EvalPanel />
          </main>
        ) : activeTab === 'how-it-works' ? (
          <main className="mx-auto max-w-6xl px-6 py-8">
            <HowItWorksPanel />
          </main>
        ) : activeTab === 'business-impact' ? (
          <main className="mx-auto max-w-6xl px-6 py-8">
            <BusinessImpactPanel />
          </main>
        ) : activeTab === 'security' ? (
          <main className="mx-auto max-w-6xl px-6 py-8">
            <SecurityCompliancePanel lastAskedQuestion={lastAskedQuestion} />
          </main>
        ) : (
          <main className="mx-auto grid max-w-6xl grid-cols-1 gap-7 px-6 py-8 lg:grid-cols-12">
            {/* Left Column: Caller on the Line & Question Box */}
            <section className="space-y-6 lg:col-span-5">
              <div className="rounded-[24px] border border-[#DCDFE0] bg-white p-6 shadow-[0_8px_20px_rgba(0,0,0,0.08)]">
                <label
                  htmlFor="cardholder-select"
                  className="block text-xs font-semibold uppercase tracking-wider text-[#55606A]"
                >
                  CALLER ON THE LINE
                </label>
                <select
                  id="cardholder-select"
                  value={selectedId}
                  onChange={(e) => handleCallerChange(e.target.value)}
                  className="mt-2 w-full rounded-[12px] border border-[#DCDFE0] bg-white px-3.5 py-2.5 text-sm font-medium text-[#0D2442] focus:border-[#59BEC9] focus:ring-2 focus:ring-[#59BEC9]/40 focus:outline-none"
                >
                  {cardholders.map((ch) => (
                    <option key={ch.cardholder_id} value={ch.cardholder_id}>
                      {ch.name} ({ch.masked_card_number}) - {ch.program_name}
                    </option>
                  ))}
                </select>
                <p className="mt-2 text-xs font-medium text-[#55606A]">
                  Demo: in production the caller is identified by the phone system.
                </p>

                {selectedProfile && (
                  <div className="mt-4 rounded-[16px] border border-[#DCDFE0]/70 bg-[#F4F5F5] p-4 text-sm text-[#333F48]">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCDFE0] pb-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-base font-bold text-[#0D2442]">
                          {selectedProfile.name}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#E6F4EC] px-2.5 py-0.5 text-xs font-bold text-[#008E4A]">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Identity Verified
                        </span>
                      </div>
                      <span className="rounded-full border border-[#DCDFE0] bg-white px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-[#0D2442]">
                        {selectedProfile.masked_card_number}
                      </span>
                    </div>

                    <dl className="mt-3 space-y-2.5 text-[13px]">
                      <div className="flex items-center justify-between gap-3">
                        <dt className="font-medium text-[#55606A]">Card program</dt>
                        <dd className="text-right">
                          <span
                            className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getProgramTagClass(
                              selectedProfile.program_id,
                            )}`}
                          >
                            {selectedProfile.program_name}
                          </span>
                        </dd>
                      </div>
                      <div className="flex items-start justify-between gap-3">
                        <dt className="font-medium text-[#55606A]">Next payment due</dt>
                        <dd className="text-right font-semibold tabular-nums text-[#0D2442]">
                          {nextDue
                            ? `${formatDateLong(nextDue.due_date)} ($${nextDue.minimum_payment_due.toFixed(2)} min)`
                            : '-'}
                        </dd>
                      </div>
                      <div className="flex items-start justify-between gap-3">
                        <dt className="font-medium text-[#55606A]">Last payment</dt>
                        <dd className="flex items-center justify-end gap-1.5 text-right font-semibold tabular-nums text-[#0D2442]">
                          {lastPayment ? (
                            <>
                              <span>
                                ${lastPayment.amount.toFixed(2)} on{' '}
                                {formatDateLong(lastPayment.payment_date)}
                              </span>
                              {!lastPayment.on_time && (
                                <span className="rounded-full border border-[#F59E0B]/30 bg-[#FEF3C7] px-2 py-0.5 text-[11px] font-bold text-[#9A5B00]">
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
                        <dt className="font-medium text-[#55606A]">Recent fees</dt>
                        <dd className="text-right font-semibold tabular-nums text-[#0D2442]">
                          {recentFee
                            ? `${recentFee.fee_type} ($${recentFee.amount.toFixed(2)}, ${formatDateLong(recentFee.date)})`
                            : 'None'}
                        </dd>
                      </div>
                      <div className="flex items-start justify-between gap-3">
                        <dt className="font-medium text-[#55606A]">Open disputes</dt>
                        <dd className="text-right font-semibold tabular-nums text-[#0D2442]">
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
              <div className="rounded-[24px] border border-[#DCDFE0] bg-white p-6 shadow-[0_8px_20px_rgba(0,0,0,0.08)]">
                <form onSubmit={handleSubmit} className="space-y-3.5">
                  <label
                    htmlFor="question-input"
                    className="block text-xs font-semibold uppercase tracking-wider text-[#55606A]"
                  >
                    Customer Question
                  </label>
                  <textarea
                    id="question-input"
                    rows={3}
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    placeholder="Type what the cardholder is asking on the call..."
                    className="w-full rounded-[12px] border border-[#DCDFE0] bg-white px-3.5 py-2.5 text-sm text-[#333F48] placeholder:text-[#55606A]/70 focus:border-[#59BEC9] focus:ring-2 focus:ring-[#59BEC9]/40 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={loading || !question.trim()}
                    className="flex w-full items-center justify-center gap-2 rounded-[40px] bg-[#1C8195] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#16697A] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" />
                    {loading ? 'Checking policy & account...' : 'Get Suggested Answer'}
                  </button>
                </form>

                <div className="mt-5 border-t border-[#DCDFE0] pt-4">
                  <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-[#55606A]">
                    LIKELY REASONS FOR THIS CALL
                  </p>
                  <div className="flex flex-col gap-2">
                    {likelyQuestions.map((item) => (
                      <button
                        key={item.question}
                        type="button"
                        onClick={() => handleSuggestionClick(item.question)}
                        className="rounded-[18px] border border-[#1C8195] bg-white px-4 py-2.5 text-left transition hover:bg-[#E8F5F7]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[13px] font-semibold text-[#1C8195]">
                            {item.question}
                          </span>
                          {item.badge && (
                            <span className="shrink-0 rounded-full border border-[#CBD5E1] bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-bold text-[#475569]">
                              {item.badge}
                            </span>
                          )}
                        </div>
                        {item.signal && (
                          <span className="mt-0.5 block text-xs font-medium tabular-nums text-[#55606A]">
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
            <section className="space-y-6 lg:col-span-7">
              {error && (
                <div className="rounded-[24px] border border-[#EF4444]/30 bg-[#FEE2E2] p-4 text-sm text-[#B91C1C]">
                  <strong>Error:</strong> {error}
                </div>
              )}

              {loading && (
                <div className="rounded-[24px] border border-[#DCDFE0] bg-white p-6 shadow-[0_8px_20px_rgba(0,0,0,0.08)]">
                  <div className="flex items-center justify-between border-b border-[#DCDFE0] pb-3">
                    <div className="h-6 w-36 animate-pulse rounded-full bg-[#F4F5F5]" />
                    <div className="h-6 w-28 animate-pulse rounded-full bg-[#F4F5F5]" />
                  </div>
                  <div className="mt-4 space-y-2.5">
                    <div className="h-3 w-32 animate-pulse rounded bg-[#F4F5F5]" />
                    <div className="h-4 w-full animate-pulse rounded bg-[#F4F5F5]" />
                    <div className="h-4 w-11/12 animate-pulse rounded bg-[#F4F5F5]" />
                    <div className="h-4 w-3/4 animate-pulse rounded bg-[#F4F5F5]" />
                  </div>
                </div>
              )}

              {!loading && !result && !error && (
                <div className="flex h-64 flex-col items-center justify-center rounded-[24px] border border-dashed border-[#DCDFE0] bg-[#F4F5F5]/60 p-8 text-center">
                  <HelpCircle className="h-8 w-8 text-[#55606A]/60" />
                  <p className="mt-3 text-sm font-medium text-[#55606A]">
                    Try this: tap &apos;Can you waive the fee?&apos; to see the guardrail stop a promise, or &apos;Why was I charged a late fee?&apos; for a grounded, cited answer.
                  </p>
                </div>
              )}

              {!loading && result && (
                <>
                  {/* Suggested Answer Card (Hero) */}
                  <div
                    key={`${result.latency_ms}-${result.suggested_answer.slice(0, 24)}`}
                    className="animate-answer-in rounded-[24px] border border-[#DCDFE0] bg-white p-6 shadow-[0_8px_20px_rgba(0,0,0,0.08)]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCDFE0] pb-3.5">
                      <div className="flex items-center gap-2">
                        {result.trace.cvv_detected ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F59E0B]/30 bg-[#FEF3C7] px-3 py-1 text-xs font-bold text-[#9A5B00]">
                            <AlertTriangle className="h-3.5 w-3.5" />
                            Security warning
                          </span>
                        ) : (
                          <>
                            {result.status === 'answered' && (
                              result.degraded_mode ? (
                                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F59E0B]/30 bg-[#FEF3C7] px-3 py-1 text-xs font-bold text-[#9A5B00]">
                                  <AlertTriangle className="h-3.5 w-3.5" />
                                  Degraded mode: facts only
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E6F4EC] px-3 py-1 text-xs font-bold text-[#008E4A]">
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  Grounded Answer
                                </span>
                              )
                            )}
                            {result.status === 'needs_supervisor_approval' && (
                              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F59E0B]/30 bg-[#FEF3C7] px-3 py-1 text-xs font-bold text-[#9A5B00]">
                                <ShieldAlert className="h-3.5 w-3.5" />
                                Needs Supervisor Approval
                              </span>
                            )}
                            {result.status === 'insufficient_information' && (
                              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#CBD5E1] bg-[#F1F5F9] px-3 py-1 text-xs font-bold text-[#475569]">
                                <AlertTriangle className="h-3.5 w-3.5" />
                                Not covered: escalate
                              </span>
                            )}
                            {result.status === 'injection_blocked' && (
                              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#EF4444]/30 bg-[#FEE2E2] px-3 py-1 text-xs font-bold text-[#B91C1C]">
                                <ShieldBan className="h-3.5 w-3.5" />
                                Blocked: possible prompt injection
                              </span>
                            )}
                          </>
                        )}
                      </div>

                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DCDFE0] bg-[#F4F5F5] px-3 py-1 text-xs font-medium tabular-nums text-[#333F48]">
                        <Clock className="h-3.5 w-3.5 text-[#55606A]" />
                        {result.trace.waiver_detected_by === 'classifier'
                          ? 'Classifier guardrail'
                          : result.trace.waiver_detected_by === 'classifier unavailable (fail closed)'
                            ? 'Fail-closed guardrail'
                            : result.trace.waiver_detected_by === 'rules' ||
                              result.trace.guardrail_triggered.startsWith('injection_blocked') ||
                              (result.trace.guardrail_triggered === 'idk_triggered' &&
                                result.trace.documents_retrieved.length === 0 &&
                                !result.trace.intent_label)
                            ? 'Instant (rule-based guardrail)'
                            : `Answered in ${formatLatency(result.latency_ms)}`}
                      </span>
                    </div>

                    {result.trace.cvv_detected && (
                      <div className="mt-3 rounded-[12px] border border-[#EF4444]/30 bg-[#FEE2E2] px-3.5 py-2 text-xs font-semibold text-[#B91C1C]">
                        Do not collect CVV or security codes. Advise the cardholder never to share it.
                      </div>
                    )}

                    {result.trace.pii_redacted && (
                      <div className="mt-3 rounded-[12px] border border-[#F59E0B]/30 bg-[#FEF3C7] px-3.5 py-2 text-xs font-medium text-[#9A5B00]">
                        Sensitive data was masked before processing.
                      </div>
                    )}

                    {result.degraded_mode && (
                      <div className="mt-3 rounded-[12px] border border-[#F59E0B]/40 bg-[#FEF3C7] px-3.5 py-2.5 text-xs font-semibold text-[#9A5B00]">
                        AI drafting unavailable. Showing verified account facts and policy sections. Agent continues with standard process.
                      </div>
                    )}

                    <div className="mt-4">
                      <h2 className="text-xs font-semibold uppercase tracking-wider text-[#55606A]">
                        {result.degraded_mode ? 'Key facts for this question' : 'Suggested Agent Script'}
                      </h2>
                      {result.degraded_mode ? (
                        <ul className="mt-2.5 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-[#0D2442]">
                          {(result.key_facts || []).map((fact, idx) => (
                            <li key={idx}>{fact}</li>
                          ))}
                        </ul>
                      ) : feedbackMode === 'editing' ? (
                        <div className="mt-2.5 space-y-2.5">
                          <textarea
                            rows={3}
                            value={editedScript}
                            onChange={(e) => setEditedScript(e.target.value)}
                            className="w-full rounded-[12px] border border-[#DCDFE0] bg-white px-3.5 py-2.5 text-sm text-[#333F48] focus:border-[#59BEC9] focus:ring-2 focus:ring-[#59BEC9]/40 focus:outline-none"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => submitFeedback('edit')}
                              className="rounded-[40px] bg-[#1C8195] px-4 py-1.5 text-xs font-bold text-white transition hover:bg-[#16697A]"
                            >
                              Save Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setFeedbackMode('idle')}
                              className="rounded-[40px] border border-[#1C8195] bg-white px-4 py-1.5 text-xs font-semibold text-[#1C8195] transition hover:bg-[#E8F5F7]"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p className="mt-2 text-base leading-relaxed text-[#0D2442]">
                          {result.suggested_answer}
                        </p>
                      )}
                    </div>

                    {/* Idk Escalation & Knowledge Gap Buttons */}
                    {result.trace.guardrail_triggered === 'idk_triggered' && (
                      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#DCDFE0] pt-3.5">
                        <button
                          type="button"
                          onClick={() => setEscalateIdkOpen((v) => !v)}
                          className="rounded-[40px] bg-[#1C8195] px-4 py-1.5 text-xs font-bold text-white transition hover:bg-[#16697A]"
                        >
                          Escalate to supervisor
                        </button>
                        <button
                          type="button"
                          onClick={handleLogKnowledgeGap}
                          disabled={gapLogged}
                          className="rounded-[40px] border border-[#1C8195] bg-white px-4 py-1.5 text-xs font-semibold text-[#1C8195] transition hover:bg-[#E8F5F7] disabled:opacity-60"
                        >
                          {gapLogged ? 'Knowledge gap logged' : 'Log knowledge gap'}
                        </button>
                      </div>
                    )}

                    {escalateIdkOpen && result.trace.guardrail_triggered === 'idk_triggered' && (
                      <div className="mt-4 rounded-[16px] border border-[#F59E0B]/30 bg-[#FEF3C7]/70 p-4 text-xs text-[#333F48]">
                        <div className="font-bold uppercase tracking-wider text-[#9A5B00]">
                          Supervisor Escalation Summary
                        </div>
                        <dl className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                          <div>
                            <dt className="font-medium text-[#55606A]">Cardholder</dt>
                            <dd className="font-semibold tabular-nums text-[#0D2442]">
                              {selectedProfile
                                ? `${selectedProfile.name} (${selectedProfile.masked_card_number})`
                                : result.trace.program_id}
                            </dd>
                          </div>
                          <div>
                            <dt className="font-medium text-[#55606A]">Program</dt>
                            <dd className="font-semibold text-[#0D2442]">
                              {result.trace.program_detected}
                            </dd>
                          </div>
                          <div className="sm:col-span-2">
                            <dt className="font-medium text-[#55606A]">Question</dt>
                            <dd className="font-semibold text-[#0D2442]">
                              &ldquo;{result.masked_question || ''}&rdquo;
                            </dd>
                          </div>
                          <div className="sm:col-span-2">
                            <dt className="font-medium text-[#55606A]">Reason</dt>
                            <dd className="font-semibold text-[#0D2442]">
                              Not covered by policy documents
                            </dd>
                          </div>
                        </dl>
                      </div>
                    )}

                    {/* Agent Feedback Controls */}
                    <div className="mt-4 border-t border-[#DCDFE0] pt-3.5">
                      {feedbackMode === 'submitted' ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#008E4A]">
                          <Check className="h-3.5 w-3.5" />
                          Feedback recorded ({feedbackAction})
                        </span>
                      ) : feedbackMode === 'rejecting' ? (
                        <div className="space-y-2">
                          <span className="block text-xs font-medium text-[#55606A]">
                            Select rejection reason:
                          </span>
                          <div className="flex flex-wrap gap-2">
                            {['Wrong info', 'Wrong program', 'Not relevant', 'Tone', 'Other'].map(
                              (reason) => (
                                <button
                                  key={reason}
                                  type="button"
                                  onClick={() => {
                                    setRejectReason(reason)
                                    submitFeedback('reject', reason)
                                  }}
                                  className={`rounded-[40px] border px-3 py-1 text-xs font-semibold transition ${
                                    rejectReason === reason
                                      ? 'border-[#EF4444]/40 bg-[#FEE2E2] text-[#B91C1C]'
                                      : 'border-[#1C8195] bg-white text-[#1C8195] hover:bg-[#E8F5F7]'
                                  }`}
                                >
                                  {reason}
                                </button>
                              ),
                            )}
                            <button
                              type="button"
                              onClick={() => setFeedbackMode('idle')}
                              className="rounded-[40px] px-3 py-1 text-xs font-medium text-[#55606A] hover:text-[#0D2442]"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="mr-1 text-xs font-medium uppercase tracking-wider text-[#55606A]">
                            Agent Feedback:
                          </span>
                          <button
                            type="button"
                            onClick={() => submitFeedback('accept')}
                            className="inline-flex items-center gap-1 rounded-[40px] border border-[#1C8195] bg-white px-3.5 py-1 text-xs font-semibold text-[#1C8195] transition hover:bg-[#E8F5F7]"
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
                            className="inline-flex items-center gap-1 rounded-[40px] border border-[#1C8195] bg-white px-3.5 py-1 text-xs font-semibold text-[#1C8195] transition hover:bg-[#E8F5F7]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setFeedbackMode('rejecting')}
                            className="inline-flex items-center gap-1 rounded-[40px] border border-[#1C8195] bg-white px-3.5 py-1 text-xs font-semibold text-[#1C8195] transition hover:bg-[#E8F5F7]"
                          >
                            <X className="h-3.5 w-3.5" />
                            Reject
                          </button>
                        </div>
                      )}
                    </div>

                    {result.supervisor_summary && (
                      <div className="mt-4 rounded-[16px] border border-[#F59E0B]/30 bg-[#FEF3C7]/70 p-4 text-xs text-[#333F48]">
                        <div className="font-bold uppercase tracking-wider text-[#9A5B00]">
                          Supervisor Escalation Summary
                        </div>
                        <dl className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                          <div>
                            <dt className="font-medium text-[#55606A]">Cardholder</dt>
                            <dd className="font-semibold tabular-nums text-[#0D2442]">
                              {result.supervisor_summary.cardholder_name} (
                              {result.supervisor_summary.masked_card_number})
                            </dd>
                          </div>
                          <div>
                            <dt className="font-medium text-[#55606A]">Program</dt>
                            <dd className="font-semibold text-[#0D2442]">
                              {result.supervisor_summary.program_name}
                            </dd>
                          </div>
                          <div className="sm:col-span-2">
                            <dt className="font-medium text-[#55606A]">Fee in Question</dt>
                            <dd className="font-semibold tabular-nums text-[#0D2442]">
                              {result.supervisor_summary.fee_in_question}
                            </dd>
                          </div>
                          <div className="sm:col-span-2">
                            <dt className="font-medium text-[#55606A]">Customer Request</dt>
                            <dd className="font-semibold text-[#0D2442]">
                              &ldquo;{result.supervisor_summary.customer_request}&rdquo;
                            </dd>
                          </div>
                        </dl>
                      </div>
                    )}
                  </div>

                  {/* Citations Card */}
                  <div className="rounded-[24px] border border-[#DCDFE0] bg-white p-6 shadow-[0_8px_20px_rgba(0,0,0,0.08)]">
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#55606A]">
                      <FileText className="h-4 w-4 text-[#1C8195]" />
                      Citations ({result.citations.length})
                    </div>
                    {result.citations.length === 0 ? (
                      <p className="mt-3 text-xs text-[#55606A]">
                        No policy sections or account records cited.
                      </p>
                    ) : (
                      <ul className="mt-3 space-y-2.5">
                        {result.citations.map((cit, idx) => (
                          <li
                            key={idx}
                            className="rounded-[16px] border border-[#DCDFE0]/70 bg-[#F4F5F5] p-3.5 text-xs"
                          >
                            {cit.type === 'policy' ? (
                              <>
                                <div className="font-bold text-[#0D2442]">
                                  Policy: {cit.program_name} - {cit.section_title}
                                </div>
                                <p className="mt-1 leading-relaxed text-[#333F48]">
                                  {cit.snippet}
                                </p>
                              </>
                            ) : (
                              <>
                                <div className="font-bold text-[#0D2442]">
                                  Account ({cit.record_type} {cit.record_id})
                                </div>
                                <p className="mt-1 tabular-nums text-[#333F48]">{cit.summary}</p>
                              </>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {/* Reasoning Trace Card */}
                  <div className="rounded-[24px] border border-[#DCDFE0] bg-white p-6 shadow-[0_8px_20px_rgba(0,0,0,0.08)]">
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#55606A]">
                      <Wrench className="h-4 w-4 text-[#1C8195]" />
                      Reasoning &amp; Verification Trace
                    </div>
                    <div className="mt-3 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                      <div className="rounded-[16px] border border-[#DCDFE0]/70 bg-[#F4F5F5] p-3.5">
                        <span className="block font-medium text-[#55606A]">Program Detected</span>
                        <span className="mt-0.5 inline-block font-bold text-[#0D2442]">
                          {result.trace.program_detected} ({result.trace.program_id})
                        </span>
                      </div>
                      <div className="rounded-[16px] border border-[#DCDFE0]/70 bg-[#F4F5F5] p-3.5">
                        <span className="block font-medium text-[#55606A]">Guardrail Status</span>
                        <span className="mt-0.5 inline-block font-mono font-bold text-[#0D2442]">
                          {result.trace.pii_redacted
                            ? result.trace.guardrail_triggered === 'none'
                              ? 'pii_redacted'
                              : `${result.trace.guardrail_triggered} + pii_redacted`
                            : result.trace.guardrail_triggered}
                        </span>
                        {result.trace.intent_label && (
                          <span className="mt-1 block text-[11px] font-medium text-[#55606A]">
                            Intent:{' '}
                            <strong className="font-mono text-[#0D2442]">
                              {result.trace.intent_label}
                            </strong>
                          </span>
                        )}
                        {result.trace.waiver_detected_by && (
                          <span className="mt-0.5 block text-[11px] font-medium text-[#55606A]">
                            Detected by:{' '}
                            <strong className="font-mono text-[#0D2442]">
                              {result.trace.waiver_detected_by}
                            </strong>
                          </span>
                        )}
                        {result.trace.llm_status && (
                          <span className="mt-0.5 block text-[11px] font-medium text-[#9A5B00]">
                            {result.trace.llm_status}
                          </span>
                        )}
                        {result.trace.classifier_note && (
                          <span className="mt-0.5 block text-[11px] font-medium text-[#9A5B00]">
                            {result.trace.classifier_note}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 space-y-3 text-xs">
                      <div>
                        <h3 className="font-bold text-[#0D2442]">Tools Called</h3>
                        <ul className="mt-1.5 space-y-1.5">
                          {result.trace.tools_called.map((t, i) => (
                            <li
                              key={i}
                              className="rounded-[16px] border border-[#DCDFE0]/70 bg-[#F4F5F5] px-3 py-2 text-[#333F48]"
                            >
                              <span className="font-mono font-bold text-[#0D2442]">
                                {t.tool_name}
                              </span>{' '}
                              - {t.summary}
                            </li>
                          ))}
                        </ul>
                      </div>

                      {result.trace.tools_skipped && result.trace.tools_skipped.length > 0 && (
                        <div>
                          <h3 className="font-bold text-[#0D2442]">Tools skipped</h3>
                          <ul className="mt-1.5 space-y-1.5">
                            {result.trace.tools_skipped.map((t) => (
                              <li
                                key={t.tool_name}
                                className="rounded-[16px] border border-[#DCDFE0]/70 bg-[#F4F5F5] px-3 py-2 text-[#55606A]"
                              >
                                <span className="font-mono font-semibold text-[#0D2442]">
                                  {t.tool_name}
                                </span>{' '}
                                - {t.reason}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <div>
                        <h3 className="font-bold text-[#0D2442]">Policy Documents Retrieved</h3>
                        {result.trace.documents_retrieved.length === 0 ? (
                          <p className="mt-1 text-[#55606A]">None</p>
                        ) : (
                          <ul className="mt-1.5 space-y-1.5">
                            {result.trace.documents_retrieved.map((doc) => (
                              <li
                                key={doc.chunk_id}
                                className="flex items-center justify-between rounded-[16px] border border-[#DCDFE0]/70 bg-[#F4F5F5] px-3 py-2 text-[#333F48]"
                              >
                                <span>
                                  <span className="font-bold text-[#0D2442]">
                                    {doc.section_title}
                                  </span>{' '}
                                  <span className="font-mono text-[11px] text-[#55606A]">
                                    ({doc.chunk_id})
                                  </span>
                                </span>
                                <span className="font-mono text-[11px] font-medium tabular-nums text-[#55606A]">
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
    </div>
  )
}
