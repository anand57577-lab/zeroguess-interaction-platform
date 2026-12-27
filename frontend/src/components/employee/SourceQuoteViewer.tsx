import { useState } from 'react';
import { ChevronDown, ChevronUp, Lock, Quote } from 'lucide-react';

interface SourceQuoteViewerProps {
  originalText: string;
  activeQuote: string | null;
  activeTone?: 'confirmed' | 'unclear' | null;
}

/**
 * Compact, accessible Source of Truth panel displaying the immutable client request
 * and highlighting the currently selected requirement's verbatim source quote.
 */
export function SourceQuoteViewer({
  originalText,
  activeQuote,
  activeTone,
}: SourceQuoteViewerProps) {
  const [expanded, setExpanded] = useState(false);

  let content: React.ReactNode = originalText;
  let foundInOriginal = false;

  if (activeQuote && activeQuote.trim().length > 0) {
    const idx = originalText.toLowerCase().indexOf(activeQuote.trim().toLowerCase());
    if (idx !== -1) {
      foundInOriginal = true;
      const before = originalText.slice(0, idx);
      const match = originalText.slice(idx, idx + activeQuote.trim().length);
      const after = originalText.slice(idx + activeQuote.trim().length);
      const markClass =
        activeTone === 'confirmed'
          ? 'bg-emerald-400/25 text-emerald-100 ring-1 ring-emerald-400/60'
          : 'bg-amber-400/25 text-amber-100 ring-1 ring-amber-400/60';

      content = (
        <>
          {before}
          <mark className={`rounded px-1 py-0.5 font-medium ${markClass}`}>{match}</mark>
          {after}
        </>
      );
    }
  }

  return (
    <section
      aria-label="Original client request source of truth"
      className="rounded-2xl border border-white/10 bg-[#111827] p-4 shadow-lg"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#94A3B8]">
            <Lock className="h-3.5 w-3.5 text-[#22D3EE]" />
            <span>Original Client Request (Source of Truth)</span>
          </div>
          {activeQuote && (
            <span
              className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                foundInOriginal
                  ? 'bg-[#22D3EE]/10 text-[#67E8F9] border-[#22D3EE]/30'
                  : 'bg-white/[0.06] text-[#CBD5E1] border-white/10'
              }`}
            >
              {foundInOriginal ? 'Highlighted in original text' : 'From client response'}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#0D1220] px-2.5 py-1 text-[11px] font-medium text-[#CBD5E1] hover:border-white/20 hover:text-[#F8FAFC] transition cursor-pointer"
        >
          {expanded ? (
            <>
              <ChevronUp className="h-3.5 w-3.5" />
              Compact
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5" />
              Expand
            </>
          )}
        </button>
      </div>

      <div className="mt-3 grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
        <div
          className={`lg:col-span-8 rounded-xl border border-white/[0.08] bg-[#0D1220] px-4 py-3 text-sm leading-relaxed text-[#E2E8F0] whitespace-pre-wrap overflow-y-auto ${
            expanded ? 'max-h-72' : 'max-h-28'
          }`}
        >
          {content}
        </div>

        <div className="lg:col-span-4 flex items-center rounded-xl border border-white/[0.08] bg-[#0D1220] px-3.5 py-3 text-xs">
          {activeQuote ? (
            <div className="flex items-start gap-2 text-[#E2E8F0] min-w-0">
              <Quote className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[#C4B5FD]" />
              <div className="min-w-0">
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#C4B5FD]">
                  Selected Source Quotation
                </span>
                <p className="mt-1 italic text-[#CBD5E1] line-clamp-3">“{activeQuote}”</p>
              </div>
            </div>
          ) : (
            <p className="text-[#64748B] leading-relaxed">
              Click any <strong className="text-emerald-400">Confirmed</strong> or{' '}
              <strong className="text-amber-300">Unclear</strong> card below to highlight its
              verbatim quotation here.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
