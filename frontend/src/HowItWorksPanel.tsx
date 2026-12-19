import { Fragment } from 'react'
import type { LucideIcon } from 'lucide-react'
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Database,
  Lightbulb,
  MessageSquare,
  Phone,
  RefreshCw,
  Shield,
  Sparkles,
  UserCheck,
} from 'lucide-react'

type StepType = 'Rules' | 'Data' | 'AI' | 'Human'

interface WorkflowStep {
  step: number;
  title: string;
  description: string;
  type: StepType;
  icon: LucideIcon;
}

interface WorkflowStage {
  label: string;
  steps: WorkflowStep[];
}

const TYPE_STYLES: Record<
  StepType,
  { border: string; pill: string; iconColor: string }
> = {
  Rules: {
    border: 'border-l-[#F59E0B]',
    pill: 'bg-[#FEF3C7] text-[#9A5B00] border-[#F59E0B]/30',
    iconColor: 'text-[#B45309]',
  },
  Data: {
    border: 'border-l-[#0D2442]',
    pill: 'bg-[#E6ECF3] text-[#0D2442] border-[#0D2442]/20',
    iconColor: 'text-[#0D2442]',
  },
  AI: {
    border: 'border-l-[#1C8195]',
    pill: 'bg-[#E8F5F7] text-[#1C8195] border-[#59BEC9]',
    iconColor: 'text-[#1C8195]',
  },
  Human: {
    border: 'border-l-[#008E4A]',
    pill: 'bg-[#E6F4EC] text-[#008E4A] border-[#008E4A]/25',
    iconColor: 'text-[#008E4A]',
  },
}

const WORKFLOW_STAGES: WorkflowStage[] = [
  {
    label: 'CALL & CONTEXT',
    steps: [
      {
        step: 1,
        title: 'Caller verified',
        description: 'Phone system identifies and verifies the caller.',
        type: 'Data',
        icon: Phone,
      },
      {
        step: 2,
        title: 'Likely reasons',
        description: "Account signals suggest why they're calling.",
        type: 'Rules',
        icon: Lightbulb,
      },
    ],
  },
  {
    label: 'BEFORE THE AI',
    steps: [
      {
        step: 3,
        title: 'Agent asks',
        description: "Agent enters the customer's question.",
        type: 'Human',
        icon: MessageSquare,
      },
      {
        step: 4,
        title: 'Intent classifier',
        description: 'Labels intent (fee, payment, policy, money request, or out of scope).',
        type: 'AI',
        icon: Sparkles,
      },
      {
        step: 5,
        title: 'Safety pre-checks',
        description:
          'Rules + classifier, fail closed (if the classifier is unavailable, money checks fail closed to a supervisor). Injection blocked, card data masked, waiver and refund requests routed to a supervisor.',
        type: 'Rules',
        icon: Shield,
      },
    ],
  },
  {
    label: 'GROUNDED AI',
    steps: [
      {
        step: 6,
        title: 'Program-only retrieval',
        description:
          "Policies for the caller's card program, plus account data from the system of record.",
        type: 'Data',
        icon: Database,
      },
      {
        step: 7,
        title: 'Draft answer',
        description: 'LLM writes a short agent script (temperature 0).',
        type: 'AI',
        icon: Sparkles,
      },
    ],
  },
  {
    label: 'AFTER THE AI',
    steps: [
      {
        step: 8,
        title: 'Output checks',
        description:
          'Every number and date must match source data; otherwise "I don\'t know".',
        type: 'Rules',
        icon: CheckCircle2,
      },
    ],
  },
  {
    label: 'HUMAN DECIDES',
    steps: [
      {
        step: 9,
        title: 'Agent reviews',
        description: 'Checks citations, then decides what to say.',
        type: 'Human',
        icon: UserCheck,
      },
      {
        step: 10,
        title: 'Escalate / log knowledge gap',
        description: 'Escalate uncovered requests to a supervisor or log a knowledge gap.',
        type: 'Human',
        icon: Shield,
      },
    ],
  },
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
  {
    decision: 'Hybrid detection (classifier + rules)',
    why: 'Customers rephrase; rules alone miss paraphrases.',
    tradeoff: 'One extra model call.',
  },
  {
    decision: 'Intent-based tool routing',
    why: 'Data minimisation and lower latency.',
    tradeoff: 'A wrong intent could skip a needed tool, so "other" falls back to all tools.',
  },
  {
    decision: 'Feedback becomes tests',
    why: "The same mistake can't ship twice.",
    tradeoff: 'Needs a reviewer to promote cases.',
  },
  {
    decision: 'Graceful degradation',
    why: 'the AI should never be a single point of failure for a live call.',
    tradeoff: 'degraded answers are less convenient, so agents need a clear status signal.',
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

interface ProductionLayer {
  title: string;
  items: string[];
}

const PRODUCTION_LAYERS: ProductionLayer[] = [
  {
    title: 'Integration',
    items: [
      'Live call transcription from the phone platform',
      'Embedded in the agent desktop and CRM',
      'Read-only APIs to the card processor and core systems',
      'SSO and role-based access (agent, supervisor, QA)',
    ],
  },
  {
    title: 'Governance',
    items: [
      'Policy versioning with effective dates and content owners',
      'PCI assessment, penetration testing, prompt-injection red-teaming',
      'Vendor risk review of the LLM provider (no training on our data)',
      'Model risk review and compliance sign-off on script language',
    ],
  },
  {
    title: 'Operations',
    items: [
      'Evals on thousands of labelled real calls, run on every release',
      'Drift monitoring, latency targets and on-call ownership',
      'Multi-region deployment with tested fallback mode',
      'Agent training, supervisor escalation queue, weekly review of feedback and knowledge gaps',
    ],
  },
]

export default function HowItWorksPanel() {
  return (
    <div className="space-y-6">
      {/* Section 1: Workflow */}
      <section className="rounded-[24px] border border-[#DCDFE0] bg-white p-6 shadow-[0_8px_20px_rgba(0,0,0,0.08)]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-[20px] font-bold leading-tight text-[#0D2442]">
              <BookOpen className="h-5 w-5 text-[#1C8195]" />
              Workflow
            </div>
            <p className="mt-1 text-[13px] font-medium text-[#55606A]">
              AI only drafts. Rules guard both sides of it, and a human always decides.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(['Rules', 'Data', 'AI', 'Human'] as StepType[]).map((type) => (
              <span
                key={type}
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${TYPE_STYLES[type].pill}`}
              >
                {type}
              </span>
            ))}
          </div>
        </div>

        {/* 5-Stage Pipeline */}
        <div className="mt-5 flex flex-col items-stretch gap-3 lg:flex-row lg:gap-2">
          {WORKFLOW_STAGES.map((stage, stageIdx) => (
            <Fragment key={stage.label}>
              <div className="flex flex-1 flex-col">
                <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#55606A]">
                  {stage.label}
                </div>
                <div
                  className={`flex flex-1 flex-col gap-2.5 ${
                    stage.steps.length === 1 ? 'justify-center' : ''
                  }`}
                >
                  {stage.steps.map((item) => {
                    const styles = TYPE_STYLES[item.type]
                    const Icon = item.icon
                    return (
                      <div
                        key={item.step}
                        className={`flex flex-col justify-start rounded-[16px] border border-[#DCDFE0] border-l-4 bg-[#F4F5F5] p-3.5 ${
                          stage.steps.length > 1 ? 'flex-1' : ''
                        } ${styles.border}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-[#DCDFE0] bg-white font-mono text-[11px] font-bold tabular-nums text-[#0D2442]">
                              {item.step}
                            </span>
                            <Icon className={`h-4 w-4 ${styles.iconColor}`} />
                          </div>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${styles.pill}`}
                          >
                            {item.type}
                          </span>
                        </div>
                        <h3 className="mt-2 text-sm font-bold leading-snug text-[#0D2442]">
                          {item.title}
                        </h3>
                        <p className="mt-1 text-[12px] leading-snug text-[#55606A]">
                          {item.description}
                        </p>
                      </div>
                    )
                  })}
                </div>
              </div>

              {stageIdx < WORKFLOW_STAGES.length - 1 && (
                <div className="hidden items-center justify-center pt-5 text-[#1C8195] lg:flex">
                  <ArrowRight className="h-4 w-4 shrink-0" />
                </div>
              )}
            </Fragment>
          ))}
        </div>

        {/* Continuous Improvement Bar */}
        <div className="mt-4 flex items-center gap-3 rounded-[16px] border border-[#59BEC9] bg-[#E8F5F7] px-4 py-3 text-xs text-[#0D2442]">
          <RefreshCw className="h-4 w-4 shrink-0 text-[#1C8195]" />
          <p className="leading-snug">
            <strong className="font-bold">Continuous improvement:</strong> Agent feedback, weekly QA sampling and the eval suite catch drift and feed fixes back into the knowledge base and guardrails. Evals run on every change. Drift is tracked as pass rate over time, by category, with the model, prompt and policy version recorded, so any drop can be traced to what changed.
          </p>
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

      {/* Section 4: Path to Production */}
      <section className="rounded-[24px] border border-[#DCDFE0] bg-white p-6 shadow-[0_8px_20px_rgba(0,0,0,0.08)]">
        <h2 className="text-[20px] font-bold leading-tight text-[#0D2442]">
          Path to Production
        </h2>
        <p className="mt-1.5 text-[13px] font-medium text-[#55606A]">
          The prototype proves the hard product logic: safe, grounded, auditable answers. Production adds three layers.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-3">
          {PRODUCTION_LAYERS.map((layer, idx) => (
            <div
              key={layer.title}
              className="rounded-[16px] border border-[#DCDFE0]/70 bg-[#F4F5F5] p-4"
            >
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#1C8195] font-mono text-[11px] font-bold tabular-nums text-white">
                  {idx + 1}
                </span>
                <h3 className="text-[15px] font-bold text-[#0D2442]">
                  {layer.title}
                </h3>
              </div>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-[#333F48]">
                {layer.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-4 rounded-[16px] border border-[#59BEC9] bg-[#E8F5F7] px-4 py-3 text-xs font-medium text-[#0D2442]">
          Rollout: shadow pilot on one partner program, measured against a control group, then scale program by program.
        </div>
      </section>
    </div>
  )
}
