import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  FileText,
  GitBranchPlus,
  GitCompare,
  Layers,
  MessageSquare,
  RefreshCw,
  Save,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { apiFetch } from '../../api/client';
import { Layout } from '../../components/Layout';
import { StatusBadge } from '../../components/StatusBadge';
import { AnalysisSkeleton, DetailPageSkeleton } from '../../components/Skeletons';
import { ReportAccessCard } from '../../components/ReportAccessCard';
import { ProjectCommunication } from '../../components/ProjectCommunication';
import { ActivityTimeline } from '../../components/ActivityTimeline';
import { SourceQuoteViewer } from '../../components/employee/SourceQuoteViewer';
import { BucketColumns } from '../../components/employee/BucketColumns';
import { QuestionSelector } from '../../components/employee/QuestionSelector';
import { StructuredBriefPanel } from '../../components/employee/StructuredBriefPanel';
import { RiskAnalysisPanel } from '../../components/employee/RiskAnalysisPanel';
import { VersionDiffModal } from '../../components/employee/VersionDiffModal';
import { AiOrb } from '../../components/ui/AiOrb';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { ErrorState } from '../../components/ui/States';
import { computeCompletenessScore } from '../../lib/completeness';
import { computeDeterministicRiskScore } from '../../lib/riskScoring';
import { getFriendlyErrorMessage } from '../../lib/errors';
import { useToast } from '../../context/ToastContext';
import { AdminRequestDetailData, BriefContent, BriefData } from '../../types';

type WorkspaceTab = 'analysis' | 'brief' | 'risks';

export function BriefReviewPage() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const { showToast } = useToast();

  const [request, setRequest] = useState<AdminRequestDetailData | null>(null);
  const [selectedBriefId, setSelectedBriefId] = useState<string | null>(null);
  const [draftContent, setDraftContent] = useState<BriefContent | null>(null);
  const [dirty, setDirty] = useState(false);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('analysis');
  const [activeQuote, setActiveQuote] = useState<string | null>(null);
  const [activeTone, setActiveTone] = useState<'confirmed' | 'unclear' | null>(null);
  const [unreadMessages, setUnreadMessages] = useState(0);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [sendingQuestions, setSendingQuestions] = useState(false);
  const [reanalyzing, setReanalyzing] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [showApproveModal, setShowApproveModal] = useState(false);
  const [approving, setApproving] = useState(false);
  const [showDiffModal, setShowDiffModal] = useState(false);
  const [showNewVersionModal, setShowNewVersionModal] = useState(false);
  const [changeSummary, setChangeSummary] = useState('');
  const [creatingVersion, setCreatingVersion] = useState(false);

  async function handleCreateNewVersion() {
    if (!activeBrief || !draftContent) return;
    if (changeSummary.trim().length < 3) {
      showToast('Please describe what changed in at least 3 characters.', 'error');
      return;
    }
    setCreatingVersion(true);
    try {
      const res = await apiFetch<{ message: string; brief: BriefData }>(
        `/api/briefs/${activeBrief.id}/versions`,
        {
          method: 'POST',
          body: JSON.stringify({
            content: draftContent,
            changeSummary: changeSummary.trim(),
          }),
        }
      );
      showToast(res.message, 'success');
      setShowNewVersionModal(false);
      setChangeSummary('');
      await loadDetail(res.brief.id);
    } catch (err) {
      showToast(getFriendlyErrorMessage(err, 'save'), 'error');
    } finally {
      setCreatingVersion(false);
    }
  }

  async function loadDetail(focusBriefId?: string) {
    if (!id) return;
    setLoadError(null);
    try {
      const res = await apiFetch<{ request: AdminRequestDetailData }>(`/api/admin/requests/${id}`);
      setRequest(res.request);
      setUnreadMessages(res.request.unreadMessagesCount ?? 0);
      const targetBrief =
        (focusBriefId && res.request.briefs.find((b) => b.id === focusBriefId)) ||
        res.request.briefs[0] ||
        null;
      if (targetBrief) {
        setSelectedBriefId(targetBrief.id);
        setDraftContent(targetBrief.content);
        setDirty(false);
      }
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

  useEffect(() => {
    if (!loading && location.hash === '#employee-communication') {
      const el = document.getElementById('employee-communication');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [loading, location.hash]);

  const activeBrief: BriefData | null =
    request?.briefs.find((b) => b.id === selectedBriefId) ?? request?.briefs[0] ?? null;

  const isLatestVersion = activeBrief ? activeBrief.id === request?.briefs[0]?.id : false;
  const isApproved = activeBrief?.status === 'APPROVED';
  const readOnly = isApproved || !isLatestVersion;

  const totalAnsweredCount =
    request?.briefs.reduce(
      (sum, b) => sum + (b.questions?.filter((q) => q.status === 'ANSWERED').length ?? 0),
      0
    ) ?? 0;

  function handleSelectBrief(brief: BriefData) {
    setSelectedBriefId(brief.id);
    setDraftContent(brief.content);
    setDirty(false);
    setActiveQuote(null);
    setActiveTone(null);
  }

  async function handleSave() {
    if (!activeBrief || !draftContent) return;
    setSaving(true);
    try {
      await apiFetch(`/api/briefs/${activeBrief.id}`, {
        method: 'PUT',
        body: JSON.stringify({ content: draftContent }),
      });
      showToast('Brief changes saved.', 'success');
      setDirty(false);
      await loadDetail(activeBrief.id);
    } catch (err) {
      showToast(getFriendlyErrorMessage(err, 'save'), 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleSendQuestions(
    questionIds: string[],
    customQuestions: Array<{ question: string; relatedItemId: string }>
  ) {
    if (!activeBrief) return;
    setSendingQuestions(true);
    try {
      const res = await apiFetch<{ message: string }>(
        `/api/briefs/${activeBrief.id}/questions/send`,
        {
          method: 'POST',
          body: JSON.stringify({ questionIds, customQuestions }),
        }
      );
      showToast(res.message, 'success');
      await loadDetail(activeBrief.id);
    } catch (err) {
      showToast(getFriendlyErrorMessage(err, 'save'), 'error');
    } finally {
      setSendingQuestions(false);
    }
  }

  async function handleReanalyze() {
    if (!activeBrief) return;
    setReanalyzing(true);
    try {
      const res = await apiFetch<{ message: string; brief: BriefData }>(
        `/api/briefs/${activeBrief.id}/reanalyze`,
        { method: 'POST' }
      );
      showToast(res.message, 'success');
      await loadDetail(res.brief.id);
    } catch (err) {
      showToast(getFriendlyErrorMessage(err, 'analysis'), 'error');
    } finally {
      setReanalyzing(false);
    }
  }

  async function handleRetryInitial() {
    if (!request) return;
    setRetrying(true);
    try {
      await apiFetch(`/api/admin/requests/${request.id}/retry-analysis`, { method: 'POST' });
      showToast('Analysis completed successfully.', 'success');
      await loadDetail();
    } catch (err) {
      showToast(getFriendlyErrorMessage(err, 'analysis'), 'error');
    } finally {
      setRetrying(false);
    }
  }

  async function handleApprove() {
    if (!activeBrief) return;
    setApproving(true);
    try {
      await apiFetch(`/api/briefs/${activeBrief.id}/approve`, { method: 'POST' });
      showToast('Brief approved and published to client.', 'success');
      setShowApproveModal(false);
      await loadDetail(activeBrief.id);
    } catch (err) {
      showToast(getFriendlyErrorMessage(err, 'save'), 'error');
    } finally {
      setApproving(false);
    }
  }

  if (loading) {
    return (
      <Layout
        breadcrumbs={[
          { label: 'Operations', to: '/employee' },
          { label: 'Loading Workspace...' },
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
          { label: 'Operations', to: '/employee' },
          { label: 'Unavailable' },
        ]}
      >
        <div className="space-y-4">
          {loadError ? (
            <ErrorState message={loadError} onRetry={() => loadDetail()} />
          ) : (
            <div className="rounded-2xl border border-white/10 bg-[#111827] p-10 text-center">
              <h1 className="font-display text-lg font-bold text-[#F8FAFC]">
                Project request not found
              </h1>
              <Link
                to="/employee"
                className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#22D3EE] hover:underline"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Operations Queue
              </Link>
            </div>
          )}
        </div>
      </Layout>
    );
  }

  const completeness = draftContent ? computeCompletenessScore(draftContent) : null;
  const activeRiskScore =
    activeBrief && draftContent
      ? computeDeterministicRiskScore({
          content: draftContent,
          structuredBrief: activeBrief.structuredBrief,
          riskAnalysis: activeBrief.riskAnalysis,
        })
      : null;
  const visibleReport = activeBrief?.report ?? request.latestReport ?? null;

  return (
    <Layout
      breadcrumbs={[
        { label: 'Operations', to: '/employee' },
        { label: request.title },
      ]}
    >
      <div className="space-y-6">
        <Link
          to="/employee"
          className="no-print inline-flex items-center gap-1.5 text-xs font-semibold text-[#94A3B8] hover:text-[#F8FAFC] transition"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Operations Queue
        </Link>

        {/* Workspace Header Card */}
        <section className="no-print rounded-2xl border border-white/10 bg-[#111827] p-6 shadow-lg">
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <AiOrb size="sm" />
                <h1 className="font-display text-2xl font-bold tracking-tight text-[#F8FAFC]">
                  {request.title}
                </h1>
                <StatusBadge status={request.status} />
                {completeness && (
                  <span className="inline-flex items-center gap-2 rounded-full border border-[#22D3EE]/30 bg-[#22D3EE]/10 px-3 py-0.5 text-xs font-bold text-[#67E8F9] tabular-nums">
                    {completeness.score}% Complete
                  </span>
                )}
                {activeRiskScore && (
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-xs font-bold tabular-nums ${
                      activeRiskScore.level === 'CRITICAL'
                        ? 'border-red-500/35 bg-red-500/15 text-red-300'
                        : activeRiskScore.level === 'HIGH'
                        ? 'border-orange-500/35 bg-orange-500/15 text-orange-300'
                        : activeRiskScore.level === 'MODERATE'
                        ? 'border-yellow-500/35 bg-yellow-500/15 text-yellow-300'
                        : 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300'
                    }`}
                  >
                    Risk {activeRiskScore.score}/100 · {activeRiskScore.levelLabel}
                  </span>
                )}
              </div>

              <p className="mt-2 text-xs text-[#94A3B8]">
                Client:{' '}
                <span className="font-semibold text-[#E2E8F0]">{request.client.name}</span> (
                {request.client.email}) · Submitted{' '}
                {new Date(request.createdAt).toLocaleString()}
              </p>

              {/* Version History Strip */}
              {request.briefs.length > 0 && (
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                    Version History:
                  </span>
                  {request.briefs.map((b, idx) => {
                    const selected = b.id === activeBrief?.id;
                    const isCurrentLatest = idx === 0;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => handleSelectBrief(b)}
                        title={
                          b.changeSummary ||
                          (b.createdAt
                            ? `Created ${new Date(b.createdAt).toLocaleString()}`
                            : undefined)
                        }
                        className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold border cursor-pointer transition tabular-nums ${
                          selected
                            ? 'border-[#8B5CF6] bg-[#8B5CF6]/20 text-[#F8FAFC]'
                            : 'border-white/10 bg-[#0D1220] text-[#94A3B8] hover:border-white/25 hover:text-[#F8FAFC]'
                        }`}
                      >
                        <span>v{b.version}</span>
                        {isCurrentLatest && (
                          <span className="rounded bg-white/10 px-1 py-0.2 text-[9px] uppercase text-[#22D3EE]">
                            Latest
                          </span>
                        )}
                        {b.status === 'APPROVED' && (
                          <span className="rounded bg-emerald-500/20 px-1 py-0.2 text-[9px] uppercase text-emerald-300">
                            Approved
                          </span>
                        )}
                      </button>
                    );
                  })}
                  {request.briefs.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setShowDiffModal(true)}
                      className="ml-1 inline-flex items-center gap-1.5 rounded-lg border border-[#22D3EE]/30 bg-[#22D3EE]/10 px-2.5 py-1 text-xs font-semibold text-[#67E8F9] hover:bg-[#22D3EE]/20 transition cursor-pointer"
                    >
                      <GitCompare className="h-3.5 w-3.5" />
                      Compare Versions
                    </button>
                  )}
                </div>
              )}

              {activeBrief?.changeSummary && (
                <p className="mt-2.5 text-xs text-[#94A3B8]">
                  <span className="font-semibold text-[#CBD5E1]">
                    v{activeBrief.version} note:
                  </span>{' '}
                  {activeBrief.changeSummary}
                  {activeBrief.createdAt
                    ? ` (${new Date(activeBrief.createdAt).toLocaleDateString()})`
                    : ''}
                </p>
              )}
            </div>

            {/* Action Toolbar */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  document
                    .getElementById('employee-communication')
                    ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
              >
                <MessageSquare className="h-3.5 w-3.5 text-[#22D3EE]" />
                <span>Client Chat</span>
                {unreadMessages > 0 && (
                  <span className="rounded-full bg-[#8B5CF6] px-1.5 py-0.2 text-[10px] font-bold text-white tabular-nums">
                    {unreadMessages}
                  </span>
                )}
              </Button>

              {activeBrief && (
                <>
                  {!readOnly && (
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={!dirty}
                      loading={saving}
                      onClick={handleSave}
                    >
                      {!saving && <Save className="h-3.5 w-3.5" />}
                      {saving ? 'Saving...' : dirty ? 'Save Changes' : 'Saved'}
                    </Button>
                  )}

                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setShowNewVersionModal(true)}
                  >
                    <GitBranchPlus className="h-3.5 w-3.5 text-[#22D3EE]" />
                    Save as New Version
                  </Button>

                  {!readOnly && (
                    <>
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={totalAnsweredCount === 0}
                        loading={reanalyzing}
                        title={
                          totalAnsweredCount === 0
                            ? 'Wait for the client to answer clarification questions before re-analyzing'
                            : 'Re-analyze request with client answers to create a new version'
                        }
                        onClick={handleReanalyze}
                      >
                        {!reanalyzing && <Sparkles className="h-3.5 w-3.5 text-[#8B5CF6]" />}
                        {reanalyzing ? 'Re-analyzing...' : 'Re-analyze w/ Answers'}
                      </Button>

                      <Button
                        variant="success"
                        size="sm"
                        onClick={() => setShowApproveModal(true)}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Approve Brief
                      </Button>
                    </>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Summary & Completeness Bar */}
          {draftContent && (
            <div className="mt-5 rounded-xl border border-white/[0.08] bg-[#0D1220] p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#94A3B8]">
                  <span className="rounded-md bg-white/[0.06] px-2 py-0.5 text-[#22D3EE]">
                    {draftContent.projectType}
                  </span>
                  <span>·</span>
                  <span className="tabular-nums">Brief v{activeBrief?.version}</span>
                  {readOnly && !isApproved && (
                    <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-amber-300">
                      Historical version (Read-only)
                    </span>
                  )}
                </div>

                {completeness && (
                  <div className="flex items-center gap-3 text-[11px] text-[#94A3B8] tabular-nums">
                    <span className="text-emerald-400">
                      {completeness.confirmed} confirmed
                    </span>
                    <span className="text-amber-300">{completeness.unclear} unclear</span>
                    <span className="text-orange-300">{completeness.missing} missing</span>
                  </div>
                )}
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[#E2E8F0]">
                {draftContent.projectSummary}
              </p>
            </div>
          )}
        </section>

        {/* Analysis Failed Recovery */}
        {request.status === 'ANALYSIS_FAILED' && (
          <div className="no-print">
            {retrying ? (
              <AnalysisSkeleton message="Retrying initial requirement analysis..." />
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-red-500/30 bg-red-500/10 p-5">
                <div className="flex items-start gap-3 text-sm">
                  <AlertTriangle className="h-5 w-5 shrink-0 text-red-400 mt-0.5" />
                  <div>
                    <p className="font-semibold text-[#F8FAFC]">
                      AI analysis is temporarily unavailable
                    </p>
                    <p className="text-xs text-red-200/90 mt-0.5">
                      The original client request is safely preserved. Retry analysis to generate
                      the 3-bucket breakdown.
                    </p>
                  </div>
                </div>
                <Button variant="danger" size="sm" onClick={handleRetryInitial}>
                  <RefreshCw className="h-3.5 w-3.5" />
                  Retry Analysis
                </Button>
              </div>
            )}
          </div>
        )}

        {/* Re-analyzing Skeleton */}
        {reanalyzing && (
          <AnalysisSkeleton message="Re-analyzing original request with client answers..." />
        )}

        {/* Compact Approved Report Card (No inline report contents) */}
        {visibleReport && (
          <ReportAccessCard
            report={visibleReport}
            projectTitle={request.title}
            perspective="employee"
            onRetried={(updated) => {
              setRequest((prev) =>
                prev
                  ? {
                      ...prev,
                      latestReport:
                        prev.latestReport?.id === updated.id ? updated : prev.latestReport,
                      briefs: prev.briefs.map((b) =>
                        b.id === updated.briefId ? { ...b, report: updated } : b
                      ),
                    }
                  : prev
              );
            }}
          />
        )}

        {/* Workspace Sub-navigation Tabs */}
        {activeBrief && !reanalyzing && (
          <>
            <div
              role="tablist"
              aria-label="Workspace views"
              className="no-print flex flex-wrap items-center gap-1.5 rounded-xl border border-white/10 bg-[#0D1220] p-1.5"
            >
              {(
                [
                  {
                    id: 'analysis' as WorkspaceTab,
                    label: 'Requirement Analysis',
                    icon: Layers,
                  },
                  {
                    id: 'brief' as WorkspaceTab,
                    label: 'Structured Brief Editor',
                    icon: FileText,
                  },
                  {
                    id: 'risks' as WorkspaceTab,
                    label: 'Risk Analysis',
                    icon: ShieldAlert,
                    count: activeRiskScore ? activeRiskScore.score : activeBrief.riskAnalysis?.risks.length,
                  },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    role="tab"
                    type="button"
                    aria-selected={active}
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
                      active
                        ? 'bg-[#161F33] text-[#F8FAFC] border border-white/10 shadow-xs'
                        : 'text-[#94A3B8] hover:text-[#F8FAFC] border border-transparent'
                    }`}
                  >
                    <Icon
                      className={`h-3.5 w-3.5 ${active ? 'text-[#22D3EE]' : 'text-[#64748B]'}`}
                    />
                    <span>{tab.label}</span>
                    {'count' in tab && typeof tab.count === 'number' && (
                      <span className="rounded-full bg-white/[0.08] px-1.5 py-0.5 text-[10px] tabular-nums">
                        {tab.id === 'risks' && activeRiskScore ? `${tab.count}/100` : tab.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Tab 1: Requirement Analysis Workspace (Compact Source of Truth + 3 Horizontal Lanes) */}
            {draftContent && (
              <div
                role="tabpanel"
                hidden={activeTab !== 'analysis'}
                className={
                  activeTab === 'analysis' ? 'zg-page-enter space-y-5 min-w-0' : 'hidden'
                }
              >
                <SourceQuoteViewer
                  originalText={request.originalText}
                  activeQuote={activeQuote}
                  activeTone={activeTone}
                />

                <BucketColumns
                  content={draftContent}
                  readOnly={readOnly}
                  onChange={(updated) => {
                    setDraftContent(updated);
                    setDirty(true);
                  }}
                  onSelectQuote={(quote, tone) => {
                    setActiveQuote(quote);
                    setActiveTone(tone);
                  }}
                />

                <QuestionSelector
                  questions={activeBrief.questions ?? []}
                  readOnly={readOnly}
                  sending={sendingQuestions}
                  onSend={handleSendQuestions}
                />
              </div>
            )}

            {/* Tab 2: Light Professional Brief Editor */}
            <div
              role="tabpanel"
              hidden={activeTab !== 'brief'}
              className={activeTab === 'brief' ? 'zg-page-enter' : 'hidden'}
            >
              <StructuredBriefPanel
                briefId={activeBrief.id}
                initialBrief={activeBrief.structuredBrief}
                readOnly={readOnly}
                onUpdated={(sb) =>
                  setRequest((prev) =>
                    prev
                      ? {
                          ...prev,
                          briefs: prev.briefs.map((b) =>
                            b.id === activeBrief.id ? { ...b, structuredBrief: sb } : b
                          ),
                        }
                      : prev
                  )
                }
              />
            </div>

            {/* Tab 3: Risk Analysis */}
            <div
              role="tabpanel"
              hidden={activeTab !== 'risks'}
              className={activeTab === 'risks' ? 'zg-page-enter' : 'hidden'}
            >
              <RiskAnalysisPanel
                briefId={activeBrief.id}
                briefContent={draftContent ?? activeBrief.content}
                structuredBrief={activeBrief.structuredBrief}
                initialAnalysis={activeBrief.riskAnalysis}
                initialScore={activeBrief.riskScore}
                readOnly={readOnly}
                onUpdated={(ra, rs) =>
                  setRequest((prev) =>
                    prev
                      ? {
                          ...prev,
                          briefs: prev.briefs.map((b) =>
                            b.id === activeBrief.id
                              ? { ...b, riskAnalysis: ra, riskScore: rs ?? b.riskScore }
                              : b
                          ),
                        }
                      : prev
                  )
                }
              />
            </div>
          </>
        )}

        {/* Always-Visible Client Communication & Project Activity Timeline */}
        <div className="no-print grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7">
            <ProjectCommunication
              id="employee-communication"
              requestId={request.id}
              perspective="employee"
              counterpartName={request.client.name}
              onUnreadChange={(count) => setUnreadMessages(count)}
            />
          </div>
          <div className="lg:col-span-5">
            <ActivityTimeline activities={request.activities ?? []} />
          </div>
        </div>
      </div>

      {/* Version Diff Modal */}
      {showDiffModal && request && (
        <VersionDiffModal
          requestId={request.id}
          briefs={request.briefs}
          onClose={() => setShowDiffModal(false)}
        />
      )}

      {/* Save as New Version Modal */}
      {activeBrief && (
        <Modal
          open={showNewVersionModal}
          onClose={() => setShowNewVersionModal(false)}
          title={`Save as New Version (v${(request.briefs[0]?.version ?? activeBrief.version) + 1})`}
          subtitle={`Retains v${activeBrief.version} in history and records your revision summary.`}
          icon={<GitBranchPlus className="h-5 w-5 text-[#22D3EE]" />}
          maxWidthClass="max-w-md"
        >
          <div className="p-6 space-y-4">
            <div>
              <label
                htmlFor="version-change-summary"
                className="block text-xs font-semibold text-[#CBD5E1]"
              >
                Change Summary
              </label>
              <textarea
                id="version-change-summary"
                rows={3}
                autoFocus
                value={changeSummary}
                onChange={(e) => setChangeSummary(e.target.value)}
                placeholder="Briefly describe what changed (e.g., Clarified payment gateway scope after client call)..."
                className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#0D1220] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:border-[#8B5CF6] focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setShowNewVersionModal(false)}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                loading={creatingVersion}
                onClick={handleCreateNewVersion}
              >
                {creatingVersion ? 'Saving...' : 'Create Version'}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Approve Confirmation Modal */}
      {activeBrief && (
        <Modal
          open={showApproveModal}
          onClose={() => setShowApproveModal(false)}
          title={`Approve Brief v${activeBrief.version}?`}
          subtitle="Approved briefs become immutable and immediately available to the client."
          icon={<CheckCircle2 className="h-5 w-5 text-emerald-400" />}
          maxWidthClass="max-w-md"
        >
          <div className="p-6 space-y-4">
            <p className="text-sm leading-relaxed text-[#CBD5E1]">
              Once approved, v{activeBrief.version} is locked as read-only and published to the
              client as the final, printable project brief.
            </p>
            {dirty && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                You have unsaved edits in Requirement Analysis. Save your changes before approving
                if you want them included.
              </div>
            )}
            <div className="flex justify-end gap-2">
              <Button
                variant="secondary"
                size="sm"
                autoFocus
                onClick={() => setShowApproveModal(false)}
              >
                Cancel
              </Button>
              <Button
                variant="success"
                size="sm"
                loading={approving}
                onClick={handleApprove}
              >
                {approving ? 'Approving...' : 'Confirm & Approve'}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </Layout>
  );
}
