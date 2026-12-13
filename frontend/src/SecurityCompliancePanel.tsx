import { useEffect, useState } from 'react'
import { Eye, Lock, RefreshCw, ShieldCheck } from 'lucide-react'
import type { AuditLogEntry, LastModelInput } from './types'

const PCI_CONTROLS = [
  {
    control: 'PAN / Card Number Masking',
    handling: 'Card numbers masked before any LLM call (Luhn-validated detection)',
    area: 'Req 3, protect account data',
  },
  {
    control: 'CVV / Security Codes',
    handling: 'CVV/security codes never accepted or stored; agent is told not to collect them',
    area: 'Req 3, sensitive authentication data',
  },
  {
    control: 'Logs & Feedback Hygiene',
    handling: 'Logs and feedback store masked data only',
    area: 'Req 3',
  },
  {
    control: 'Suggestion Audit Trail',
    handling: 'Every suggestion logged: timestamp, agent ID, masked account, guardrails fired, accept/edit/reject',
    area: 'Req 10, logging',
  },
  {
    control: 'Read-Only Tooling',
    handling: 'Assistant tools are read-only; cannot change accounts or move money',
    area: 'Req 7, least privilege',
  },
  {
    control: 'Transport Security',
    handling: 'All traffic over HTTPS',
    area: 'Req 4, encryption in transit',
  },
]

const EXAMPLE_ORIGINAL =
  'My card is 4111 1111 1111 1111, CVV 123. Why was I charged a late fee?'
const EXAMPLE_MASKED =
  'My card is [CARD ****1111], CVV [CVV REDACTED]. Why was I charged a late fee?'

export default function SecurityCompliancePanel({
  lastAskedQuestion,
}: {
  lastAskedQuestion: string | null;
}) {
  const [auditEntries, setAuditEntries] = useState<AuditLogEntry[]>([])
  const [lastInput, setLastInput] = useState<LastModelInput | null>(null)
  const [loading, setLoading] = useState(false)

  function loadComplianceData() {
    setLoading(true)
    Promise.all([
      fetch('/api/compliance/audit').then((r) => (r.ok ? r.json() : { entries: [] })),
      fetch('/api/compliance/last-input').then((r) => (r.ok ? r.json() : { last_input: null })),
    ])
      .then(([auditData, lastData]) => {
        setAuditEntries(auditData.entries || [])
        setLastInput(lastData.last_input || null)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    loadComplianceData()
  }, [])

  return (
    <div className="space-y-6">
      {/* Header / Caption Card */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-[24px] border border-[#DCDFE0] bg-white p-6 shadow-[0_8px_20px_rgba(0,0,0,0.08)]">
        <div>
          <div className="flex items-center gap-2 text-[20px] font-bold leading-tight text-[#0D2442]">
            <ShieldCheck className="h-5 w-5 text-[#1C8195]" />
            Security &amp; Compliance
          </div>
          <p className="mt-1 text-xs font-medium text-[#55606A]">
            Designed to keep the model out of the cardholder data environment. Final PCI scoping is the assessor&apos;s call.
          </p>
        </div>
        <button
          type="button"
          onClick={loadComplianceData}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-[40px] border border-[#1C8195] bg-white px-4 py-2 text-xs font-semibold text-[#1C8195] transition hover:bg-[#E8F5F7] disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </section>

      {/* 1. PCI Control Map */}
      <section className="overflow-hidden rounded-[24px] border border-[#DCDFE0] bg-white shadow-[0_8px_20px_rgba(0,0,0,0.08)]">
        <div className="border-b border-[#DCDFE0] px-6 py-4">
          <div className="flex items-center gap-2 text-[18px] font-bold text-[#0D2442]">
            <Lock className="h-4 w-4 text-[#1C8195]" />
            PCI DSS v4.0.1 Control Map
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="border-b border-[#DCDFE0] bg-[#F4F5F5] text-[11px] font-semibold uppercase tracking-wider text-[#55606A]">
              <tr>
                <th className="px-6 py-3.5">Control</th>
                <th className="px-6 py-3.5">How CardDesk handles it</th>
                <th className="px-6 py-3.5">PCI DSS v4.0.1 area</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCDFE0]">
              {PCI_CONTROLS.map((row) => (
                <tr key={row.control} className="hover:bg-[#F4F5F5]/60">
                  <td className="px-6 py-3.5 text-[13px] font-bold text-[#0D2442]">
                    {row.control}
                  </td>
                  <td className="px-6 py-3.5 text-[13px] text-[#333F48]">{row.handling}</td>
                  <td className="px-6 py-3.5">
                    <span className="inline-block rounded-full border border-[#59BEC9] bg-[#E8F5F7] px-3 py-0.5 text-xs font-semibold text-[#0D2442]">
                      {row.area}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 2. What the model sees */}
      <section className="rounded-[24px] border border-[#DCDFE0] bg-white p-6 shadow-[0_8px_20px_rgba(0,0,0,0.08)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[18px] font-bold text-[#0D2442]">
            <Eye className="h-4 w-4 text-[#1C8195]" />
            What the model sees
          </div>
          {lastAskedQuestion && lastInput ? (
            <div className="flex items-center gap-2">
              {lastInput.pii_redacted && (
                <span className="rounded-full border border-[#F59E0B]/30 bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-bold text-[#9A5B00]">
                  PII Masked
                </span>
              )}
              <span className="rounded-full border border-[#DCDFE0] bg-[#F4F5F5] px-2.5 py-0.5 text-[11px] font-semibold text-[#333F48]">
                {lastInput.sent_to_llm ? 'Sent to LLM' : 'Blocked pre-LLM'}
              </span>
            </div>
          ) : (
            <span className="rounded-full border border-[#DCDFE0] bg-[#F4F5F5] px-2.5 py-0.5 text-[11px] font-semibold text-[#55606A]">
              Example (test card number)
            </span>
          )}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-[16px] border border-[#DCDFE0]/70 bg-[#F4F5F5] p-4">
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#55606A]">
              Original question (browser only)
            </span>
            <p className="mt-1.5 text-xs leading-relaxed text-[#0D2442]">
              {lastAskedQuestion && lastInput ? lastAskedQuestion : EXAMPLE_ORIGINAL}
            </p>
          </div>
          <div className="rounded-[16px] border border-[#59BEC9] bg-[#E8F5F7] p-4">
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#1C8195]">
              Masked text (after redaction)
            </span>
            <p className="mt-1.5 text-xs leading-relaxed text-[#0D2442]">
              {lastAskedQuestion && lastInput ? lastInput.masked_text : EXAMPLE_MASKED}
            </p>
          </div>
        </div>
      </section>

      {/* 3. Audit Log Viewer */}
      <section className="overflow-hidden rounded-[24px] border border-[#DCDFE0] bg-white shadow-[0_8px_20px_rgba(0,0,0,0.08)]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCDFE0] px-6 py-4">
          <h3 className="text-[18px] font-bold text-[#0D2442]">
            Audit Log (last 20 suggestions)
          </h3>
          <span className="text-xs font-medium text-[#55606A]">
            Masked data only - no raw card numbers stored
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="border-b border-[#DCDFE0] bg-[#F4F5F5] text-[11px] font-semibold uppercase tracking-wider text-[#55606A]">
              <tr>
                <th className="px-5 py-3">Timestamp</th>
                <th className="px-5 py-3">Agent ID</th>
                <th className="px-5 py-3">Masked Account</th>
                <th className="px-5 py-3">Guardrails Fired</th>
                <th className="px-5 py-3">Feedback</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCDFE0]">
              {auditEntries.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-6 text-center text-xs text-[#55606A]">
                    No suggestions logged yet.
                  </td>
                </tr>
              ) : (
                auditEntries.map((entry) => (
                  <tr key={entry.audit_id} className="hover:bg-[#F4F5F5]/60">
                    <td className="px-5 py-3 font-mono text-[11px] tabular-nums text-[#333F48]">
                      {entry.timestamp}
                    </td>
                    <td className="px-5 py-3 font-mono text-[11px] font-semibold text-[#0D2442]">
                      {entry.agent_id}
                    </td>
                    <td className="px-5 py-3 font-mono text-[11px] tabular-nums text-[#0D2442]">
                      {entry.masked_account} ({entry.program_name})
                    </td>
                    <td className="px-5 py-3 font-mono text-[11px]">
                      <span className="rounded-full border border-[#DCDFE0] bg-[#F4F5F5] px-2.5 py-0.5 font-medium text-[#333F48]">
                        {entry.guardrails_fired}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-xs font-semibold text-[#0D2442]">
                      {entry.feedback_action ? entry.feedback_action : '-'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
