import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  HelpCircle,
  Lock,
  Printer,
} from 'lucide-react';
import { BriefData } from '../types';

export function BriefPrintable({
  title,
  originalText,
  brief,
}: {
  title: string;
  originalText: string;
  brief: BriefData;
}) {
  const { content } = brief;

  return (
    <div className="rounded-2xl border border-white/10 bg-[#F4F6FA] p-4 sm:p-6 lg:p-8 print:border-0 print:bg-white print:p-0">
      <article className="mx-auto max-w-5xl rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 sm:p-10 text-[#1E293B] shadow-sm print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none">
        {/* Document Header */}
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E2E8F0] pb-6">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-0.5 text-xs font-semibold text-emerald-700">
                <FileCheck2 className="h-3.5 w-3.5" />
                Approved Final Brief · v{brief.version}
              </span>
              <span className="inline-flex items-center rounded-full border border-[#E2E8F0] bg-[#F4F6FA] px-3 py-0.5 text-xs font-medium text-[#475569]">
                {content.projectType}
              </span>
            </div>
            <h2 className="mt-3.5 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#1E293B]">
              {title}
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-[#475569] max-w-3xl">
              {content.projectSummary}
            </p>
            {brief.approvedAt && (
              <p className="mt-3 text-xs text-[#64748B]">
                Approved on {new Date(brief.approvedAt).toLocaleString()}
                {brief.approvedBy ? ` · Approved by ${brief.approvedBy.name}` : ''}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="no-print inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#3B82F6] px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:brightness-110 active:scale-[0.98] transition cursor-pointer"
          >
            <Printer className="h-4 w-4" />
            Download as PDF / Print
          </button>
        </header>

        {/* Original Request */}
        <section className="mt-7">
          <h3 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.1em] text-[#64748B]">
            <Lock className="h-3.5 w-3.5 text-[#8B5CF6]" />
            Original Client Request (Immutable Source)
          </h3>
          <blockquote className="mt-2.5 rounded-xl border border-[#E2E8F0] bg-[#F4F6FA] p-4 text-sm leading-relaxed text-[#1E293B] whitespace-pre-wrap">
            {originalText}
          </blockquote>
        </section>

        {/* Three Requirement Buckets */}
        <section className="mt-8">
          <h3 className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#64748B] mb-3.5">
            Verified Requirement Breakdown
          </h3>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 print:grid-cols-1">
            {/* Confirmed */}
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
              <div className="flex items-center gap-2 text-emerald-800 font-semibold text-sm">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Confirmed ({content.confirmed.length})
              </div>
              <div className="mt-3 space-y-2.5">
                {content.confirmed.length === 0 ? (
                  <p className="text-xs text-emerald-700/80">No confirmed requirements recorded.</p>
                ) : (
                  content.confirmed.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-lg border border-emerald-200/70 bg-white p-3"
                    >
                      <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                        {item.category}
                      </span>
                      <p className="mt-1 text-sm text-[#1E293B] leading-snug">
                        {item.requirement}
                      </p>
                      <p className="mt-1.5 text-xs text-[#64748B] italic">
                        “{item.sourceQuote}”
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Unclear */}
            <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4">
              <div className="flex items-center gap-2 text-amber-800 font-semibold text-sm">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                Unclear ({content.unclear.length})
              </div>
              <div className="mt-3 space-y-2.5">
                {content.unclear.length === 0 ? (
                  <p className="text-xs text-amber-700/80">No remaining unclear items.</p>
                ) : (
                  content.unclear.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-lg border border-amber-200/70 bg-white p-3"
                    >
                      <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700">
                        {item.category}
                      </span>
                      <p className="mt-1 text-sm text-[#1E293B] leading-snug">
                        {item.requirement}
                      </p>
                      <p className="mt-1 text-xs text-amber-800">{item.reason}</p>
                      <p className="mt-1 text-xs text-[#64748B] italic">
                        “{item.sourceQuote}”
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Missing */}
            <div className="rounded-xl border border-orange-200 bg-orange-50/40 p-4">
              <div className="flex items-center gap-2 text-orange-800 font-semibold text-sm">
                <HelpCircle className="h-4 w-4 text-orange-600" />
                Missing ({content.missing.length})
              </div>
              <div className="mt-3 space-y-2.5">
                {content.missing.length === 0 ? (
                  <p className="text-xs text-orange-700/80">No missing decisions remaining.</p>
                ) : (
                  content.missing.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-lg border border-orange-200/70 bg-white p-3"
                    >
                      <span className="text-[10px] font-bold uppercase tracking-wider text-orange-700">
                        {item.category}
                      </span>
                      <p className="mt-1 text-sm text-[#1E293B] leading-snug">
                        {item.decisionNeeded}
                      </p>
                      <p className="mt-1 text-xs text-orange-800">{item.whyItMatters}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Structured Project Brief */}
        {brief.structuredBrief && (
          <section className="mt-8 border-t border-[#E2E8F0] pt-7 space-y-5">
            <div>
              <h3 className="font-display text-base font-bold text-[#1E293B]">
                Structured Project Specification
              </h3>
              <p className="mt-2 text-sm text-[#334155] leading-relaxed">
                {brief.structuredBrief.overview}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              {[
                { label: 'Objectives', items: brief.structuredBrief.objectives },
                { label: 'Confirmed Features', items: brief.structuredBrief.confirmedFeatures },
                { label: 'Deliverables', items: brief.structuredBrief.deliverables },
                { label: 'Agreed Deadlines', items: brief.structuredBrief.agreedDeadlines },
                { label: 'Constraints', items: brief.structuredBrief.constraints },
                { label: 'Dependencies', items: brief.structuredBrief.dependencies },
                { label: 'Acceptance Criteria', items: brief.structuredBrief.acceptanceCriteria },
              ]
                .filter((g) => g.items.length > 0)
                .map((g) => (
                  <div
                    key={g.label}
                    className="rounded-xl border border-[#E2E8F0] bg-[#F4F6FA]/70 p-4"
                  >
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#475569]">
                      {g.label}
                    </div>
                    <ul className="mt-2 list-disc list-inside space-y-1.5 text-[13px] text-[#1E293B]">
                      {g.items.map((text, idx) => (
                        <li key={idx} className="leading-snug">
                          {text}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
            </div>

            {brief.structuredBrief.unresolvedItems.length > 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs">
                <div className="font-bold uppercase tracking-wider text-amber-800">
                  Unresolved Items
                </div>
                <ul className="mt-2 space-y-1.5 text-amber-950">
                  {brief.structuredBrief.unresolvedItems.map((u) => (
                    <li key={u.id}>
                      <strong>
                        [{u.status}] {u.topic}:
                      </strong>{' '}
                      {u.detail}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}

        {/* Developer Checklist */}
        {content.checklist.length > 0 && (
          <section className="mt-8 border-t border-[#E2E8F0] pt-7">
            <div className="flex items-center gap-2 font-display text-base font-bold text-[#1E293B]">
              <ClipboardCheck className="h-4 w-4 text-[#8B5CF6]" />
              Implementation Checklist
            </div>
            <ul className="mt-3.5 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {content.checklist.map((item) => (
                <li
                  key={item.id}
                  className="flex items-start gap-2.5 rounded-xl border border-[#E2E8F0] bg-[#F4F6FA]/70 px-3.5 py-2.5 text-sm"
                >
                  <span
                    className="mt-1 h-4 w-4 shrink-0 rounded border border-slate-300 bg-white"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-[#1E293B] leading-snug">{item.task}</p>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
                      {item.category}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </article>
    </div>
  );
}
