import { useEffect, useMemo, useState } from 'react';
import { Check, Info, RotateCcw, ShieldAlert, Sparkles, XCircle } from 'lucide-react';
import { apiFetch } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { getFriendlyErrorMessage } from '../../lib/errors';
import { computeDeterministicRiskScore } from '../../lib/riskScoring';
import {
  BriefContent,
  DeterministicRiskScore,
  RiskAnalysis,
  RiskLevel,
  RiskStatus,
  StructuredBrief,
} from '../../types';
import { Button } from '../ui/Button';

interface RiskAnalysisPanelProps {
  briefId: string;
  briefContent: BriefContent;
  structuredBrief?: StructuredBrief | null;
  initialAnalysis: RiskAnalysis | null | undefined;
  initialScore?: DeterministicRiskScore;
  readOnly?: boolean;
  onUpdated: (analysis: RiskAnalysis, score?: DeterministicRiskScore) => void;
}

const SEVERITY_BADGE: Record<string, string> = {
  high: 'bg-red-500/15 text-red-300 border-red-500/35',
  medium: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
  low: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
};

const TYPE_LABEL: Record<string, string> = {
  scope_conflict: 'Scope Conflict',
  dependency: 'Dependency',
  timeline_concern: 'Timeline Concern',
  budget_concern: 'Budget Concern',
  ambiguity_risk: 'Ambiguity Risk',
};

function getLevelTheme(level: RiskLevel): {
  stroke: string;
  text: string;
  badge: string;
  bar: string;
  border: string;
  bg: string;
} {
  switch (level) {
    case 'VERY_LOW':
    case 'LOW':
      return {
        stroke: '#10B981',
        text: 'text-emerald-400',
        badge: 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300',
        bar: 'bg-emerald-500',
        border: 'border-emerald-500/25',
        bg: 'bg-emerald-500/[0.05]',
      };
    case 'MODERATE':
      return {
        stroke: '#FACC15',
        text: 'text-yellow-300',
        badge: 'border-yellow-500/35 bg-yellow-500/15 text-yellow-300',
        bar: 'bg-yellow-400',
        border: 'border-yellow-500/25',
        bg: 'bg-yellow-500/[0.05]',
      };
    case 'HIGH':
      return {
        stroke: '#FB923C',
        text: 'text-orange-400',
        badge: 'border-orange-500/35 bg-orange-500/15 text-orange-300',
        bar: 'bg-orange-500',
        border: 'border-orange-500/25',
        bg: 'bg-orange-500/[0.06]',
      };
    case 'CRITICAL':
      return {
        stroke: '#EF4444',
        text: 'text-red-400',
        badge: 'border-red-500/35 bg-red-500/15 text-red-300',
        bar: 'bg-red-500',
        border: 'border-red-500/30',
        bg: 'bg-red-500/[0.06]',
      };
  }
}

export function RiskAnalysisPanel({
  briefId,
  briefContent,
  structuredBrief,
  initialAnalysis,
  initialScore,
  readOnly = false,
  onUpdated,
}: RiskAnalysisPanelProps) {
  const { showToast } = useToast();
  const [analysis, setAnalysis] = useState<RiskAnalysis | null>(initialAnalysis ?? null);
  const [backendScore, setBackendScore] = useState<DeterministicRiskScore | undefined>(
    initialScore
  );
  const [running, setRunning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState<'ALL' | RiskStatus>('ALL');

  useEffect(() => {
    setAnalysis(initialAnalysis ?? null);
    setBackendScore(initialScore);
  }, [briefId, initialAnalysis, initialScore]);

  // Always compute deterministic score from current brief + risk state
  const liveScore = useMemo(
    () =>
      computeDeterministicRiskScore({
        content: briefContent,
        structuredBrief,
        riskAnalysis: analysis,
      }),
    [briefContent, structuredBrief, analysis]
  );

  const scoreData = backendScore && !analysis ? backendScore : liveScore;
  const theme = getLevelTheme(scoreData.level);

  const activeDrivers = useMemo(
    () => scoreData.factors.filter((f) => f.points > 0).sort((a, b) => b.points - a.points),
    [scoreData.factors]
  );

  const summaryParagraph = useMemo(() => {
    const baseText = `This project carries a deterministic risk score of ${scoreData.score}/100 (${scoreData.levelLabel} Risk), calculated independently of requirement completeness from unresolved scope gaps, ambiguity, and delivery risk factors.`;
    if (analysis?.overallAssessment) {
      return `${analysis.overallAssessment} ${baseText}`;
    }
    if (activeDrivers.length > 0) {
      const topLabels = activeDrivers
        .slice(0, 3)
        .map((d) => d.label.toLowerCase())
        .join(', ');
      return `${baseText} Primary risk drivers currently stem from ${topLabels}.`;
    }
    return `${baseText} No major unresolved risk drivers are currently flagged.`;
  }, [analysis?.overallAssessment, scoreData.score, scoreData.levelLabel, activeDrivers]);

  async function handleRun() {
    setRunning(true);
    try {
      const res = await apiFetch<{
        riskAnalysis: RiskAnalysis;
        riskScore?: DeterministicRiskScore;
      }>(`/api/briefs/${briefId}/risks/analyze`, { method: 'POST' });
      setAnalysis(res.riskAnalysis);
      setBackendScore(res.riskScore);
      onUpdated(res.riskAnalysis, res.riskScore);
      showToast('Scope and risk check completed.', 'success');
    } catch (err) {
      showToast(getFriendlyErrorMessage(err, 'risk'), 'error');
    } finally {
      setRunning(false);
    }
  }

  async function persistAnalysis(next: RiskAnalysis) {
    setAnalysis(next);
    setSaving(true);
    try {
      const res = await apiFetch<{
        riskAnalysis: RiskAnalysis;
        riskScore?: DeterministicRiskScore;
      }>(`/api/briefs/${briefId}/risks`, {
        method: 'PUT',
        body: JSON.stringify({ riskAnalysis: next }),
      });
      setBackendScore(res.riskScore);
      onUpdated(next, res.riskScore);
    } catch (err) {
      showToast(getFriendlyErrorMessage(err, 'save'), 'error');
    } finally {
      setSaving(false);
    }
  }

  function updateRiskStatus(riskId: string, status: RiskStatus) {
    if (!analysis || readOnly) return;
    persistAnalysis({
      ...analysis,
      risks: analysis.risks.map((r) => (r.id === riskId ? { ...r, status } : r)),
    });
  }

  const visibleRisks = analysis
    ? analysis.risks.filter((r) => filter === 'ALL' || r.status === filter)
    : [];

  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - Math.min(100, Math.max(0, scoreData.score)) / 100);

  return (
    <section
      aria-labelledby="risk-analysis-heading"
      className="rounded-2xl border border-white/10 bg-[#111827] p-6 shadow-lg space-y-6"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/[0.08] pb-4">
        <div>
          <div className="flex items-center gap-2 font-display text-base font-bold text-[#F8FAFC]">
            <ShieldAlert className="h-4 w-4 text-[#22D3EE]" />
            <h2 id="risk-analysis-heading">Project Risk Score &amp; Assessment</h2>
          </div>
          <p className="mt-1 text-xs text-[#94A3B8]">
            Deterministic risk scoring paired with AI-assisted scope and delivery observations.
          </p>
        </div>

        {!readOnly && (
          <Button
            variant="primary"
            size="sm"
            loading={running}
            disabled={saving}
            onClick={handleRun}
          >
            {!running && <Sparkles className="h-3.5 w-3.5" />}
            {running ? 'Analyzing...' : analysis ? 'Re-run Risk Check' : 'Run Risk Check'}
          </Button>
        )}
      </div>

      {/* Prominent Risk Score + Narrative Summary & Factor Bullet Points */}
      <div className={`rounded-2xl border p-5 ${theme.border} ${theme.bg}`}>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Circular Gauge + Value */}
          <div className="lg:col-span-4 flex items-center gap-4">
            <div className="relative flex h-24 w-24 shrink-0 items-center justify-center">
              <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden="true">
                <circle
                  cx="50"
                  cy="50"
                  r={radius}
                  fill="none"
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth="9"
                />
                <circle
                  cx="50"
                  cy="50"
                  r={radius}
                  fill="none"
                  stroke={theme.stroke}
                  strokeWidth="9"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  className="transition-all duration-500"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className={`font-display text-xl font-extrabold tabular-nums ${theme.text}`}>
                  {scoreData.score}
                </span>
                <span className="text-[10px] font-semibold text-[#94A3B8]">/ 100</span>
              </div>
            </div>

            <div className="min-w-0 space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#94A3B8]">
                Overall Risk Score
              </p>
              <p className="font-display text-lg font-bold text-[#F8FAFC] tabular-nums">
                {scoreData.score}/100 —{' '}
                <span className={theme.text}>{scoreData.levelLabel.toUpperCase()} RISK</span>
              </p>
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${theme.badge}`}
              >
                {scoreData.counts.openRisks} open · {scoreData.counts.acknowledgedRisks}{' '}
                acknowledged
              </span>
            </div>
          </div>

          {/* Summary Paragraph & Key Driver Points */}
          <div className="lg:col-span-8 space-y-3 border-t lg:border-t-0 lg:border-l border-white/[0.08] pt-4 lg:pt-0 lg:pl-6">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-[0.1em] text-[#CBD5E1]">
                Risk Summary
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#E2E8F0]">
                {summaryParagraph}
              </p>
            </div>

            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                Key Score Contributors
              </p>
              {activeDrivers.length === 0 ? (
                <p className="mt-1 text-xs text-emerald-300">
                  • All weighted risk categories currently score 0 points.
                </p>
              ) : (
                <ul className="mt-1.5 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-xs text-[#CBD5E1]">
                  {activeDrivers.slice(0, 6).map((factor) => (
                    <li key={factor.key} className="flex items-start gap-2">
                      <span
                        className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${theme.bar}`}
                        aria-hidden="true"
                      />
                      <span>
                        <strong className="text-[#F8FAFC]">{factor.label}</strong> (+{factor.points}/
                        {factor.maxPoints}):{' '}
                        <span className="text-[#94A3B8]">{factor.detail}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>

        {/* Scale Legend */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-3 text-[11px] text-[#94A3B8]">
          <span>
            Scale: <strong className="text-emerald-400">0–20 Very Low</strong> ·{' '}
            <strong className="text-emerald-300">21–40 Low</strong> ·{' '}
            <strong className="text-yellow-300">41–60 Moderate</strong> ·{' '}
            <strong className="text-orange-400">61–80 High</strong> ·{' '}
            <strong className="text-red-400">81–100 Critical</strong>
          </span>
          <span className="text-[#64748B]">
            Missing: {scoreData.counts.missingItems} · Unclear: {scoreData.counts.unclearItems}
          </span>
        </div>
      </div>

      {running && (
        <div className="flex items-center gap-3 rounded-xl border border-[#8B5CF6]/30 bg-[#8B5CF6]/10 p-4 text-xs font-medium text-[#E2E8F0]">
          <progress
            aria-label="Running risk analysis"
            className="zg-spinner shrink-0"
            style={{ width: '16px', height: '16px' }}
          />
          <span>Evaluating scope conflicts, external dependencies, and timeline risks...</span>
        </div>
      )}

      {!analysis && !running ? (
        <div className="rounded-xl border border-dashed border-white/15 bg-[#0D1220] p-7 text-center text-xs text-[#94A3B8]">
          AI risk observations have not been generated for this brief version yet. The numeric
          score above reflects your current missing and unclear requirements.
          {!readOnly && ' Select Run Risk Check for detailed mitigation observations.'}
        </div>
      ) : (
        analysis &&
        !running && (
          <div className="space-y-4">
            {/* Explicit Uncertainty Disclaimer */}
            <div className="flex items-start gap-3 rounded-xl border border-[#22D3EE]/25 bg-[#22D3EE]/[0.07] p-4 text-xs">
              <Info className="h-4 w-4 shrink-0 mt-0.5 text-[#22D3EE]" />
              <div className="space-y-1">
                <p className="font-semibold text-[#F8FAFC]">Decision-Support Disclaimer</p>
                <p className="text-[#CBD5E1] leading-relaxed">{analysis.uncertaintyNote}</p>
              </div>
            </div>

            {/* Status filter */}
            <div className="flex flex-wrap items-center gap-1.5">
              {(['ALL', 'OPEN', 'ACKNOWLEDGED', 'DISMISSED'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setFilter(s)}
                  className={`rounded-lg border px-3 py-1 text-[11px] font-semibold cursor-pointer transition ${
                    filter === s
                      ? 'border-[#8B5CF6]/50 bg-[#8B5CF6]/20 text-[#F8FAFC]'
                      : 'border-white/10 bg-[#0D1220] text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                >
                  {s === 'ALL' ? `All (${analysis.risks.length})` : s}
                </button>
              ))}
            </div>

            <div className="space-y-3">
              {visibleRisks.length === 0 ? (
                <p className="py-4 text-center text-xs italic text-[#64748B]">
                  No risk items match this filter.
                </p>
              ) : (
                visibleRisks.map((risk) => (
                  <article
                    key={risk.id}
                    className={`rounded-xl border p-4 transition ${
                      risk.status === 'DISMISSED'
                        ? 'border-white/[0.06] bg-[#0D1220]/60 opacity-65'
                        : risk.status === 'ACKNOWLEDGED'
                        ? 'border-emerald-500/25 bg-emerald-500/[0.04]'
                        : 'border-white/10 bg-[#0D1220]'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                            SEVERITY_BADGE[risk.severity] || SEVERITY_BADGE.low
                          }`}
                        >
                          {risk.severity} severity
                        </span>
                        <span className="text-[11px] font-semibold text-[#22D3EE]">
                          {TYPE_LABEL[risk.type] || risk.type}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                            risk.status === 'ACKNOWLEDGED'
                              ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                              : risk.status === 'DISMISSED'
                              ? 'border-white/10 bg-white/[0.05] text-[#94A3B8]'
                              : 'border-amber-500/30 bg-amber-500/15 text-amber-300'
                          }`}
                        >
                          {risk.status}
                        </span>
                      </div>

                      {!readOnly && (
                        <div className="flex items-center gap-1.5">
                          {risk.status !== 'ACKNOWLEDGED' && (
                            <button
                              type="button"
                              onClick={() => updateRiskStatus(risk.id, 'ACKNOWLEDGED')}
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/20 transition cursor-pointer"
                            >
                              <Check className="h-3 w-3" /> Acknowledge
                            </button>
                          )}
                          {risk.status !== 'DISMISSED' ? (
                            <button
                              type="button"
                              onClick={() => updateRiskStatus(risk.id, 'DISMISSED')}
                              className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#111827] px-2.5 py-1 text-[11px] font-semibold text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/[0.06] transition cursor-pointer"
                            >
                              <XCircle className="h-3 w-3" /> Dismiss
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => updateRiskStatus(risk.id, 'OPEN')}
                              className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#111827] px-2.5 py-1 text-[11px] font-semibold text-[#CBD5E1] hover:bg-white/[0.06] transition cursor-pointer"
                            >
                              <RotateCcw className="h-3 w-3" /> Restore
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    <h3 className="mt-2.5 font-display text-sm font-bold text-[#F8FAFC]">
                      {risk.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#CBD5E1]">
                      {risk.explanation}
                    </p>

                    <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
                      <div className="rounded-lg border border-white/[0.07] bg-[#111827] px-3.5 py-2.5 text-[#E2E8F0]">
                        <span className="font-semibold text-orange-300">Potential Impact:</span>{' '}
                        {risk.impact ||
                          'May introduce timeline variance, scope rework, or integration blockers if unresolved.'}
                      </div>
                      <div className="rounded-lg border border-white/[0.07] bg-[#111827] px-3.5 py-2.5 text-[#E2E8F0]">
                        <span className="font-semibold text-[#22D3EE]">
                          Recommended Mitigation:
                        </span>{' '}
                        {risk.suggestedAction}
                      </div>
                    </div>

                    {risk.relatedItemIds && risk.relatedItemIds.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#94A3B8]">
                        <span>Related items:</span>
                        {risk.relatedItemIds.map((rid) => (
                          <code
                            key={rid}
                            className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-[#C4B5FD]"
                          >
                            {rid}
                          </code>
                        ))}
                      </div>
                    )}
                  </article>
                ))
              )}
            </div>
          </div>
        )
      )}
    </section>
  );
}
