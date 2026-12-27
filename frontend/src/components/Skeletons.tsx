import { AiOrb } from './ui/AiOrb';

export function CardListSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading items">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="rounded-xl border border-white/10 bg-[#111827] p-5 space-y-3"
        >
          <div className="flex items-center justify-between gap-4">
            <div className="h-5 w-52 rounded-md zg-skeleton-shimmer" />
            <div className="h-5 w-24 rounded-full zg-skeleton-shimmer" />
          </div>
          <div className="h-4 w-full rounded-md zg-skeleton-shimmer" />
          <div className="h-4 w-2/3 rounded-md zg-skeleton-shimmer" />
        </div>
      ))}
    </div>
  );
}

export function DetailPageSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading workspace">
      <div className="h-5 w-36 rounded-md zg-skeleton-shimmer" />
      <div className="rounded-2xl border border-white/10 bg-[#111827] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="h-7 w-72 rounded-md zg-skeleton-shimmer" />
            <div className="h-4 w-48 rounded-md zg-skeleton-shimmer" />
          </div>
          <div className="flex gap-2">
            <div className="h-9 w-28 rounded-lg zg-skeleton-shimmer" />
            <div className="h-9 w-32 rounded-lg zg-skeleton-shimmer" />
          </div>
        </div>
        <div className="h-20 w-full rounded-xl zg-skeleton-shimmer" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="h-56 rounded-2xl border border-white/10 bg-[#111827] zg-skeleton-shimmer" />
        <div className="h-56 rounded-2xl border border-white/10 bg-[#111827] zg-skeleton-shimmer" />
        <div className="h-56 rounded-2xl border border-white/10 bg-[#111827] zg-skeleton-shimmer" />
      </div>
    </div>
  );
}

export function AnalysisSkeleton({
  message = 'Running structured requirement analysis...',
}: {
  message?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-2xl border border-[#8B5CF6]/30 bg-gradient-to-br from-[#111827] via-[#131A2E] to-[#0D1220] p-6 shadow-lg"
    >
      <div className="flex items-center gap-3.5">
        <AiOrb size="md" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2.5">
            <p className="text-sm font-semibold text-[#F8FAFC]">{message}</p>
            <progress
              aria-label="Analyzing"
              className="zg-spinner shrink-0"
              style={{ width: '16px', height: '16px' }}
            />
          </div>
          <p className="mt-1 text-xs text-[#94A3B8]">
            Extracting verified facts, flagging ambiguous language, and identifying missing scope decisions.
          </p>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/[0.04] p-3.5 space-y-2">
          <div className="h-3 w-24 rounded zg-skeleton-shimmer" />
          <div className="h-8 w-full rounded zg-skeleton-shimmer" />
        </div>
        <div className="rounded-xl border border-amber-500/20 bg-amber-500/[0.04] p-3.5 space-y-2">
          <div className="h-3 w-24 rounded zg-skeleton-shimmer" />
          <div className="h-8 w-full rounded zg-skeleton-shimmer" />
        </div>
        <div className="rounded-xl border border-orange-500/20 bg-orange-500/[0.04] p-3.5 space-y-2">
          <div className="h-3 w-24 rounded zg-skeleton-shimmer" />
          <div className="h-8 w-full rounded zg-skeleton-shimmer" />
        </div>
      </div>
    </div>
  );
}
