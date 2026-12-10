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
    text: 'Pre-check guardrails: waiver/refund/credit requests blocked by rules before any LLM call',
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
  'Feedback buttons on each answer (helpful / wrong) feeding QA',
  'Live call transcription to pre-fill the question',
  'More intents: payments, rewards, card replacement',
  'Automate simple, low-risk questions (e.g. due dates) once accuracy is proven',
  'Multilingual support',
]

export default function HowItWorksPanel() {
  return (
    <div className="space-y-6">
      {/* Section 1: Workflow */}
      <section className="rounded-2xl border border-white/15 bg-white/[0.08] p-5 shadow-[0_8px_32px_rgba(0,0,0,0.35)] backdrop-blur-xl">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
          <BookOpen className="h-4 w-4" />
          Workflow
        </div>

        <div className="mt-4 flex flex-wrap items-stretch gap-2.5">
          {WORKFLOW_STEPS.map((item, idx) => {
            const toneStyles =
              item.tone === 'amber'
                ? 'border-amber-400/35 bg-amber-400/15 text-amber-100'
                : item.tone === 'emerald'
                  ? 'border-emerald-400/35 bg-emerald-400/15 text-emerald-100'
                  : 'border-white/10 bg-white/[0.05] text-slate-100'

            const badgeStyles =
              item.tone === 'amber'
                ? 'bg-amber-400/20 text-amber-300 border-amber-400/30'
                : item.tone === 'emerald'
                  ? 'bg-emerald-400/20 text-emerald-300 border-emerald-400/30'
                  : 'bg-white/10 text-slate-300 border-white/15'

            return (
              <Fragment key={item.step}>
                <div
                  className={`flex min-w-[180px] flex-1 basis-[190px] flex-col justify-between rounded-xl border p-3.5 ${toneStyles}`}
                >
                  <span
                    className={`inline-flex h-5 w-5 items-center justify-center rounded-md border font-mono text-[11px] font-semibold tabular-nums ${badgeStyles}`}
                  >
                    {item.step}
                  </span>
                  <p className="mt-2 text-xs leading-snug">{item.text}</p>
                </div>
                {idx < WORKFLOW_STEPS.length - 1 && (
                  <div className="hidden items-center text-slate-400 sm:flex">
                    <ArrowRight className="h-4 w-4" />
                  </div>
                )}
              </Fragment>
            )
          })}
        </div>
      </section>

      {/* Section 2: Key Product Decisions */}
      <section className="rounded-2xl border border-white/15 bg-white/[0.08] p-5 shadow-[0_8px_32px_rgba(0,0,0,0.35)] backdrop-blur-xl">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Key Product Decisions
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          {PRODUCT_DECISIONS.map((item) => (
            <div
              key={item.decision}
              className="rounded-xl border border-white/10 bg-white/[0.05] p-4 text-xs"
            >
              <div className="font-semibold text-slate-50">{item.decision}</div>
              <dl className="mt-2 space-y-1.5">
                <div>
                  <dt className="inline font-medium text-slate-400">Why: </dt>
                  <dd className="inline text-slate-200">{item.why}</dd>
                </div>
                <div>
                  <dt className="inline font-medium text-slate-400">Trade-off: </dt>
                  <dd className="inline text-slate-300">{item.tradeoff}</dd>
                </div>
              </dl>
            </div>
          ))}
        </div>
      </section>

      {/* Section 3: Success Metrics */}
      <section className="rounded-2xl border border-white/15 bg-white/[0.08] p-5 shadow-[0_8px_32px_rgba(0,0,0,0.35)] backdrop-blur-xl">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Success Metrics
        </h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {SUCCESS_METRICS.map((metric) => (
            <span
              key={metric}
              className="rounded-xl border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-slate-100"
            >
              {metric}
            </span>
          ))}
        </div>
      </section>

      {/* Section 4: Roadmap */}
      <section className="rounded-2xl border border-white/15 bg-white/[0.08] p-5 shadow-[0_8px_32px_rgba(0,0,0,0.35)] backdrop-blur-xl">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Roadmap
        </h2>
        <ol className="mt-3 space-y-2 text-xs text-slate-200">
          {ROADMAP_ITEMS.map((item, idx) => (
            <li
              key={idx}
              className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-white/[0.05] px-3.5 py-2.5"
            >
              <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-white/15 bg-white/10 font-mono text-[11px] font-semibold tabular-nums text-slate-200">
                {idx + 1}
              </span>
              <span className="pt-0.5 leading-snug">{item}</span>
            </li>
          ))}
        </ol>
      </section>

      <footer className="pb-2 text-center text-xs text-slate-400">
        Prototype with fictional programs and data.
      </footer>
    </div>
  )
}
