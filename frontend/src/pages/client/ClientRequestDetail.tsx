import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Lock,
  MessageSquare,
  RefreshCw,
  Send,
} from 'lucide-react';
import { apiFetch } from '../../api/client';
import { Layout, LayoutNotification } from '../../components/Layout';
import { StatusBadge } from '../../components/StatusBadge';
import { ReportAccessCard } from '../../components/ReportAccessCard';
import { ProjectCommunication } from '../../components/ProjectCommunication';
import { ActivityTimeline } from '../../components/ActivityTimeline';
import { AnalysisSkeleton, DetailPageSkeleton } from '../../components/Skeletons';
import { Button } from '../../components/ui/Button';
import { ErrorState } from '../../components/ui/States';
import { useToast } from '../../context/ToastContext';
import { getFriendlyErrorMessage } from '../../lib/errors';
import { ClientRequestDetailData } from '../../types';

const STATUS_STEPS = [
  { key: 'SUBMITTED', label: 'Submitted' },
  { key: 'ANALYZED', label: 'Processing' },
  { key: 'AWAITING_CLIENT', label: 'Awaiting Response' },
  { key: 'UNDER_REVIEW', label: 'Under Review' },
  { key: 'APPROVED', label: 'Approved' },
];

export function ClientRequestDetail() {
  const { id } = useParams<{ id: string }>();
  const { showToast } = useToast();

  const [request, setRequest] = useState<ClientRequestDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [unreadMessages, setUnreadMessages] = useState(0);

  async function loadDetail() {
    if (!id) return;
    setLoadError(null);
    try {
      const res = await apiFetch<{ request: ClientRequestDetailData }>(`/api/requests/${id}`);
      setRequest(res.request);
      setUnreadMessages(res.request.unreadMessagesCount ?? 0);
    } catch (err) {
      const msg = getFriendlyErrorMessage(err, 'load');
      setLoadError(msg);
      showToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDetail();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function handleAnswer(e: FormEvent, questionId: string) {
    e.preventDefault();
    const answerText = (answers[questionId] || '').trim();
    if (answerText.length < 2) {
      showToast('Please enter a clear answer before submitting.', 'error');
      return;
    }

    setSubmittingId(questionId);
    try {
      await apiFetch(`/api/questions/${questionId}/answer`, {
        method: 'POST',
        body: JSON.stringify({ answerText }),
      });
      showToast('Your response has been saved.', 'success');
      setAnswers((prev) => ({ ...prev, [questionId]: '' }));
      await loadDetail();
    } catch (err) {
      showToast(getFriendlyErrorMessage(err, 'save'), 'error');
    } finally {
      setSubmittingId(null);
    }
  }

  async function handleRetryAnalysis() {
    if (!id) return;
    setRetrying(true);
    try {
      await apiFetch(`/api/requests/${id}/retry-analysis`, { method: 'POST' });
      showToast('Analysis completed successfully.', 'success');
      await loadDetail();
    } catch (err) {
      showToast(getFriendlyErrorMessage(err, 'analysis'), 'error');
    } finally {
      setRetrying(false);
    }
  }

  const pendingQuestions = useMemo(
    () => request?.questions.filter((q) => q.status === 'PENDING') ?? [],
    [request]
  );
  const answeredQuestions = useMemo(
    () => request?.questions.filter((q) => q.status === 'ANSWERED') ?? [],
    [request]
  );

  const notifications: LayoutNotification[] = useMemo(
    () =>
      request
        ? pendingQuestions.map((q) => ({
            id: q.id,
            title: request.title,
            subtitle: q.question,
            to: `/client/requests/${request.id}`,
          }))
        : [],
    [request, pendingQuestions]
  );

  if (loading) {
    return (
      <Layout
        breadcrumbs={[
          { label: 'Project Requests', to: '/client' },
          { label: 'Loading...' },
        ]}
      >
        <DetailPageSkeleton />
      </Layout>
    );
  }

  if (!request) {
    return (
      <Layout
        breadcrumbs={[
          { label: 'Project Requests', to: '/client' },
          { label: 'Unavailable' },
        ]}
      >
        <div className="space-y-4">
          {loadError ? (
            <ErrorState message={loadError} onRetry={loadDetail} />
          ) : (
            <div className="rounded-2xl border border-white/10 bg-[#111827] p-10 text-center">
              <h1 className="font-display text-lg font-bold text-[#F8FAFC]">
                Project request not found
              </h1>
              <p className="mt-1 text-sm text-[#94A3B8]">
                This request may have been removed or you may not have access to view it.
              </p>
              <Link
                to="/client"
                className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#22D3EE] hover:underline"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Project Requests
              </Link>
            </div>
          )}
        </div>
      </Layout>
    );
  }

  const currentStepIdx = STATUS_STEPS.findIndex((s) => s.key === request.status);

  return (
    <Layout
      breadcrumbs={[
        { label: 'Project Requests', to: '/client' },
        { label: request.title },
      ]}
      notifications={notifications}
    >
      <div className="space-y-6">
        <Link
          to="/client"
          className="no-print inline-flex items-center gap-1.5 text-xs font-semibold text-[#94A3B8] hover:text-[#F8FAFC] transition"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Project Requests
        </Link>

        {/* Header & Progress */}
        <section className="no-print rounded-2xl border border-white/10 bg-[#111827] p-6 shadow-lg">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-display text-2xl font-bold tracking-tight text-[#F8FAFC]">
                  {request.title}
                </h1>
                <StatusBadge status={request.status} perspective="client" />
              </div>
              <p className="mt-1.5 flex items-center gap-1.5 text-xs text-[#94A3B8]">
                <Calendar className="h-3.5 w-3.5 text-[#64748B]" />
                Submitted {new Date(request.createdAt).toLocaleString()}
              </p>
            </div>
          </div>

          {/* Workflow Stepper */}
          {request.status !== 'ANALYSIS_FAILED' && (
            <div className="mt-6 grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {STATUS_STEPS.map((step, idx) => {
                const completed = idx <= currentStepIdx;
                const current = idx === currentStepIdx;
                return (
                  <div key={step.key} className="flex flex-col gap-1.5">
                    <div
                      className={`h-1.5 rounded-full transition-colors ${
                        completed
                          ? 'bg-gradient-to-r from-[#8B5CF6] to-[#22D3EE]'
                          : 'bg-white/[0.08]'
                      }`}
                    />
                    <span
                      className={`text-[11px] font-semibold ${
                        current
                          ? 'text-[#22D3EE]'
                          : completed
                          ? 'text-[#CBD5E1]'
                          : 'text-[#64748B]'
                      }`}
                    >
                      {step.label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {/* Client Project Status Transparency */}
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 border-t border-white/[0.08] pt-5">
            <div className="rounded-xl border border-white/[0.07] bg-[#0D1220] p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                Current Status
              </p>
              <div className="mt-1.5 flex items-center gap-2">
                <StatusBadge status={request.status} perspective="client" />
              </div>
              <p className="mt-1.5 text-[11px] text-[#94A3B8]">
                Last updated {new Date(request.updatedAt).toLocaleString()}
              </p>
            </div>

            <div className="rounded-xl border border-white/[0.07] bg-[#0D1220] p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                Pending Client Action
              </p>
              <p className="mt-1.5 text-xs font-semibold text-[#F8FAFC]">
                {request.status === 'ANALYSIS_FAILED'
                  ? 'Retry analysis required'
                  : pendingQuestions.length > 0
                  ? `${pendingQuestions.length} clarification ${
                      pendingQuestions.length === 1 ? 'question' : 'questions'
                    } to answer`
                  : unreadMessages > 0
                  ? `${unreadMessages} unread message${unreadMessages === 1 ? '' : 's'}`
                  : 'No action needed right now'}
              </p>
            </div>

            <div className="rounded-xl border border-white/[0.07] bg-[#0D1220] p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                Next Step
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#CBD5E1]">
                {request.nextStep ||
                  (pendingQuestions.length > 0
                    ? 'Answer the clarification questions below to finalize your brief.'
                    : request.approvedBrief
                    ? 'Your approved brief is ready to download or print.'
                    : 'Project manager review is underway.')}
              </p>
            </div>

            <div className="rounded-xl border border-white/[0.07] bg-[#0D1220] p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                Latest Team Update
              </p>
              {request.latestEmployeeUpdate ? (
                <div className="mt-1.5 space-y-1">
                  <p className="text-xs text-[#E2E8F0] line-clamp-2">
                    {request.latestEmployeeUpdate.content}
                  </p>
                  <p className="text-[10px] text-[#64748B]">
                    {request.latestEmployeeUpdate.senderName} ·{' '}
                    {new Date(request.latestEmployeeUpdate.createdAt).toLocaleDateString()}
                  </p>
                </div>
              ) : (
                <p className="mt-1.5 text-xs text-[#64748B]">
                  No direct message updates yet.
                </p>
              )}
            </div>
          </div>

          {/* Analysis Unavailable Recovery */}
          {request.status === 'ANALYSIS_FAILED' && (
            <div className="mt-6">
              {retrying ? (
                <AnalysisSkeleton message="Retrying requirement analysis..." />
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-red-500/30 bg-red-500/10 p-4">
                  <div className="flex items-start gap-3 text-sm">
                    <AlertTriangle className="h-5 w-5 shrink-0 text-red-400 mt-0.5" />
                    <div>
                      <p className="font-semibold text-[#F8FAFC]">
                        AI analysis is temporarily unavailable
                      </p>
                      <p className="text-xs text-red-200/90 mt-0.5">
                        Your original project request has been saved safely. Retry analysis when
                        you’re ready.
                      </p>
                    </div>
                  </div>
                  <Button variant="danger" size="sm" onClick={handleRetryAnalysis}>
                    <RefreshCw className="h-3.5 w-3.5" />
                    Retry Analysis
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* Immutable Original Request */}
          <div className="mt-6 border-t border-white/[0.08] pt-5">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#94A3B8]">
              <Lock className="h-3.5 w-3.5 text-[#22D3EE]" />
              Original Request (Immutable)
            </div>
            <p className="mt-2.5 rounded-xl border border-white/[0.07] bg-[#0D1220] p-4 text-sm leading-relaxed text-[#CBD5E1] whitespace-pre-wrap">
              {request.originalText}
            </p>
          </div>
        </section>

        {/* Approved PDF Report Access Card (Compact — opens dedicated Preview / Download) */}
        {request.latestReport && (
          <div className="space-y-3">
            <ReportAccessCard
              report={request.latestReport}
              projectTitle={request.title}
              perspective="client"
            />
            {request.reports && request.reports.length > 1 && (
              <div className="rounded-xl border border-white/[0.08] bg-[#111827] px-4 py-3 text-xs">
                <span className="font-semibold text-[#94A3B8]">
                  Previous Approved Report Versions:{' '}
                </span>
                <span className="inline-flex flex-wrap gap-2 ml-1">
                  {request.reports.slice(1).map((r) => (
                    <Link
                      key={r.id}
                      to={`/reports/${r.id}/preview`}
                      className="rounded-md border border-white/10 bg-[#0D1220] px-2 py-0.5 font-semibold text-[#22D3EE] hover:border-[#22D3EE]/50 transition"
                    >
                      v{r.reportVersion} ({new Date(r.approvedAt).toLocaleDateString()})
                    </Link>
                  ))}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Pending Clarification Questions */}
        {pendingQuestions.length > 0 && (
          <section
            aria-labelledby="pending-questions-heading"
            className="no-print rounded-2xl border border-amber-500/30 bg-[#111827] p-6 shadow-lg"
          >
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-500/30 bg-amber-500/15 text-amber-300">
                <MessageSquare className="h-4 w-4" />
              </span>
              <div>
                <h2
                  id="pending-questions-heading"
                  className="font-display text-base font-bold text-[#F8FAFC]"
                >
                  Pending Clarification Questions ({pendingQuestions.length})
                </h2>
                <p className="text-xs text-[#94A3B8]">
                  Your delivery lead needs these details to finalize your brief without guesswork.
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-4">
              {pendingQuestions.map((q, index) => (
                <form
                  key={q.id}
                  onSubmit={(e) => handleAnswer(e, q.id)}
                  className="rounded-xl border border-white/10 bg-[#0D1220] p-4 sm:p-5"
                >
                  <label
                    htmlFor={`answer-${q.id}`}
                    className="block text-sm font-semibold text-[#F8FAFC]"
                  >
                    <span className="mr-2 text-xs font-bold text-amber-300 tabular-nums">
                      Q{index + 1}.
                    </span>
                    {q.question}
                  </label>
                  <textarea
                    id={`answer-${q.id}`}
                    name={`answer-${q.id}`}
                    rows={3}
                    required
                    value={answers[q.id] || ''}
                    onChange={(e) =>
                      setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                    }
                    placeholder="Provide a clear, specific answer..."
                    className="mt-3 block w-full rounded-xl border border-white/10 bg-[#111827] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:border-[#8B5CF6] focus:outline-none transition"
                  />
                  <div className="mt-3 flex justify-end">
                    <Button
                      type="submit"
                      variant="primary"
                      size="sm"
                      loading={submittingId === q.id}
                    >
                      {!submittingId && <Send className="h-3.5 w-3.5" />}
                      {submittingId === q.id ? 'Submitting...' : 'Submit Answer'}
                    </Button>
                  </div>
                </form>
              ))}
            </div>
          </section>
        )}

        {/* Waiting Status Banner */}
        {!request.approvedBrief &&
          pendingQuestions.length === 0 &&
          request.status !== 'ANALYSIS_FAILED' && (
            <div className="no-print flex items-start sm:items-center gap-3.5 rounded-2xl border border-white/10 bg-[#111827] p-5 text-sm text-[#CBD5E1]">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#22D3EE]/25 bg-[#22D3EE]/10 text-[#22D3EE]">
                <Clock className="h-4 w-4" />
              </span>
              <span>
                Your project manager is reviewing the structured requirements. You’ll see
                clarification questions here if anything needs confirmation, or your finalized brief
                once approved.
              </span>
            </div>
          )}

        {/* Answered Questions History */}
        {answeredQuestions.length > 0 && (
          <section
            aria-labelledby="answered-questions-heading"
            className="no-print rounded-2xl border border-white/10 bg-[#111827] p-6"
          >
            <div className="flex items-center gap-2 text-sm font-bold text-[#F8FAFC]">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              <h2 id="answered-questions-heading">
                Answered Clarifications ({answeredQuestions.length})
              </h2>
            </div>
            <div className="mt-4 space-y-3">
              {answeredQuestions.map((q) => (
                <div
                  key={q.id}
                  className="rounded-xl border border-white/[0.08] bg-[#0D1220] p-4"
                >
                  <p className="text-sm font-semibold text-[#F8FAFC]">{q.question}</p>
                  {q.response && (
                    <div className="mt-2.5 rounded-lg border border-emerald-500/20 bg-emerald-500/[0.06] px-3.5 py-2.5 text-sm text-[#E2E8F0]">
                      {q.response.answerText}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Client-Employee Communication & Project Activity (Kept Separate) */}
        <div className="no-print grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7">
            <ProjectCommunication
              id="client-communication"
              requestId={request.id}
              perspective="client"
              onUnreadChange={(count) => setUnreadMessages(count)}
            />
          </div>
          <div className="lg:col-span-5">
            <ActivityTimeline activities={request.activities ?? []} />
          </div>
        </div>
      </div>
    </Layout>
  );
}
