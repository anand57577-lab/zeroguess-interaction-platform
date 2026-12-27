import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Download,
  ExternalLink,
  FileCheck2,
  Inbox,
  Lock,
  MessageSquare,
  MessageSquareWarning,
  Plus,
  Sparkles,
  X,
} from 'lucide-react';
import { apiFetch, downloadAuthenticatedReportPdf } from '../../api/client';
import { Layout, LayoutNotification } from '../../components/Layout';
import { StatusBadge } from '../../components/StatusBadge';
import { AnalysisSkeleton, CardListSkeleton } from '../../components/Skeletons';
import { Button } from '../../components/ui/Button';
import { EmptyState, ErrorState } from '../../components/ui/States';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getFriendlyErrorMessage } from '../../lib/errors';
import { ClientRequestSummary } from '../../types';

const EXAMPLE_PROMPT = 'I want a modern website for my business, quickly';

type ClientViewFilter = 'all' | 'awaiting' | 'approved' | 'active';

export function ClientDashboard() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const isDemoClient = user?.role === 'DEMO_CLIENT';

  const [requests, setRequests] = useState<ClientRequestSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const viewParam = searchParams.get('view');
  const newParam = searchParams.get('new');

  const activeFilter: ClientViewFilter =
    viewParam === 'awaiting'
      ? 'awaiting'
      : viewParam === 'approved'
      ? 'approved'
      : viewParam === 'active'
      ? 'active'
      : 'all';

  const [showForm, setShowForm] = useState(newParam === '1');
  const [title, setTitle] = useState('');
  const [originalText, setOriginalText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setShowForm(newParam === '1');
  }, [newParam]);

  async function loadRequests() {
    setLoadError(null);
    try {
      const data = await apiFetch<{ requests: ClientRequestSummary[] }>('/api/requests');
      setRequests(data.requests);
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

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch<{ request: { id: string } }>('/api/requests', {
        method: 'POST',
        body: JSON.stringify({ title, originalText }),
      });
      showToast('Project request submitted and analyzed.', 'success');
      setTitle('');
      setOriginalText('');
      setShowForm(false);
      navigate(`/client/requests/${res.request.id}`);
    } catch (err) {
      const msg = getFriendlyErrorMessage(err, 'analysis');
      showToast(msg, 'error');
      await loadRequests();
    } finally {
      setSubmitting(false);
    }
  }

  function applyExample() {
    setTitle('Modern business website');
    setOriginalText(EXAMPLE_PROMPT);
  }

  function setFilter(next: ClientViewFilter) {
    const params = new URLSearchParams(searchParams);
    if (next === 'all') {
      params.delete('view');
    } else {
      params.set('view', next);
    }
    params.delete('new');
    setSearchParams(params, { replace: true });
  }

  function toggleForm(open: boolean) {
    setShowForm(open);
    const params = new URLSearchParams(searchParams);
    if (open) {
      params.set('new', '1');
    } else {
      params.delete('new');
    }
    setSearchParams(params, { replace: true });
  }

  const pendingRequests = useMemo(
    () => requests.filter((r) => r.pendingQuestionsCount > 0 || r.status === 'AWAITING_CLIENT'),
    [requests]
  );
  const approvedRequests = useMemo(
    () => requests.filter((r) => r.hasApprovedBrief || r.status === 'APPROVED'),
    [requests]
  );
  const pendingTotal = useMemo(
    () => requests.reduce((sum, r) => sum + r.pendingQuestionsCount, 0),
    [requests]
  );
  const unreadMessagesTotal = useMemo(
    () => requests.reduce((sum, r) => sum + (r.unreadMessagesCount ?? 0), 0),
    [requests]
  );

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return requests.filter((req) => {
      if (activeFilter === 'awaiting') {
        if (req.pendingQuestionsCount === 0 && req.status !== 'AWAITING_CLIENT') return false;
      } else if (activeFilter === 'approved') {
        if (!req.hasApprovedBrief && req.status !== 'APPROVED') return false;
      } else if (activeFilter === 'active') {
        if (req.hasApprovedBrief || req.status === 'APPROVED') return false;
      }

      if (!q) return true;
      return (
        req.title.toLowerCase().includes(q) ||
        req.originalText.toLowerCase().includes(q)
      );
    });
  }, [requests, activeFilter, searchQuery]);

  const notifications: LayoutNotification[] = useMemo(() => {
    const items: LayoutNotification[] = pendingRequests.map((r) => ({
      id: `q-${r.id}`,
      title: r.title,
      subtitle:
        r.pendingQuestionsCount > 0
          ? `${r.pendingQuestionsCount} clarification ${
              r.pendingQuestionsCount === 1 ? 'question' : 'questions'
            } awaiting your answer`
          : 'Awaiting your clarification response',
      to: `/client/requests/${r.id}`,
    }));
    for (const r of requests) {
      if ((r.unreadMessagesCount ?? 0) > 0) {
        items.push({
          id: `msg-${r.id}`,
          title: r.title,
          subtitle: `${r.unreadMessagesCount} unread ${
            r.unreadMessagesCount === 1 ? 'message' : 'messages'
          } from delivery team`,
          to: `/client/requests/${r.id}`,
        });
      }
    }
    return items;
  }, [pendingRequests, requests]);

  return (
    <Layout
      pageTitle="Client Workspace"
      breadcrumbs={[{ label: 'Workspace' }, { label: 'Project Requests' }]}
      searchValue={searchQuery}
      onSearchChange={setSearchQuery}
      searchPlaceholder="Search your requests..."
      notifications={notifications}
      headerActions={
        <Button
          size="sm"
          variant="primary"
          onClick={() => toggleForm(!showForm)}
        >
          <Plus className="h-3.5 w-3.5" />
          New Request
        </Button>
      }
    >
      <div className="space-y-6">
        {/* Welcome / Header Section */}
        <section className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#22D3EE]">
              Client Portal
            </p>
            <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F8FAFC]">
              Welcome back{user?.name ? `, ${user.name.split(' ')[0]}` : ''}
            </h1>
            <p className="mt-1 text-sm text-[#94A3B8]">
              Submit project requirements, respond to clarification questions, and access approved briefs.
            </p>
          </div>
          <Button variant="primary" size="md" onClick={() => toggleForm(!showForm)}>
            {showForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {showForm ? 'Close Form' : 'Create Project Request'}
          </Button>
        </section>

        {/* Shared Demo Account Banner */}
        {isDemoClient && (
          <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 px-4 py-3 text-xs sm:text-sm text-amber-200">
            <strong className="font-semibold text-amber-100">Shared demo account:</strong>{' '}
            Requests and answers entered here are visible to anyone using the demo client or
            employee login. Use fictional information only.
          </div>
        )}

        {/* Real Project Overview Cards */}
        {!loading && requests.length > 0 && (
          <section
            aria-label="Project overview"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
          >
            <div className="rounded-2xl border border-white/10 bg-[#111827] p-5 zg-card-enter">
              <p className="text-xs font-medium text-[#94A3B8]">Total Requests</p>
              <div className="mt-2 flex items-baseline justify-between">
                <span className="font-display text-2xl font-bold text-[#F8FAFC] tabular-nums">
                  {requests.length}
                </span>
                <span className="text-xs text-[#64748B]">Submitted projects</span>
              </div>
            </div>

            <div
              className={`rounded-2xl border p-5 zg-card-enter ${
                pendingTotal > 0
                  ? 'border-amber-500/30 bg-amber-500/[0.06]'
                  : 'border-white/10 bg-[#111827]'
              }`}
            >
              <p className="text-xs font-medium text-[#94A3B8]">Awaiting Your Response</p>
              <div className="mt-2 flex items-baseline justify-between">
                <span
                  className={`font-display text-2xl font-bold tabular-nums ${
                    pendingTotal > 0 ? 'text-amber-300' : 'text-[#F8FAFC]'
                  }`}
                >
                  {pendingTotal}
                </span>
                <span className="text-xs text-[#94A3B8]">
                  {pendingTotal === 1 ? 'Open question' : 'Open questions'}
                </span>
              </div>
            </div>

            <div
              className={`rounded-2xl border p-5 zg-card-enter ${
                unreadMessagesTotal > 0
                  ? 'border-[#22D3EE]/30 bg-[#22D3EE]/[0.06]'
                  : 'border-white/10 bg-[#111827]'
              }`}
            >
              <p className="text-xs font-medium text-[#94A3B8]">Unread Messages</p>
              <div className="mt-2 flex items-baseline justify-between">
                <span
                  className={`font-display text-2xl font-bold tabular-nums ${
                    unreadMessagesTotal > 0 ? 'text-[#22D3EE]' : 'text-[#F8FAFC]'
                  }`}
                >
                  {unreadMessagesTotal}
                </span>
                <span className="text-xs text-[#94A3B8]">From project team</span>
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#111827] p-5 zg-card-enter">
              <p className="text-xs font-medium text-[#94A3B8]">Approved Briefs</p>
              <div className="mt-2 flex items-baseline justify-between">
                <span className="font-display text-2xl font-bold text-emerald-400 tabular-nums">
                  {approvedRequests.length}
                </span>
                <span className="text-xs text-[#64748B]">Ready for export</span>
              </div>
            </div>
          </section>
        )}

        {/* Pending Clarification Responses Callout */}
        {pendingTotal > 0 && (
          <section
            aria-label="Pending clarification questions"
            className="rounded-2xl border border-amber-500/30 bg-[#111827] p-4 sm:p-5 zg-card-enter"
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/15 text-amber-300">
                  <MessageSquareWarning className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-[#F8FAFC]">
                    Clarifications Awaiting Your Response
                  </h2>
                  <p className="mt-0.5 text-xs text-[#94A3B8]">
                    You have <strong className="text-amber-300">{pendingTotal}</strong>{' '}
                    clarification {pendingTotal === 1 ? 'question' : 'questions'} across{' '}
                    {pendingRequests.length}{' '}
                    {pendingRequests.length === 1 ? 'project' : 'projects'}. Responding helps
                    finalize your scope accurately.
                  </p>
                </div>
              </div>
              {pendingRequests[0] && (
                <Link
                  to={`/client/requests/${pendingRequests[0].id}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/35 bg-amber-500/15 px-3.5 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 transition"
                >
                  Answer Now
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>
          </section>
        )}

        {/* New Request Creation Panel */}
        {showForm && (
          <section
            aria-labelledby="new-request-heading"
            className="rounded-2xl border border-[#8B5CF6]/30 bg-[#111827] p-6 shadow-xl zg-card-enter"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.08] pb-4">
              <div>
                <h2
                  id="new-request-heading"
                  className="font-display text-lg font-bold text-[#F8FAFC]"
                >
                  Submit a New Project Request
                </h2>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-[#94A3B8]">
                  <Lock className="h-3.5 w-3.5 text-[#22D3EE]" />
                  Your original request text is stored immutably as the source of truth.
                </p>
              </div>
              <button
                type="button"
                onClick={applyExample}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#8B5CF6]/35 bg-[#8B5CF6]/15 px-3 py-1.5 text-xs font-semibold text-[#C4B5FD] hover:bg-[#8B5CF6]/25 transition cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Use example prompt
              </button>
            </div>

            {submitting ? (
              <div className="mt-5">
                <AnalysisSkeleton message="Submitting request & running ZeroGuess requirement analysis..." />
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                <div>
                  <label
                    htmlFor="req-title"
                    className="block text-xs font-semibold text-[#CBD5E1]"
                  >
                    Project Title
                  </label>
                  <input
                    id="req-title"
                    name="title"
                    type="text"
                    required
                    minLength={3}
                    maxLength={120}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., Modern business website"
                    className="mt-1.5 block w-full h-11 rounded-xl border border-white/10 bg-[#0D1220] px-3.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:border-[#8B5CF6] focus:outline-none transition"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="req-text"
                      className="block text-xs font-semibold text-[#CBD5E1]"
                    >
                      Project Description
                    </label>
                    <span className="text-[11px] text-[#64748B] tabular-nums">
                      {originalText.length} / 5000
                    </span>
                  </div>
                  <textarea
                    id="req-text"
                    name="originalText"
                    required
                    minLength={10}
                    maxLength={5000}
                    rows={5}
                    value={originalText}
                    onChange={(e) => setOriginalText(e.target.value)}
                    placeholder="Describe what you want to build in plain language — goals, pages, timeline, or anything already decided."
                    className="mt-1.5 block w-full rounded-xl border border-white/10 bg-[#0D1220] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:border-[#8B5CF6] focus:outline-none transition"
                  />
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-2">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => toggleForm(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" variant="primary">
                    Submit &amp; Analyze
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </form>
            )}
          </section>
        )}

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-white/10 bg-[#0D1220] p-1">
            {(
              [
                { key: 'all', label: 'All Requests', count: requests.length },
                { key: 'awaiting', label: 'Awaiting Response', count: pendingRequests.length },
                {
                  key: 'active',
                  label: 'In Progress',
                  count: requests.length - approvedRequests.length,
                },
                { key: 'approved', label: 'Approved Briefs', count: approvedRequests.length },
              ] as const
            ).map((tab) => {
              const active = activeFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setFilter(tab.key)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    active
                      ? 'bg-[#161F33] text-[#F8FAFC] border border-white/10 shadow-xs'
                      : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="rounded-full bg-white/[0.06] px-1.5 py-0.5 text-[10px] tabular-nums text-[#CBD5E1]">
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Requests List */}
        <section aria-label="Project requests list">
          {loadError && !loading && (
            <div className="mb-4">
              <ErrorState message={loadError} onRetry={loadRequests} />
            </div>
          )}

          {loading ? (
            <CardListSkeleton count={3} />
          ) : requests.length === 0 ? (
            <EmptyState
              icon={<Inbox className="h-5 w-5" />}
              title="No project requests yet"
              description={
                isDemoClient
                  ? 'The shared demo account uses the seeded sample project request.'
                  : 'Submit your first project idea in plain language to generate a structured scope.'
              }
              action={
                <Button
                  variant="primary"
                  onClick={() => {
                    toggleForm(true);
                    applyExample();
                  }}
                >
                  <Sparkles className="h-4 w-4" />
                  Try Example Request
                </Button>
              }
            />
          ) : filteredRequests.length === 0 ? (
            <EmptyState
              icon={<Inbox className="h-5 w-5" />}
              title="No matching requests"
              description="No project requests match your current filter or search query."
              action={
                <Button
                  variant="secondary"
                  onClick={() => {
                    setSearchQuery('');
                    setFilter('all');
                  }}
                >
                  Clear filters
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-3.5">
              {filteredRequests.map((req) => (
                <div
                  key={req.id}
                  className="group rounded-2xl border border-white/10 bg-[#111827] p-5 transition-all duration-150 hover:border-[#8B5CF6]/45 hover:bg-[#131C30] zg-card-enter"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <Link
                      to={`/client/requests/${req.id}`}
                      className="min-w-0 flex-1 space-y-2 block"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-base font-bold text-[#F8FAFC] group-hover:text-[#22D3EE] transition-colors">
                          {req.title}
                        </h3>
                        <StatusBadge status={req.status} perspective="client" />
                        {req.pendingQuestionsCount > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300 tabular-nums">
                            <MessageSquareWarning className="h-3 w-3" />
                            {req.pendingQuestionsCount} to answer
                          </span>
                        )}
                        {(req.unreadMessagesCount ?? 0) > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#22D3EE]/30 bg-[#22D3EE]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#67E8F9] tabular-nums">
                            <MessageSquare className="h-3 w-3" />
                            {req.unreadMessagesCount} unread
                          </span>
                        )}
                        {req.hasApprovedBrief && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                            <CheckCircle2 className="h-3 w-3" />
                            {req.latestReport
                              ? `Report v${req.latestReport.reportVersion}`
                              : 'Brief Ready'}
                          </span>
                        )}
                      </div>

                      <p className="line-clamp-2 text-sm text-[#94A3B8] leading-relaxed">
                        {req.originalText}
                      </p>

                      {(req.nextStep || req.latestEmployeeUpdate) && (
                        <div className="rounded-xl border border-white/[0.06] bg-[#0D1220] px-3.5 py-2.5 text-xs space-y-1">
                          {req.nextStep && (
                            <p className="text-[#CBD5E1]">
                              <span className="font-semibold text-[#22D3EE]">Next step:</span>{' '}
                              {req.nextStep}
                            </p>
                          )}
                          {req.latestEmployeeUpdate && (
                            <p className="text-[#94A3B8] line-clamp-1">
                              <span className="font-semibold text-[#C4B5FD]">
                                {req.latestEmployeeUpdate.senderName}:
                              </span>{' '}
                              {req.latestEmployeeUpdate.content}
                            </p>
                          )}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#64748B]">
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5" />
                          Submitted {new Date(req.createdAt).toLocaleDateString()}
                        </span>
                        <span>
                          Updated {new Date(req.updatedAt).toLocaleDateString()}
                        </span>
                        {req.latestBriefVersion && (
                          <span className="inline-flex items-center gap-1 text-[#94A3B8] tabular-nums">
                            <FileCheck2 className="h-3.5 w-3.5 text-[#8B5CF6]" />
                            Brief v{req.latestBriefVersion}
                          </span>
                        )}
                      </div>
                    </Link>

                    <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-center">
                      {req.latestReport && req.latestReport.status === 'READY' && (
                        <>
                          <Link
                            to={`/reports/${req.latestReport.id}/preview`}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#161F33] px-3 py-2 text-xs font-semibold text-[#F8FAFC] hover:border-[#22D3EE]/50 transition"
                          >
                            <ExternalLink className="h-3.5 w-3.5 text-[#22D3EE]" />
                            Preview
                          </Link>
                          <button
                            type="button"
                            onClick={() => {
                              void downloadAuthenticatedReportPdf(
                                req.latestReport!.id,
                                req.title
                              ).catch((err) =>
                                showToast(getFriendlyErrorMessage(err, 'load'), 'error')
                              );
                            }}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 transition cursor-pointer"
                          >
                            <Download className="h-3.5 w-3.5" />
                            Download
                          </button>
                        </>
                      )}
                      <Link
                        to={`/client/requests/${req.id}`}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#0D1220] px-3.5 py-2 text-xs font-semibold text-[#F8FAFC] group-hover:border-[#8B5CF6]/40 group-hover:bg-[#161F33] transition"
                      >
                        {req.pendingQuestionsCount > 0
                          ? 'Answer Questions'
                          : 'View Details'}
                        <ArrowRight className="h-3.5 w-3.5 text-[#22D3EE] transition-transform group-hover:translate-x-0.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </Layout>
  );
}
