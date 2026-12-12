import { useState } from 'react'
import { Calculator, ShieldCheck, TrendingUp } from 'lucide-react'

const PROBLEM_CARDS = [
  'Agents search several program-specific policies and systems while the customer waits, so calls run long.',
  'Inconsistent or wrong fee answers lead to repeat calls and complaints.',
  'Unauthorised promises, like fee waivers, create compliance exposure.',
]

const VALUE_CARDS = [
  {
    title: 'Risk',
    body: 'No wrong fee quotes, no unauthorised waiver promises, full audit trail of every suggestion and citation.',
  },
  {
    title: 'Customer experience',
    body: 'Faster, consistent answers; more issues solved on the first call.',
  },
  {
    title: 'Foundation',
    body: 'The knowledge base, guardrails and eval suite are reusable for the next AI use cases (collections, fraud operations, customer self-service).',
  },
]

const PROVE_STEPS = [
  'Baseline: measure handle time, first-call resolution and complaint rate today.',
  'Pilot: ~20 agents on one card program for 4-6 weeks vs a control group.',
  'Success criteria: handle time down, first-call resolution up, zero guardrail violations, agent acceptance rate tracked.',
  'Scale in waves only if the criteria are met.',
]

const KPI_ROWS = [
  { metric: 'Average handle time', why: 'Cost to serve', target: '-10%' },
  {
    metric: 'First-call resolution',
    why: 'Repeat calls, customer experience',
    target: '+2 pts',
  },
  { metric: 'Agent acceptance rate', why: 'Trust and adoption', target: '>70%' },
  { metric: 'Guardrail violations', why: 'Compliance risk', target: '0' },
  { metric: 'Supervisor escalations', why: 'Agent confidence, risk', target: 'Tracked' },
]

function formatNum(value: number): string {
  return Math.round(value).toLocaleString('en-US')
}

export default function BusinessImpactPanel() {
  const [annualCalls, setAnnualCalls] = useState<number>(5_000_000)
  const [handleTimeMin, setHandleTimeMin] = useState<number>(6)
  const [secondsSaved, setSecondsSaved] = useState<number>(30)
  const [costPerHour, setCostPerHour] = useState<number>(30)
  const [fcrImprovementPts, setFcrImprovementPts] = useState<number>(2)

  const safeCalls = Math.max(0, annualCalls || 0)
  const safeHandleTime = Math.max(0, handleTimeMin || 0)
  const safeSecondsSaved = Math.max(0, secondsSaved || 0)
  const safeCostPerHour = Math.max(0, costPerHour || 0)
  const safeFcrPts = Math.max(0, fcrImprovementPts || 0)

  const agentHoursSaved = (safeCalls * safeSecondsSaved) / 3600
  const repeatCallsAvoided = (safeCalls * safeFcrPts) / 100
  const repeatCallHoursSaved = (repeatCallsAvoided * safeHandleTime) / 60
  const totalHoursSaved = agentHoursSaved + repeatCallHoursSaved
  const estimatedAnnualSavings = totalHoursSaved * safeCostPerHour

  return (
    <div className="space-y-6">
      {/* Section A: Headline */}
      <section className="rounded-[24px] border border-[#DCDFE0] bg-white p-6 shadow-[0_8px_20px_rgba(0,0,0,0.08)]">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E8F5F7] text-[#1C8195]">
            <TrendingUp className="h-5 w-5" />
          </div>
          <h2 className="text-[22px] font-bold leading-snug text-[#0D2442]">
            Lower cost to serve, fewer repeat calls, and less compliance risk, proven with a pilot before scaling.
          </h2>
        </div>
      </section>

      {/* Section B: The problem today */}
      <section className="rounded-[24px] border border-[#DCDFE0] bg-white p-6 shadow-[0_8px_20px_rgba(0,0,0,0.08)]">
        <h3 className="text-[20px] font-bold leading-tight text-[#0D2442]">
          The problem today
        </h3>
        <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-3">
          {PROBLEM_CARDS.map((text, idx) => (
            <div
              key={idx}
              className="rounded-[16px] border border-[#DCDFE0]/70 bg-[#F4F5F5] p-4 text-[13px] font-medium leading-relaxed text-[#333F48]"
            >
              {text}
            </div>
          ))}
        </div>
      </section>

      {/* Section C: ROI calculator */}
      <section className="rounded-[24px] border border-[#DCDFE0] bg-white p-6 shadow-[0_8px_20px_rgba(0,0,0,0.08)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[20px] font-bold leading-tight text-[#0D2442]">
            <Calculator className="h-5 w-5 text-[#1C8195]" />
            ROI Calculator
          </div>
        </div>
        <p className="mt-1.5 text-xs font-medium text-[#55606A]">
          Illustrative assumptions. Replace with real figures to size the opportunity.
        </p>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label
              htmlFor="roi-calls"
              className="block text-xs font-semibold text-[#55606A]"
            >
              Annual servicing calls
            </label>
            <input
              id="roi-calls"
              type="number"
              min={0}
              step={100000}
              value={annualCalls}
              onChange={(e) => setAnnualCalls(Number(e.target.value))}
              className="mt-1.5 w-full rounded-[12px] border border-[#DCDFE0] bg-white px-3 py-2 text-sm font-semibold tabular-nums text-[#0D2442] focus:border-[#59BEC9] focus:ring-2 focus:ring-[#59BEC9]/40 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="roi-aht"
              className="block text-xs font-semibold text-[#55606A]"
            >
              Average handle time (min)
            </label>
            <input
              id="roi-aht"
              type="number"
              min={0}
              step={0.5}
              value={handleTimeMin}
              onChange={(e) => setHandleTimeMin(Number(e.target.value))}
              className="mt-1.5 w-full rounded-[12px] border border-[#DCDFE0] bg-white px-3 py-2 text-sm font-semibold tabular-nums text-[#0D2442] focus:border-[#59BEC9] focus:ring-2 focus:ring-[#59BEC9]/40 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="roi-sec"
              className="block text-xs font-semibold text-[#55606A]"
            >
              Seconds saved per call
            </label>
            <input
              id="roi-sec"
              type="number"
              min={0}
              step={5}
              value={secondsSaved}
              onChange={(e) => setSecondsSaved(Number(e.target.value))}
              className="mt-1.5 w-full rounded-[12px] border border-[#DCDFE0] bg-white px-3 py-2 text-sm font-semibold tabular-nums text-[#0D2442] focus:border-[#59BEC9] focus:ring-2 focus:ring-[#59BEC9]/40 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="roi-cost"
              className="block text-xs font-semibold text-[#55606A]"
            >
              Agent cost / hour (USD)
            </label>
            <input
              id="roi-cost"
              type="number"
              min={0}
              step={1}
              value={costPerHour}
              onChange={(e) => setCostPerHour(Number(e.target.value))}
              className="mt-1.5 w-full rounded-[12px] border border-[#DCDFE0] bg-white px-3 py-2 text-sm font-semibold tabular-nums text-[#0D2442] focus:border-[#59BEC9] focus:ring-2 focus:ring-[#59BEC9]/40 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="roi-fcr"
              className="block text-xs font-semibold text-[#55606A]"
            >
              FCR improvement (pts)
            </label>
            <input
              id="roi-fcr"
              type="number"
              min={0}
              step={0.5}
              value={fcrImprovementPts}
              onChange={(e) => setFcrImprovementPts(Number(e.target.value))}
              className="mt-1.5 w-full rounded-[12px] border border-[#DCDFE0] bg-white px-3 py-2 text-sm font-semibold tabular-nums text-[#0D2442] focus:border-[#59BEC9] focus:ring-2 focus:ring-[#59BEC9]/40 focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-[16px] border border-[#DCDFE0]/70 bg-[#F4F5F5] p-4">
            <span className="block text-xs font-semibold text-[#55606A]">
              Agent hours saved / year
            </span>
            <div className="mt-1.5 text-[24px] font-bold leading-tight tabular-nums text-[#0D2442]">
              {formatNum(agentHoursSaved)}
            </div>
            <span className="mt-1 block text-[11px] text-[#55606A]">
              calls × seconds saved / 3,600
            </span>
          </div>

          <div className="rounded-[16px] border border-[#DCDFE0]/70 bg-[#F4F5F5] p-4">
            <span className="block text-xs font-semibold text-[#55606A]">
              Repeat calls avoided / year
            </span>
            <div className="mt-1.5 text-[24px] font-bold leading-tight tabular-nums text-[#0D2442]">
              {formatNum(repeatCallsAvoided)}
            </div>
            <span className="mt-1 block text-[11px] text-[#55606A]">
              calls × FCR improvement / 100
            </span>
          </div>

          <div className="rounded-[16px] border border-[#DCDFE0]/70 bg-[#F4F5F5] p-4">
            <span className="block text-xs font-semibold text-[#55606A]">
              Hours from avoided repeats
            </span>
            <div className="mt-1.5 text-[24px] font-bold leading-tight tabular-nums text-[#0D2442]">
              {formatNum(repeatCallHoursSaved)}
            </div>
            <span className="mt-1 block text-[11px] text-[#55606A]">
              repeat calls avoided × AHT / 60
            </span>
          </div>

          <div className="rounded-[16px] border border-[#DCDFE0]/70 bg-[#F4F5F5] p-4">
            <span className="block text-xs font-semibold text-[#55606A]">
              Total agent hours saved
            </span>
            <div className="mt-1.5 text-[24px] font-bold leading-tight tabular-nums text-[#0D2442]">
              {formatNum(totalHoursSaved)}
            </div>
            <span className="mt-1 block text-[11px] text-[#55606A]">
              handle-time + repeat-call hours
            </span>
          </div>

          <div className="rounded-[16px] border border-[#59BEC9] bg-[#E8F5F7] p-4">
            <span className="block text-xs font-semibold text-[#1C8195]">
              Estimated annual savings
            </span>
            <div className="mt-1.5 text-[24px] font-bold leading-tight tabular-nums text-[#0D2442]">
              ${formatNum(estimatedAnnualSavings)}
            </div>
            <span className="mt-1 block text-[11px] text-[#55606A]">
              total hours × cost per hour
            </span>
          </div>
        </div>
      </section>

      {/* Section D: Value beyond cost */}
      <section className="rounded-[24px] border border-[#DCDFE0] bg-white p-6 shadow-[0_8px_20px_rgba(0,0,0,0.08)]">
        <h3 className="text-[20px] font-bold leading-tight text-[#0D2442]">
          Value beyond cost
        </h3>
        <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-3">
          {VALUE_CARDS.map((card) => (
            <div
              key={card.title}
              className="rounded-[16px] border border-[#DCDFE0]/70 bg-[#F4F5F5] p-4"
            >
              <div className="text-[15px] font-bold text-[#0D2442]">{card.title}</div>
              <p className="mt-1.5 text-[13px] leading-relaxed text-[#333F48]">
                {card.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Section E: How we'd prove it */}
      <section className="rounded-[24px] border border-[#DCDFE0] bg-white p-6 shadow-[0_8px_20px_rgba(0,0,0,0.08)]">
        <h3 className="text-[20px] font-bold leading-tight text-[#0D2442]">
          How we&apos;d prove it
        </h3>
        <ol className="mt-4 space-y-2.5">
          {PROVE_STEPS.map((step, idx) => (
            <li
              key={idx}
              className="flex items-start gap-3 rounded-[16px] border border-[#DCDFE0]/70 bg-[#F4F5F5] px-4 py-3"
            >
              <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#1C8195] font-mono text-[11px] font-bold tabular-nums text-white">
                {idx + 1}
              </span>
              <span className="pt-0.5 text-[13px] font-medium leading-snug text-[#0D2442]">
                {step}
              </span>
            </li>
          ))}
        </ol>
      </section>

      {/* Section F: KPI table */}
      <section className="overflow-hidden rounded-[24px] border border-[#DCDFE0] bg-white shadow-[0_8px_20px_rgba(0,0,0,0.08)]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCDFE0] px-6 py-4">
          <div className="flex items-center gap-2 text-[20px] font-bold leading-tight text-[#0D2442]">
            <ShieldCheck className="h-5 w-5 text-[#1C8195]" />
            KPIs
          </div>
          <span className="text-xs font-medium text-[#55606A]">
            Illustrative pilot targets
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="border-b border-[#DCDFE0] bg-[#F4F5F5] text-[11px] font-semibold uppercase tracking-wider text-[#55606A]">
              <tr>
                <th className="px-6 py-3.5">Metric</th>
                <th className="px-6 py-3.5">Why it matters</th>
                <th className="px-6 py-3.5">Pilot target (illustrative)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCDFE0]">
              {KPI_ROWS.map((row) => (
                <tr key={row.metric} className="hover:bg-[#F4F5F5]/60">
                  <td className="px-6 py-3.5 text-[13px] font-bold text-[#0D2442]">
                    {row.metric}
                  </td>
                  <td className="px-6 py-3.5 text-[13px] text-[#333F48]">{row.why}</td>
                  <td className="px-6 py-3.5">
                    <span className="inline-block rounded-full border border-[#59BEC9] bg-[#E8F5F7] px-3 py-0.5 font-mono text-xs font-bold tabular-nums text-[#0D2442]">
                      {row.target}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
