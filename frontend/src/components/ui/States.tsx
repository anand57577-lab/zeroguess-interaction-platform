import { ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from './Button';

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
  tone?: 'dark' | 'light';
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  tone = 'dark',
}: EmptyStateProps) {
  const containerClass =
    tone === 'light'
      ? 'border-[#E2E8F0] bg-[#F8FAFC] text-[#1E293B]'
      : 'border-white/10 bg-[#111827] text-[#F8FAFC]';
  const descClass = tone === 'light' ? 'text-[#64748B]' : 'text-[#94A3B8]';
  const iconWrapClass =
    tone === 'light'
      ? 'bg-slate-100 text-slate-500 border-slate-200'
      : 'bg-white/[0.04] text-[#94A3B8] border-white/10';

  return (
    <div
      className={`rounded-2xl border border-dashed p-10 sm:p-12 text-center zg-card-enter ${containerClass}`}
    >
      <div
        className={`mx-auto flex h-12 w-12 items-center justify-center rounded-xl border ${iconWrapClass}`}
      >
        {icon}
      </div>
      <h3 className="mt-4 font-display text-base font-semibold">{title}</h3>
      <p className={`mx-auto mt-1.5 max-w-md text-sm ${descClass}`}>{description}</p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  retrying?: boolean;
  tone?: 'dark' | 'light';
}

export function ErrorState({
  title = 'Unable to load content',
  message,
  onRetry,
  retrying = false,
  tone = 'dark',
}: ErrorStateProps) {
  const wrapperClass =
    tone === 'light'
      ? 'border-red-200 bg-red-50 text-red-950'
      : 'border-red-500/25 bg-red-500/10 text-[#F8FAFC]';
  const msgClass = tone === 'light' ? 'text-red-800' : 'text-red-200/90';

  return (
    <div
      role="alert"
      className={`flex flex-wrap items-center justify-between gap-4 rounded-xl border p-4 sm:p-5 ${wrapperClass}`}
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="h-5 w-5 shrink-0 text-red-400 mt-0.5" />
        <div>
          <p className="text-sm font-semibold">{title}</p>
          <p className={`mt-0.5 text-xs leading-relaxed ${msgClass}`}>{message}</p>
        </div>
      </div>
      {onRetry && (
        <Button
          variant="danger"
          size="sm"
          tone={tone}
          loading={retrying}
          onClick={onRetry}
        >
          {!retrying && <RefreshCw className="h-3.5 w-3.5" />}
          {retrying ? 'Retrying...' : 'Try Again'}
        </Button>
      )}
    </div>
  );
}
