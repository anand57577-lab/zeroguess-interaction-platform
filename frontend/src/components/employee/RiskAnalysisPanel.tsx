import { useEffect, useState } from 'react';
import { Check, Info, RotateCcw, ShieldAlert, Sparkles, XCircle } from 'lucide-react';
import { apiFetch } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { getFriendlyErrorMessage } from '../../lib/errors';
import { RiskAnalysis, RiskStatus } from '../../types';
import { Button } from '../ui/Button';

interface RiskAnalysisPanelProps {
  briefId: string;
  initialAnalysis: RiskAnalysis | null | undefined;
  onUpdated: (analysis: RiskAnalysis) => void;
}

const SEVERITY_BADGE: Record<string, string> = {
  high: 'bg-red-500/15 text-red-300 border-red-500/35',
  medium: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
  low: 'bg-sky-500/15 text-sky-300 border-sky-500/35',
};

const TYPE_LABEL: Record<string, string> = {
  scope_conflict: 'Scope Conflict',
  dependency: 'Dependency',
  timeline_concern: 'Timeline Concern',
  budget_concern: 'Budget Concern',
  ambiguity_risk: 'Ambiguity Risk',
};

export function RiskAnalysisPanel({
  briefId,
  initialAnalysis,
  onUpdated,
}: RiskAnalysisPanelProps) {
  const { showToast } = useToast();
  const [analysis, setAnalysis] = useState<RiskAnalysis | null>(initialAnalysis ?? null);
  const [running, setRunning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState<'ALL' | RiskStatus>('ALL');

  useEffect(() => {
    setAnalysis(initialAnalysis ?? null);
  }, [briefId, initialAnalysis]);

  async function handleRun() {
    setRunning(true);
    try {
      const res = await apiFetch<{ riskAnalysis: RiskAnalysis }>(
        `/api/briefs/${briefId}/risks/analyze`,
        { method: 'POST' }
      );
      setAnalysis(res.riskAnalysis);
      onUpdated(res.riskAnalysis);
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
      await apiFetch(`/api/briefs/${briefId}/risks`, {
        method: 'PUT',
        body: JSON.stringify({ riskAnalysis: next }),
      });
      onUpdated(next);
    } catch (err) {
      showToast(getFriendlyErrorMessage(err, 'save'), 'error');
    } finally {
      setSaving(false);
    }
  }

  function updateRiskStatus(riskId: string, status: RiskStatus) {
    if (!analysis) return;
    persistAnalysis({
      ...analysis,
      risks: analysis.risks.map((r) => (r.id === riskId ? { ...r, status } : r)),
    });
  }

  const visibleRisks = analysis
    ? analysis.risks.filter((r) => filter === 'ALL' || r.status === filter)
    : [];

  return (
    <section
      aria-labelledby="risk-analysis-heading"
      className="rounded-2xl border border-white/10 bg-[#111827] p-6 shadow-lg"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/[0.08] pb-4">
        <div>
          <div className="flex items-center gap-2 font-display text-base font-bold text-[#F8FAFC]">
            <ShieldAlert className="h-4 w-4 text-[#22D3EE]" />
            <h2 id="risk-analysis-heading">Scope &amp; Risk Analysis</h2>
          </div>
          <p className="mt-1 text-xs text-[#94A3B8]">
            Surfaces potential scope conflicts, dependencies, and tight timelines for human
            evaluation.
          </p>
        </div>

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
      </div>

      {running && (
        <div className="mt-5 flex items-center gap-3 rounded-xl border border-[#8B5CF6]/30 bg-[#8B5CF6]/10 p-4 text-xs font-medium text-[#E2E8F0]">
          <progress
            aria-label="Running risk analysis"
            className="zg-spinner shrink-0"
            style={{ width: '16px', height: '16px' }}
          />
          <span>Evaluating scope conflicts, external dependencies, and timeline risks...</span>
        </div>
      )}

      {!analysis && !running ? (
        <div className="mt-5 rounded-xl border border-dashed border-white/15 bg-[#0D1220] p-8 text-center text-xs text-[#94A3B8]">
          No risk analysis has been run on this version yet. Select{' '}
          <strong className="text-[#F8FAFC]">Run Risk Check</strong> to flag potential delivery
          concerns.
        </div>
      ) : (
        analysis &&
        !running && (
          <div className="mt-5 space-y-5">
            {/* Explicit Uncertainty Disclaimer */}
            <div className="flex items-start gap-3 rounded-xl border border-[#22D3EE]/25 bg-[#22D3EE]/[0.07] p-4 text-xs">
              <Info className="h-4 w-4 shrink-0 mt-0.5 text-[#22D3EE]" />
              <div className="space-y-1">
                <p className="font-semibold text-[#F8FAFC]">{analysis.overallAssessment}</p>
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
                    </div>

                    <h3 className="mt-2.5 font-display text-sm font-bold text-[#F8FAFC]">
                      {risk.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#CBD5E1]">
                      {risk.explanation}
                    </p>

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

                    <div className="mt-3 rounded-lg border border-white/[0.07] bg-[#111827] px-3.5 py-2.5 text-xs text-[#E2E8F0]">
                      <span className="font-semibold text-[#C4B5FD]">Suggested action:</span>{' '}
                      {risk.suggestedAction}
                    </div>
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
