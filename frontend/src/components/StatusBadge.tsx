import { BriefStatus, RequestStatus } from '../types';

interface StatusConfig {
  label: string;
  clientLabel?: string;
  dotColor: string;
  darkClass: string;
  lightClass: string;
}

const STATUS_STYLES: Record<string, StatusConfig> = {
  SUBMITTED: {
    label: 'Submitted',
    dotColor: 'bg-slate-400',
    darkClass: 'bg-slate-500/15 text-slate-300 border-slate-400/25',
    lightClass: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  ANALYZED: {
    label: 'Analyzed',
    clientLabel: 'Processing',
    dotColor: 'bg-[#22D3EE]',
    darkClass: 'bg-[#22D3EE]/10 text-[#67E8F9] border-[#22D3EE]/25',
    lightClass: 'bg-cyan-50 text-cyan-800 border-cyan-200',
  },
  ANALYSIS_FAILED: {
    label: 'Needs Retry',
    dotColor: 'bg-red-400',
    darkClass: 'bg-red-500/15 text-red-300 border-red-500/30',
    lightClass: 'bg-red-50 text-red-700 border-red-200',
  },
  AWAITING_CLIENT: {
    label: 'Awaiting Client',
    clientLabel: 'Awaiting Your Response',
    dotColor: 'bg-amber-400',
    darkClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    lightClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  UNDER_REVIEW: {
    label: 'Under Review',
    dotColor: 'bg-[#8B5CF6]',
    darkClass: 'bg-[#8B5CF6]/15 text-[#C4B5FD] border-[#8B5CF6]/30',
    lightClass: 'bg-violet-50 text-violet-700 border-violet-200',
  },
  APPROVED: {
    label: 'Approved',
    dotColor: 'bg-emerald-400',
    darkClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    lightClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  DRAFT: {
    label: 'Draft',
    dotColor: 'bg-slate-400',
    darkClass: 'bg-slate-500/15 text-slate-300 border-slate-400/25',
    lightClass: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  READY_FOR_REVIEW: {
    label: 'Ready for Review',
    dotColor: 'bg-[#8B5CF6]',
    darkClass: 'bg-[#8B5CF6]/15 text-[#C4B5FD] border-[#8B5CF6]/30',
    lightClass: 'bg-violet-50 text-violet-700 border-violet-200',
  },
};

export function StatusBadge({
  status,
  tone = 'dark',
  perspective = 'employee',
}: {
  status: RequestStatus | BriefStatus;
  tone?: 'dark' | 'light';
  perspective?: 'client' | 'employee';
}) {
  const cfg = STATUS_STYLES[status] ?? {
    label: status,
    dotColor: 'bg-slate-400',
    darkClass: 'bg-slate-500/15 text-slate-300 border-slate-400/25',
    lightClass: 'bg-slate-100 text-slate-700 border-slate-200',
  };

  const displayLabel =
    perspective === 'client' && cfg.clientLabel ? cfg.clientLabel : cfg.label;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-tight whitespace-nowrap ${
        tone === 'light' ? cfg.lightClass : cfg.darkClass
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${cfg.dotColor}`} aria-hidden="true" />
      {displayLabel}
    </span>
  );
}
