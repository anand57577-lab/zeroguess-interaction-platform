import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Download,
  ExternalLink,
  Inbox,
  MessageSquare,
  Sparkles,
} from 'lucide-react';
import { apiFetch, downloadAuthenticatedReportPdf } from '../../api/client';
import { Layout, LayoutNotification } from '../../components/Layout';
import { StatusBadge } from '../../components/StatusBadge';
import { CardListSkeleton } from '../../components/Skeletons';
import { Button } from '../../components/ui/Button';
import { EmptyState, ErrorState } from '../../components/ui/States';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getFriendlyErrorMessage } from '../../lib/errors';
import { AdminRequestSummary, RequestStatus } from '../../types';

type EmployeeFilterValue = 'ALL' | 'REANALYZE' | RequestStatus;

const FILTER_TABS: Array<{ value: EmployeeFilterValue; label: string }> = [
  { value: 'ALL', label: 'All Requests' },
  { value: 'ANALYZED', label: 'Analyzed' },
  { value: 'AWAITING_CLIENT', label: 'Awaiting Client' },
  { value: 'UNDER_REVIEW', label: 'Under Review' },
  { value: 'REANALYZE', label: 'Needs Re-analysis' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'ANALYSIS_FAILED', label: 'Needs Retry' },
];

export function EmployeeDashboard() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [requests, setRequests] = useState<AdminRequestSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const statusParam = searchParams.get('status') as RequestStatus | null;
  const viewParam = searchParams.get('view');

  const activeFilter: EmployeeFilterValue =
    viewParam === 'reanalyze'
      ? 'REANALYZE'
      : statusParam &&
        ['ANALYZED', 'AWAITING_CLIENT', 'UNDER_REVIEW', 'APPROVED', 'ANALYSIS_FAILED'].includes(
          statusParam
        )
      ? statusParam
      : 'ALL';

  async function loadRequests() {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await apiFetch<{ requests: AdminRequestSummary[] }>('/api/admin/requests');
      setRequests(res.requests);
    } catch (err) {
      const msg = getFriendlyErrorMessage(err, 'load');
      setLoadError(msg);
      showToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRequests();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function selectFilter(next: EmployeeFilterValue) {
    const params = new URLSearchParams();
    if (next === 'REANALYZE') {
      params.set('view', 'reanalyze');
    } else if (next !== 'ALL') {
      params.set('status', next);
    }
    setSearchParams(params, { replace: true });
  }

  const metrics = useMemo(() => {
    const incoming = requests.filter((r) => r.status === 'ANALYZED' || r.status === 'SUBMITTED').length;
    const awaitingClient = requests.filter((r) => r.status === 'AWAITING_CLIENT').length;
    const needsReanalysis = requests.filter(
      (r) =>
        r.status !== 'APPROVED' &&
        (r.latestBrief?.answeredQuestionsCount ?? 0) > 0
    ).length;
    const readyForApproval = requests.filter(
      (r) => r.status === 'UNDER_REVIEW' || r.latestBrief?.status === 'READY_FOR_REVIEW'
    ).length;
    const approved = requests.filter((r) => r.status === 'APPROVED').length;
    return { incoming, awaitingClient, needsReanalysis, readyForApproval, approved };
  }, [requests]);

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return requests.filter((req) => {
      if (activeFilter === 'REANALYZE') {
        const hasAnswers = (req.latestBrief?.answeredQuestionsCount ?? 0) > 0;
        if (!hasAnswers || req.status === 'APPROVED') return false;
      } else if (activeFilter !== 'ALL') {
        if (req.status !== activeFilter) return false;
      }

      if (!q) return true;
      return (
        req.title.toLowerCase().includes(q) ||
        req.originalText.toLowerCase().includes(q) ||
        req.client.name.toLowerCase().includes(q) ||
        req.client.email.toLowerCase().includes(q)
      );
    });
  }, [requests, activeFilter, searchQuery]);

  const unreadMessagesTotal = useMemo(
    () => requests.reduce((sum, r) => sum + (r.unreadMessagesCount ?? 0), 0),
    [requests]
  );
  const firstUnreadRequest = useMemo(
    () => requests.find((r) => (r.unreadMessagesCount ?? 0) > 0) ?? null,
    [requests]
  );

  const notifications: LayoutNotification[] = useMemo(() => {
    const items: LayoutNotification[] = [];
    for (const r of requests) {
      if (r.status === 'ANALYSIS_FAILED') {
        items.push({
          id: `fail-${r.id}`,
          title: r.title,
          subtitle: 'Initial analysis failed — retry required',
          to: `/employee/requests/${r.id}`,
        });
      } else if (r.status !== 'APPROVED' && (r.latestBrief?.answeredQuestionsCount ?? 0) > 0) {
        items.push({
          id: `ans-${r.id}`,
          title: r.title,
          subtitle: `${r.latestBrief?.answeredQuestionsCount} answered clarification(s) ready for review`,
          to: `/employee/requests/${r.id}`,
        });
      }
      if ((r.unreadMessagesCount ?? 0) > 0) {
        items.push({
          id: `msg-${r.id}`,
          title: r.title,
          subtitle: `${r.unreadMessagesCount} unread client ${
            r.unreadMessagesCount === 1 ? 'message' : 'messages'
          }`,
          to: `/employee/requests/${r.id}#employee-communication`,
        });
      }
    }
    return items;
  }, [requests]);

  return (
    <Layout
      pageTitle="Operations Workspace"
      breadcrumbs={[{ label: 'Operations' }, { label: 'Project Requests' }]}
      searchValue={searchQuery}
      onSearchChange={setSearchQuery}
      searchPlaceholder="Search by project or client..."
      notifications={notifications}
    >
      <div className="space-y-6">
        {/* Header */}
        <section className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#22D3EE]">
              Scope &amp; Requirement Operations
            </p>
            <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F8FAFC]">
              Project Review Queue
            </h1>
            <p className="mt-1 text-sm text-[#94A3B8]">
              Verify extracted requirements against source quotes, resolve ambiguities, and approve
              delivery briefs.
            </p>
          </div>
        </section>

        {user?.role === 'DEMO_EMPLOYEE' && (
          <div className="rounded-xl border border-[#22D3EE]/25 bg-[#22D3EE]/10 px-4 py-3 text-xs sm:text-sm text-cyan-100">
            <strong className="font-semibold">Demo employee session:</strong> Access is scoped to
            fictional sample project requests.
          </div>
        )}

        {unreadMessagesTotal > 0 && firstUnreadRequest && (
          <section
            aria-label="Unread client messages"
            className="rounded-2xl border border-[#8B5CF6]/35 bg-[#111827] p-4 sm:p-5 zg-card-enter"
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#8B5CF6]/35 bg-[#8B5CF6]/15 text-[#C4B5FD]">
                  <MessageSquare className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-[#F8FAFC]">
                    New Client Messages ({unreadMessagesTotal})
                  </h2>
                  <p className="mt-0.5 text-xs text-[#94A3B8]">
                    You have unread message(s) from clients waiting for your reply.
                  </p>
                </div>
              </div>
              <Link
                to={`/employee/requests/${firstUnreadRequest.id}#employee-communication`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#8B5CF6]/40 bg-[#8B5CF6]/20 px-3.5 py-2 text-xs font-semibold text-[#F8FAFC] hover:bg-[#8B5CF6]/30 transition"
              >
                Open Chat
                <ArrowRight className="h-3.5 w-3.5 text-[#22D3EE]" />
              </Link>
            </div>
          </section>
        )}

        {/* Real Operational Overview Strip */}
        {!loading && requests.length > 0 && (
          <section
            aria-label="Queue summary"
            className="grid grid-cols-2 lg:grid-cols-4 gap-3.5"
          >
            <div className="rounded-2xl border border-white/10 bg-[#111827] p-4 sm:p-5 zg-card-enter">
              <p className="text-xs font-medium text-[#94A3B8]">Incoming / Analyzed</p>
              <div className="mt-2 flex items-baseline justify-between">
                <span className="font-display text-2xl font-bold text-[#22D3EE] tabular-nums">
                  {metrics.incoming}
                </span>
                <span className="text-[11px] text-[#64748B]">Initial review</span>
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#111827] p-4 sm:p-5 zg-card-enter">
              <p className="text-xs font-medium text-[#94A3B8]">Awaiting Client</p>
              <div className="mt-2 flex items-baseline justify-between">
                <span className="font-display text-2xl font-bold text-amber-300 tabular-nums">
                  {metrics.awaitingClient}
                </span>
                <span className="text-[11px] text-[#64748B]">Pending answers</span>
              </div>
            </div>

            <div
              className={`rounded-2xl border p-4 sm:p-5 zg-card-enter ${
                metrics.needsReanalysis > 0
                  ? 'border-[#8B5CF6]/35 bg-[#8B5CF6]/[0.08]'
                  : 'border-white/10 bg-[#111827]'
              }`}
            >
              <p className="text-xs font-medium text-[#94A3B8]">Needs Re-analysis / Review</p>
              <div className="mt-2 flex items-baseline justify-between">
                <span className="font-display text-2xl font-bold text-[#C4B5FD] tabular-nums">
                  {metrics.needsReanalysis || metrics.readyForApproval}
                </span>
                <span className="text-[11px] text-[#94A3B8]">
                  {metrics.needsReanalysis > 0 ? 'Answers received' : 'Ready for review'}
                </span>
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#111827] p-4 sm:p-5 zg-card-enter">
              <p className="text-xs font-medium text-[#94A3B8]">Approved Briefs</p>
              <div className="mt-2 flex items-baseline justify-between">
                <span className="font-display text-2xl font-bold text-emerald-400 tabular-nums">
                  {metrics.approved}
                </span>
                <span className="text-[11px] text-[#64748B]">Finalized</span>
              </div>
            </div>
          </section>
        )}

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-white/10 bg-[#0D1220] p-1.5">
          {FILTER_TABS.map((f) => {
            const active = activeFilter === f.value;
            return (
              <button
                key={f.value}
                type="button"
                onClick={() => selectFilter(f.value)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-[#161F33] text-[#F8FAFC] border border-white/10 shadow-xs'
                    : 'text-[#94A3B8] hover:text-[#F8FAFC] border border-transparent'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>

        {/* Requests Table (Desktop) + Cards (Mobile) */}
        <section aria-label="Requests table">
          {loadError && !loading && (
            <div className="mb-4">
              <ErrorState message={loadError} onRetry={loadRequests} />
            </div>
          )}

          {loading ? (
            <CardListSkeleton count={4} />
          ) : filteredRequests.length === 0 ? (
            <EmptyState
              icon={<Inbox className="h-5 w-5" />}
              title="No requests in this view"
              description={
                activeFilter === 'ALL' && !searchQuery
                  ? 'Client project requests will appear here once submitted.'
                  : 'No requests match the selected queue filter or search term.'
              }
              action={
                (activeFilter !== 'ALL' || searchQuery) && (
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setSearchQuery('');
                      selectFilter('ALL');
                    }}
                  >
                    Reset filters
                  </Button>
                )
              }
            />
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden md:block overflow-hidden rounded-2xl border border-white/10 bg-[#111827] shadow-lg">
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-white/[0.08] text-left text-sm">
                    <caption className="visually-hidden">
                      Client project requests and review status
                    </caption>
                    <thead className="bg-[#0D1220] text-[11px] font-semibold uppercase tracking-[0.08em] text-[#94A3B8]">
                      <tr>
                        <th scope="col" className="px-5 py-3.5">
                          Project
                        </th>
                        <th scope="col" className="px-5 py-3.5">
                          Client
                        </th>
                        <th scope="col" className="px-5 py-3.5">
                          Submitted
                        </th>
                        <th scope="col" className="px-5 py-3.5">
                          Status
                        </th>
                        <th scope="col" className="px-5 py-3.5">
                          Completeness &amp; Brief
                        </th>
                        <th scope="col" className="px-5 py-3.5 text-right">
                          Action
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06]">
                      {filteredRequests.map((req) => {
                        const score = req.latestBrief?.completenessScore;
                        const answered = req.latestBrief?.answeredQuestionsCount ?? 0;
                        const needsAttention =
                          req.status === 'ANALYSIS_FAILED' ||
                          (req.status !== 'APPROVED' && answered > 0);

                        return (
                          <tr
                            key={req.id}
                            className="group hover:bg-white/[0.03] transition-colors"
                          >
                            <td className="px-5 py-4 max-w-xs">
                              <div className="flex items-center gap-2">
                                <p className="font-semibold text-[#F8FAFC] truncate">
                                  {req.title}
                                </p>
                                {needsAttention && (
                                  <span
                                    title="Requires attention"
                                    className="inline-flex h-2 w-2 shrink-0 rounded-full bg-[#22D3EE]"
                                  />
                                )}
                                {(req.unreadMessagesCount ?? 0) > 0 && (
                                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#8B5CF6]/35 bg-[#8B5CF6]/15 px-2 py-0.5 text-[10px] font-semibold text-[#C4B5FD] tabular-nums">
                                    <MessageSquare className="h-2.5 w-2.5" />
                                    {req.unreadMessagesCount}
                                  </span>
                                )}
                              </div>
                              <p className="mt-1 line-clamp-1 text-xs text-[#94A3B8]">
                                {req.originalText}
                              </p>
                            </td>

                            <td className="px-5 py-4 whitespace-nowrap">
                              <p className="text-xs font-semibold text-[#E2E8F0]">
                                {req.client.name}
                              </p>
                              <p className="text-[11px] text-[#64748B]">{req.client.email}</p>
                            </td>

                            <td className="px-5 py-4 whitespace-nowrap text-xs text-[#94A3B8] tabular-nums">
                              <div>{new Date(req.createdAt).toLocaleDateString()}</div>
                              <div className="text-[11px] text-[#64748B]">
                                Updated {new Date(req.updatedAt).toLocaleDateString()}
                              </div>
                            </td>

                            <td className="px-5 py-4 whitespace-nowrap">
                              <StatusBadge status={req.status} />
                            </td>

                            <td className="px-5 py-4 whitespace-nowrap text-xs">
                              {req.latestBrief ? (
                                <div className="space-y-1.5 min-w-[140px]">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-semibold text-[#E2E8F0] tabular-nums">
                                      v{req.latestBrief.version}
                                    </span>
                                    {typeof score === 'number' && (
                                      <span className="text-[11px] font-semibold text-[#22D3EE] tabular-nums">
                                        {score}%
                                      </span>
                                    )}
                                  </div>
                                  {typeof score === 'number' && (
                                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                                      <div
                                        className="h-full rounded-full bg-gradient-to-r from-[#8B5CF6] to-[#22D3EE]"
                                        style={{ width: `${Math.min(100, Math.max(0, score))}%` }}
                                      />
                                    </div>
                                  )}
                                  {answered > 0 && req.status !== 'APPROVED' && (
                                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#C4B5FD]">
                                      <Sparkles className="h-3 w-3" />
                                      {answered} answered
                                    </span>
                                  )}
                                </div>
                              ) : req.status === 'ANALYSIS_FAILED' ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-red-300">
                                  <AlertTriangle className="h-3.5 w-3.5" />
                                  Retry needed
                                </span>
                              ) : (
                                <span className="text-[#64748B]">—</span>
                              )}
                            </td>

                            <td className="px-5 py-4 whitespace-nowrap text-right">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                {req.latestReport && req.latestReport.status === 'READY' && (
                                  <>
                                    <Link
                                      to={`/reports/${req.latestReport.id}/preview`}
                                      title="Preview PDF Report"
                                      className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#0D1220] px-2.5 py-1.5 text-xs font-semibold text-[#CBD5E1] hover:border-[#22D3EE]/50 hover:text-[#F8FAFC] transition"
                                    >
                                      <ExternalLink className="h-3 w-3 text-[#22D3EE]" />
                                      Preview
                                    </Link>
                                    <button
                                      type="button"
                                      title="Download PDF Report"
                                      onClick={() => {
                                        void downloadAuthenticatedReportPdf(
                                          req.latestReport!.id,
                                          req.title
                                        ).catch((err) =>
                                          showToast(
                                            getFriendlyErrorMessage(err, 'load'),
                                            'error'
                                          )
                                        );
                                      }}
                                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 transition cursor-pointer"
                                    >
                                      <Download className="h-3 w-3" />
                                      PDF
                                    </button>
                                  </>
                                )}
                                <Link
                                  to={`/employee/requests/${req.id}`}
                                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#161F33] border border-white/10 px-3.5 py-1.5 text-xs font-semibold text-[#F8FAFC] hover:border-[#8B5CF6]/50 hover:bg-[#8B5CF6]/20 transition"
                                >
                                  {req.status === 'APPROVED' ? 'View' : 'Review'}
                                  <ArrowRight className="h-3.5 w-3.5 text-[#22D3EE]" />
                                </Link>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Mobile Card List */}
              <div className="grid grid-cols-1 gap-3 md:hidden">
                {filteredRequests.map((req) => {
                  const score = req.latestBrief?.completenessScore;
                  const answered = req.latestBrief?.answeredQuestionsCount ?? 0;

                  return (
                    <Link
                      key={req.id}
                      to={`/employee/requests/${req.id}`}
                      className="block rounded-2xl border border-white/10 bg-[#111827] p-4 space-y-3 hover:border-[#8B5CF6]/40 transition"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="font-display text-sm font-bold text-[#F8FAFC] truncate">
                            {req.title}
                          </h3>
                          <p className="text-xs text-[#94A3B8]">
                            {req.client.name} · {req.client.email}
                          </p>
                        </div>
                        <StatusBadge status={req.status} />
                      </div>

                      <p className="line-clamp-2 text-xs text-[#94A3B8]">{req.originalText}</p>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5 text-xs">
                        <div className="flex items-center gap-3 text-[#64748B]">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            {new Date(req.createdAt).toLocaleDateString()}
                          </span>
                          {req.latestBrief && (
                            <span className="font-semibold text-[#CBD5E1] tabular-nums">
                              v{req.latestBrief.version}
                              {typeof score === 'number' ? ` · ${score}%` : ''}
                            </span>
                          )}
                          {answered > 0 && req.status !== 'APPROVED' && (
                            <span className="inline-flex items-center gap-1 text-[#C4B5FD]">
                              <CheckCircle2 className="h-3 w-3" />
                              {answered} answered
                            </span>
                          )}
                          {(req.unreadMessagesCount ?? 0) > 0 && (
                            <span className="inline-flex items-center gap-1 text-[#22D3EE] tabular-nums">
                              <MessageSquare className="h-3 w-3" />
                              {req.unreadMessagesCount} unread
                            </span>
                          )}
                        </div>
                        <span className="inline-flex items-center gap-1 font-semibold text-[#22D3EE]">
                          Review <ArrowRight className="h-3.5 w-3.5" />
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </>
          )}
        </section>
      </div>
    </Layout>
  );
}
