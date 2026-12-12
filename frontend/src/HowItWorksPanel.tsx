import { Fragment } from 'react'
import { ArrowRight, BookOpen } from 'lucide-react'

interface WorkflowStep {
  step: number;
  text: string;
  tone?: 'default' | 'amber' | 'emerald';
}

const WORKFLOW_STEPS: WorkflowStep[] = [
  { step: 1, text: 'Call connects -> caller identified and identity verified' },
  { step: 2, text: 'Likely reasons suggested from account signals (rules, no LLM)' },
  { step: 3, text: "Agent enters the customer's question" },
  {
    step: 4,
    text: 'Pre-check guardrails: prompt injection blocked, sensitive data masked, and waiver/refund/credit requests blocked, all by rules before any LLM call.',
    tone: 'amber',
  },
  {
    step: 5,
    text: "Retrieval filtered to the caller's card program + account tools (system of record)",
  },
  { step: 6, text: 'LLM drafts a short agent script (temperature 0)' },
  {
    step: 7,
    text: 'Post-checks: every number and date must exist in source data; malformed output rejected; otherwise "I don\'t know"',
    tone: 'amber',
  },
  {
    step: 8,
    text: 'Human agent reviews and decides what to say',
    tone: 'emerald',
  },
  { step: 9, text: 'Weekly QA sampling and the eval suite catch drift' },
]

interface ProductDecision {
  decision: string;
  why: string;
  tradeoff: string;
}

const PRODUCT_DECISIONS: ProductDecision[] = [
  {
    decision: 'Agent assist, not automation',
    why: 'Lending is regulated; a human stays accountable for what the customer hears',
    tradeoff: 'Slower than full automation; automate simple FAQs only after accuracy is proven',
  },
  {
    decision: 'RAG over fine-tuning',
    why: 'Fees and policies change often; RAG updates with the documents and gives citations for audit',
    tradeoff: 'Depends on document quality and retrieval',
  },
  {
    decision: 'Program-isolated retrieval',
    why: 'Each partner program has its own fees; mixing them is the most likely costly error',
    tradeoff: 'Needs program metadata kept correct on every document',
  },
  {
    decision: 'Numbers from the system of record, not the LLM',
    why: 'A wrong fee amount is a compliance issue',
    tradeoff: 'Some answers fall back to "I don\'t know"',
  },
  {
    decision: 'Rules before the LLM for waivers',
    why: 'Must never promise money; rules are 100% predictable',
    tradeoff: 'Rules need maintaining as phrasing varies',
  },
  {
    decision: '"I don\'t know" over guessing',
    why: 'Trust drops fast after one confident wrong answer',
    tradeoff: 'Some questions go to a supervisor',
  },
  {
    decision: 'Deterministic evals, no LLM judge',
    why: 'Repeatable, fast, explainable to compliance',
    tradeoff: 'Checks key facts, not tone',
  },
  {
    decision: 'Show citations and reasoning',
    why: 'Agents verify before speaking; builds trust and adoption',
    tradeoff: 'Busier screen',
  },
  {
    decision: 'Rules-based injection guard before the LLM',
    why: 'Predictable, auditable',
    tradeoff: 'Needs updating as attack patterns evolve',
  },
  {
    decision: 'Mask sensitive data before the LLM',
    why: 'PCI DSS and privacy',
    tradeoff: "Agents can't paste full numbers even by mistake",
  },
]

const SUCCESS_METRICS = [
  'Average handle time',
  'First-call resolution',
  'Agent adoption rate',
  'Answer accuracy (weekly QA)',
  'Guardrail violations (target: 0)',
  'Supervisor escalation rate',
]

const ROADMAP_ITEMS = [
  'Pilot with a small agent group; compare handle time vs control',
  'Live call transcription to pre-fill the question',
  'More intents: payments, rewards, card replacement',
  'Automate simple, low-risk questions (e.g. due dates) once accuracy is proven',
  'Multilingual support',
]

export default function HowItWorksPanel() {
  return (
    <div className="space-y-6">
      {/* Section 1: Workflow */}
      <section className="rounded-[24px] border border-[#DCDFE0] bg-white p-6 shadow-[0_8px_20px_rgba(0,0,0,0.08)]">
        <div className="flex items-center gap-2 text-[20px] font-bold leading-tight text-[#0D2442]">
          <BookOpen className="h-5 w-5 text-[#1C8195]" />
          Workflow
        </div>

        <div className="mt-5 flex flex-wrap items-stretch gap-2.5">
          {WORKFLOW_STEPS.map((item, idx) => {
            const toneStyles =
              item.tone === 'amber'
                ? 'border-[#F59E0B]/40 bg-[#FEF3C7] text-[#78350F]'
                : item.tone === 'emerald'
                  ? 'border-[#008E4A]/30 bg-[#E6F4EC] text-[#065F46]'
                  : 'border-[#DCDFE0] bg-[#F4F5F5] text-[#333F48]'

            const badgeStyles =
              item.tone === 'amber'
                ? 'bg-[#F59E0B]/20 text-[#9A5B00] border-[#F59E0B]/30'
                : item.tone === 'emerald'
                  ? 'bg-[#008E4A]/15 text-[#008E4A] border-[#008E4A]/25'
                  : 'bg-white text-[#0D2442] border-[#DCDFE0]'

            return (
              <Fragment key={item.step}>
                <div
                  className={`flex min-w-[180px] flex-1 basis-[190px] flex-col justify-between rounded-[16px] border p-4 ${toneStyles}`}
                >
                  <span
                    className={`inline-flex h-6 w-6 items-center justify-center rounded-full border font-mono text-xs font-bold tabular-nums ${badgeStyles}`}
                  >
                    {item.step}
                  </span>
                  <p className="mt-2.5 text-xs font-medium leading-relaxed">{item.text}</p>
                </div>
                {idx < WORKFLOW_STEPS.length - 1 && (
                  <div className="hidden items-center text-[#1C8195] sm:flex">
                    <ArrowRight className="h-4 w-4" />
                  </div>
                )}
              </Fragment>
            )
          })}
        </div>
      </section>

      {/* Section 2: Key Product Decisions */}
      <section className="rounded-[24px] border border-[#DCDFE0] bg-white p-6 shadow-[0_8px_20px_rgba(0,0,0,0.08)]">
        <h2 className="text-[20px] font-bold leading-tight text-[#0D2442]">
          Key Product Decisions
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {PRODUCT_DECISIONS.map((item) => (
            <div
              key={item.decision}
              className="rounded-[16px] border border-[#DCDFE0]/70 bg-[#F4F5F5] p-4 text-xs"
            >
              <div className="text-[15px] font-bold text-[#0D2442]">{item.decision}</div>
              <dl className="mt-2 space-y-1.5 leading-relaxed">
                <div>
                  <dt className="inline font-semibold text-[#55606A]">Why: </dt>
                  <dd className="inline text-[#333F48]">{item.why}</dd>
                </div>
                <div>
                  <dt className="inline font-semibold text-[#55606A]">Trade-off: </dt>
                  <dd className="inline text-[#333F48]">{item.tradeoff}</dd>
                </div>
              </dl>
            </div>
          ))}
        </div>
      </section>

      {/* Section 3: Success Metrics */}
      <section className="rounded-[24px] border border-[#DCDFE0] bg-white p-6 shadow-[0_8px_20px_rgba(0,0,0,0.08)]">
        <h2 className="text-[20px] font-bold leading-tight text-[#0D2442]">
          Success Metrics
        </h2>
        <div className="mt-3.5 flex flex-wrap gap-2">
          {SUCCESS_METRICS.map((metric) => (
            <span
              key={metric}
              className="rounded-full border border-[#59BEC9] bg-[#E8F5F7] px-3.5 py-1.5 text-xs font-semibold text-[#0D2442]"
            >
              {metric}
            </span>
          ))}
        </div>
      </section>

      {/* Section 4: Roadmap */}
      <section className="rounded-[24px] border border-[#DCDFE0] bg-white p-6 shadow-[0_8px_20px_rgba(0,0,0,0.08)]">
        <h2 className="text-[20px] font-bold leading-tight text-[#0D2442]">
          Roadmap
        </h2>
        <ol className="mt-3.5 space-y-2.5 text-xs text-[#333F48]">
          {ROADMAP_ITEMS.map((item, idx) => (
            <li
              key={idx}
              className="flex items-start gap-3 rounded-[16px] border border-[#DCDFE0]/70 bg-[#F4F5F5] px-4 py-3"
            >
              <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#1C8195] font-mono text-[11px] font-bold tabular-nums text-white">
                {idx + 1}
              </span>
              <span className="pt-0.5 text-[13px] font-medium leading-snug text-[#0D2442]">
                {item}
              </span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}
