import {
  Activity,
  CheckCircle2,
  FilePlus2,
  FileText,
  GitBranchPlus,
  MessageSquare,
  Send,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { ActivityEvent, ActivityEventType } from '../types';

const EVENT_CONFIG: Record<
  ActivityEventType,
  { icon: typeof Activity; dotClass: string }
> = {
  REQUEST_SUBMITTED: {
    icon: FilePlus2,
    dotClass: 'border-[#22D3EE]/40 bg-[#22D3EE]/15 text-[#22D3EE]',
  },
  ANALYSIS_COMPLETED: {
    icon: Sparkles,
    dotClass: 'border-[#8B5CF6]/40 bg-[#8B5CF6]/15 text-[#C4B5FD]',
  },
  QUESTIONS_SENT: {
    icon: Send,
    dotClass: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
  },
  CLIENT_RESPONDED: {
    icon: MessageSquare,
    dotClass: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
  },
  REANALYSIS_COMPLETED: {
    icon: Sparkles,
    dotClass: 'border-[#8B5CF6]/40 bg-[#8B5CF6]/15 text-[#C4B5FD]',
  },
  VERSION_CREATED: {
    icon: GitBranchPlus,
    dotClass: 'border-[#22D3EE]/40 bg-[#22D3EE]/15 text-[#67E8F9]',
  },
  STRUCTURED_BRIEF_GENERATED: {
    icon: FileText,
    dotClass: 'border-[#8B5CF6]/40 bg-[#8B5CF6]/15 text-[#C4B5FD]',
  },
  RISK_ANALYSIS_COMPLETED: {
    icon: ShieldAlert,
    dotClass: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
  },
  BRIEF_APPROVED: {
    icon: CheckCircle2,
    dotClass: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-400',
  },
};

export function ActivityTimeline({
  activities,
  title = 'Project Activity Timeline',
}: {
  activities: ActivityEvent[];
  title?: string;
}) {
  return (
    <section
      aria-labelledby="activity-timeline-heading"
      className="no-print rounded-2xl border border-white/10 bg-[#111827] p-6 shadow-lg"
    >
      <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-[#22D3EE]" />
          <h2
            id="activity-timeline-heading"
            className="font-display text-base font-bold text-[#F8FAFC]"
          >
            {title}
          </h2>
        </div>
        <span className="text-[11px] font-semibold text-[#64748B] tabular-nums">
          {activities.length} {activities.length === 1 ? 'event' : 'events'}
        </span>
      </div>

      {activities.length === 0 ? (
        <p className="mt-4 text-xs text-[#64748B]">No recorded project events yet.</p>
      ) : (
        <ol className="mt-5 relative space-y-4 before:absolute before:left-[15px] before:top-2 before:bottom-2 before:w-px before:bg-white/[0.08]">
          {activities.map((ev) => {
            const cfg = EVENT_CONFIG[ev.type] ?? {
              icon: Activity,
              dotClass: 'border-white/15 bg-white/[0.05] text-[#CBD5E1]',
            };
            const Icon = cfg.icon;

            return (
              <li key={ev.id} className="relative flex items-start gap-3.5 pl-0.5">
                <span
                  className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border ${cfg.dotClass}`}
                  aria-hidden="true"
                >
                  <Icon className="h-3.5 w-3.5" />
                </span>
                <div className="min-w-0 flex-1 pt-0.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="text-xs font-semibold text-[#F8FAFC]">{ev.title}</p>
                    <time
                      dateTime={ev.timestamp}
                      className="text-[11px] text-[#64748B] tabular-nums"
                    >
                      {new Date(ev.timestamp).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </time>
                  </div>
                  {ev.description && (
                    <p className="mt-0.5 text-xs text-[#94A3B8] leading-relaxed">
                      {ev.description}
                    </p>
                  )}
                  {ev.actorName && (
                    <p className="mt-0.5 text-[11px] text-[#64748B]">By {ev.actorName}</p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
