import { useEffect, useState } from 'react';
import { GitCompare } from 'lucide-react';
import { apiFetch } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { getFriendlyErrorMessage } from '../../lib/errors';
import { BriefData, BriefDiffResponse } from '../../types';
import { Modal } from '../ui/Modal';

interface VersionDiffModalProps {
  requestId: string;
  briefs: BriefData[];
  onClose: () => void;
}

const SOURCE_LABELS: Record<string, string> = {
  INITIAL_ANALYSIS: 'Initial AI Analysis',
  CLIENT_RESPONSE: 'Client Response Re-analysis',
  EMPLOYEE_EDIT: 'Employee Manual Edit',
  AI_BRIEF_GENERATION: 'AI Brief Generation',
};

export function VersionDiffModal({ requestId, briefs, onClose }: VersionDiffModalProps) {
  const { showToast } = useToast();
  const sorted = [...briefs].sort((a, b) => a.version - b.version);

  const [fromVersion, setFromVersion] = useState<number>(sorted[0]?.version ?? 1);
  const [toVersion, setToVersion] = useState<number>(
    sorted[sorted.length - 1]?.version ?? 1
  );
  const [data, setData] = useState<BriefDiffResponse | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (sorted.length < 2) return;
    setLoading(true);
    apiFetch<BriefDiffResponse>(
      `/api/admin/requests/${requestId}/diff?from=${fromVersion}&to=${toVersion}`
    )
      .then(setData)
      .catch((err) => {
        showToast(getFriendlyErrorMessage(err, 'load'), 'error');
      })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestId, fromVersion, toVersion]);

  return (
    <Modal
      open={true}
      onClose={onClose}
      title="Compare Brief Versions"
      subtitle="Inspect requirement additions, modifications, and removals across revisions."
      icon={<GitCompare className="h-5 w-5 text-[#22D3EE]" />}
      maxWidthClass="max-w-3xl"
    >
      <div className="flex flex-wrap items-center gap-4 border-b border-white/[0.08] bg-[#0D1220] px-6 py-3.5 text-sm">
        <label className="flex items-center gap-2 text-xs font-semibold text-[#CBD5E1]">
          From:
          <select
            value={fromVersion}
            onChange={(e) => setFromVersion(Number(e.target.value))}
            className="rounded-lg border border-white/15 bg-[#111827] px-2.5 py-1.5 text-xs font-semibold text-[#F8FAFC] focus:border-[#8B5CF6] focus:outline-none"
          >
            {sorted.map((b) => (
              <option key={b.id} value={b.version}>
                v{b.version} {b.status === 'APPROVED' ? '(Approved)' : ''}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 text-xs font-semibold text-[#CBD5E1]">
          To:
          <select
            value={toVersion}
            onChange={(e) => setToVersion(Number(e.target.value))}
            className="rounded-lg border border-white/15 bg-[#111827] px-2.5 py-1.5 text-xs font-semibold text-[#F8FAFC] focus:border-[#8B5CF6] focus:outline-none"
          >
            {sorted.map((b) => (
              <option key={b.id} value={b.version}>
                v{b.version} {b.status === 'APPROVED' ? '(Approved)' : ''}
              </option>
            ))}
          </select>
        </label>

        {data && (
          <div className="sm:ml-auto flex items-center gap-2 text-[11px] font-bold tabular-nums">
            <span className="rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 text-emerald-300">
              +{data.diff.summary.added} added
            </span>
            <span className="rounded-full border border-amber-500/30 bg-amber-500/15 px-2.5 py-0.5 text-amber-300">
              ~{data.diff.summary.modified} modified
            </span>
            <span className="rounded-full border border-red-500/30 bg-red-500/15 px-2.5 py-0.5 text-red-300">
              -{data.diff.summary.removed} removed
            </span>
          </div>
        )}
      </div>

      <div className="px-6 py-5 space-y-4">
        {loading ? (
          <div className="flex items-center justify-center gap-3 py-12 text-xs text-[#94A3B8]">
            <progress
              aria-label="Loading diff"
              className="zg-spinner shrink-0"
              style={{ width: '16px', height: '16px' }}
            />
            <span>Computing version differences...</span>
          </div>
        ) : !data ? (
          <div className="py-10 text-center text-xs text-[#94A3B8]">
            Select two versions to compare.
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl border border-white/10 bg-[#0D1220] p-3.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#F8FAFC] tabular-nums">
                    v{data.from.version}
                  </span>
                  <span className="text-[11px] text-[#64748B]">
                    {new Date(data.from.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <div className="text-[#94A3B8] mt-1">
                  Source: {SOURCE_LABELS[data.from.changeSource] || data.from.changeSource}
                </div>
                {data.from.changeSummary && (
                  <div className="mt-1.5 text-[#CBD5E1]">{data.from.changeSummary}</div>
                )}
              </div>

              <div className="rounded-xl border border-[#8B5CF6]/35 bg-[#8B5CF6]/10 p-3.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#F8FAFC] tabular-nums">
                    v{data.to.version}
                  </span>
                  <span className="text-[11px] text-[#CBD5E1]">
                    {new Date(data.to.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <div className="text-[#C4B5FD] mt-1">
                  Source: {SOURCE_LABELS[data.to.changeSource] || data.to.changeSource}
                  {data.to.createdBy ? ` · ${data.to.createdBy.name}` : ''}
                </div>
                {data.to.changeSummary && (
                  <div className="mt-1.5 text-[#F8FAFC]">{data.to.changeSummary}</div>
                )}
              </div>
            </div>

            {data.diff.projectSummaryChanged && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs space-y-2">
                <div className="font-bold uppercase tracking-wider text-amber-300">
                  Project Summary Changed
                </div>
                <p className="text-red-300/90 line-through">{data.diff.previousSummary}</p>
                <p className="text-emerald-300 font-medium">{data.diff.currentSummary}</p>
              </div>
            )}

            {data.diff.entries.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#94A3B8]">
                No requirement differences between v{fromVersion} and v{toVersion}.
              </p>
            ) : (
              <div className="space-y-2.5">
                {data.diff.entries.map((entry) => {
                  const styles =
                    entry.changeType === 'added'
                      ? 'border-emerald-500/30 bg-emerald-500/[0.07]'
                      : entry.changeType === 'modified'
                      ? 'border-amber-500/30 bg-amber-500/[0.07]'
                      : 'border-red-500/30 bg-red-500/[0.07]';
                  const badgeStyles =
                    entry.changeType === 'added'
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                      : entry.changeType === 'modified'
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                      : 'bg-red-500/20 text-red-300 border-red-500/30';

                  return (
                    <div
                      key={`${entry.bucket}-${entry.id}-${entry.changeType}`}
                      className={`rounded-xl border p-3.5 text-xs ${styles}`}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${badgeStyles}`}
                        >
                          {entry.changeType}
                        </span>
                        <span className="font-bold uppercase text-[#E2E8F0]">
                          {entry.bucket}
                        </span>
                        <span className="text-[#64748B]">·</span>
                        <span className="text-[#94A3B8]">{entry.category}</span>
                      </div>
                      {entry.before && (
                        <p className="mt-2 text-red-200/90">
                          <span className="font-semibold text-red-300">Before:</span>{' '}
                          {entry.before}
                        </p>
                      )}
                      {entry.after && (
                        <p className="mt-1 text-[#F8FAFC]">
                          <span className="font-semibold text-emerald-300">After:</span>{' '}
                          {entry.after}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
