import { BriefContent } from '../llm/schemas';
import { RiskAnalysis, RiskObservation, StructuredBrief } from '../llm/round3Schemas';

export type RiskLevel = 'VERY_LOW' | 'LOW' | 'MODERATE' | 'HIGH' | 'CRITICAL';

export interface RiskFactorBreakdown {
  key: string;
  label: string;
  points: number;
  maxPoints: number;
  detail: string;
}

export interface DeterministicRiskScore {
  score: number; // 0 - 100
  level: RiskLevel;
  levelLabel: string;
  methodology: string;
  factors: RiskFactorBreakdown[];
  counts: {
    openHighRisks: number;
    openRisks: number;
    acknowledgedRisks: number;
    dismissedRisks: number;
    missingItems: number;
    unclearItems: number;
  };
}

export function getRiskLevel(score: number): { level: RiskLevel; levelLabel: string } {
  if (score <= 20) return { level: 'VERY_LOW', levelLabel: 'Very Low' };
  if (score <= 40) return { level: 'LOW', levelLabel: 'Low' };
  if (score <= 60) return { level: 'MODERATE', levelLabel: 'Moderate' };
  if (score <= 80) return { level: 'HIGH', levelLabel: 'High' };
  return { level: 'CRITICAL', levelLabel: 'Critical' };
}

function statusMultiplier(status: RiskObservation['status']): number {
  if (status === 'DISMISSED') return 0;
  if (status === 'ACKNOWLEDGED') return 0.45;
  return 1;
}

/**
 * Deterministic, transparent, de-duplicated Project Risk Score (0-100).
 *
 * Weights (total capped at 100):
 *  1. Unresolved high-severity risks   (max 26 pts): 13 pts per OPEN high risk, 5.5 pts per ACKNOWLEDGED high risk
 *  2. Other active risk observations   (max 16 pts): 8 pts per OPEN medium, 3.5 per ACKNOWLEDGED medium; 4 pts per OPEN low, 2 per ACKNOWLEDGED low
 *  3. Missing requirements             (max 22 pts): 6.5 pts per unlinked missing item (avoids double-counting items already covered by active risks)
 *  4. Ambiguous requirements           (max 16 pts): 4.5 pts per unlinked unclear item (same de-duplication)
 *  5. Scope conflicts                  (max 12 pts): 8 pts per active scope_conflict risk (weighted by status)
 *  6. Dependency uncertainty           (max 10 pts): active dependency risk OR unlinked integrations/hosting gap OR unresolved dependencies
 *  7. Timeline uncertainty             (max 10 pts): active timeline_concern risk OR timeline gap OR unconfirmed agreedDeadlines
 *  8. Budget uncertainty               (max 10 pts): active budget_concern risk OR budget gap
 *
 * Each underlying requirement ID linked to an active risk observation is excluded
 * from the unlinked Missing/Unclear counts so the same issue is never counted twice.
 */
export function computeDeterministicRiskScore(input: {
  content: BriefContent;
  structuredBrief?: StructuredBrief | null;
  riskAnalysis?: RiskAnalysis | null;
}): DeterministicRiskScore {
  const missingItems = input.content.missing ?? [];
  const unclearItems = input.content.unclear ?? [];
  const risks = input.riskAnalysis?.risks ?? [];

  const activeRisks = risks.filter((r) => r.status !== 'DISMISSED');
  const openRisks = risks.filter((r) => r.status === 'OPEN');
  const openHighRisks = openRisks.filter((r) => r.severity === 'high');
  const acknowledgedRisks = risks.filter((r) => r.status === 'ACKNOWLEDGED');
  const dismissedRisks = risks.filter((r) => r.status === 'DISMISSED');

  // Track requirement IDs already covered by an active risk so we don't double-count
  const coveredItemIds = new Set<string>();
  for (const r of activeRisks) {
    for (const id of r.relatedItemIds ?? []) {
      if (id) coveredItemIds.add(id);
    }
  }

  const unlinkedMissing = missingItems.filter((m) => !coveredItemIds.has(m.id));
  const unlinkedUnclear = unclearItems.filter((u) => !coveredItemIds.has(u.id));

  // 1. Unresolved / active high-severity risks (max 26)
  const highRiskPointsRaw = activeRisks
    .filter((r) => r.severity === 'high')
    .reduce((sum, r) => sum + 13 * statusMultiplier(r.status), 0);
  const highRiskPoints = Math.min(26, Math.round(highRiskPointsRaw));

  // 2. Medium / low active risk observations (max 16)
  const medLowPointsRaw = activeRisks
    .filter((r) => r.severity !== 'high')
    .reduce((sum, r) => {
      const base = r.severity === 'medium' ? 8 : 4;
      return sum + base * statusMultiplier(r.status);
    }, 0);
  const medLowPoints = Math.min(16, Math.round(medLowPointsRaw));

  // 3. Unlinked missing requirements (max 22)
  const missingPoints = Math.min(22, Math.round(unlinkedMissing.length * 6.5));

  // 4. Unlinked ambiguous requirements (max 16)
  const unclearPoints = Math.min(16, Math.round(unlinkedUnclear.length * 4.5));

  // 5. Scope conflicts (max 12)
  const scopeConflictRaw = activeRisks
    .filter((r) => r.type === 'scope_conflict')
    .reduce((sum, r) => sum + 8 * statusMultiplier(r.status), 0);
  const scopeConflictPoints = Math.min(12, Math.round(scopeConflictRaw));

  // 6. Dependency uncertainty (max 10)
  const depRisks = activeRisks.filter((r) => r.type === 'dependency');
  const depReqGaps = [
    ...unlinkedMissing.filter(
      (m) => m.category === 'integrations' || m.category === 'hosting/maintenance'
    ),
    ...unlinkedUnclear.filter(
      (u) => u.category === 'integrations' || u.category === 'hosting/maintenance'
    ),
  ];
  const depPointsRaw =
    depRisks.reduce((sum, r) => sum + 7 * statusMultiplier(r.status), 0) +
    (depRisks.length === 0 && depReqGaps.length > 0 ? Math.min(10, depReqGaps.length * 5) : 0);
  const dependencyPoints = Math.min(10, Math.round(depPointsRaw));

  // 7. Timeline uncertainty (max 10)
  const timeRisks = activeRisks.filter((r) => r.type === 'timeline_concern');
  const timeReqGaps = [
    ...unlinkedMissing.filter((m) => m.category === 'timeline'),
    ...unlinkedUnclear.filter((u) => u.category === 'timeline'),
  ];
  const noAgreedDeadlines =
    input.structuredBrief !== null &&
    input.structuredBrief !== undefined &&
    input.structuredBrief.agreedDeadlines.length === 0;
  const timePointsRaw =
    timeRisks.reduce((sum, r) => sum + 7 * statusMultiplier(r.status), 0) +
    (timeRisks.length === 0 && timeReqGaps.length > 0
      ? Math.min(10, timeReqGaps.length * 6)
      : timeRisks.length === 0 && noAgreedDeadlines
      ? 5
      : 0);
  const timelinePoints = Math.min(10, Math.round(timePointsRaw));

  // 8. Budget uncertainty (max 10)
  const budgetRisks = activeRisks.filter((r) => r.type === 'budget_concern');
  const budgetReqGaps = [
    ...unlinkedMissing.filter((m) => m.category === 'budget'),
    ...unlinkedUnclear.filter((u) => u.category === 'budget'),
  ];
  const budgetPointsRaw =
    budgetRisks.reduce((sum, r) => sum + 7 * statusMultiplier(r.status), 0) +
    (budgetRisks.length === 0 && budgetReqGaps.length > 0
      ? Math.min(10, budgetReqGaps.length * 6)
      : 0);
  const budgetPoints = Math.min(10, Math.round(budgetPointsRaw));

  const factors: RiskFactorBreakdown[] = [
    {
      key: 'high_severity_risks',
      label: 'Unresolved High-Severity Risks',
      points: highRiskPoints,
      maxPoints: 26,
      detail: `${openHighRisks.length} open high-severity risk(s), ${
        acknowledgedRisks.filter((r) => r.severity === 'high').length
      } acknowledged.`,
    },
    {
      key: 'missing_requirements',
      label: 'Missing Requirements',
      points: missingPoints,
      maxPoints: 22,
      detail: `${unlinkedMissing.length} unlinked missing decision(s) out of ${missingItems.length} total.`,
    },
    {
      key: 'ambiguous_requirements',
      label: 'Ambiguous Requirements',
      points: unclearPoints,
      maxPoints: 16,
      detail: `${unlinkedUnclear.length} unlinked unclear item(s) out of ${unclearItems.length} total.`,
    },
    {
      key: 'other_active_risks',
      label: 'Medium & Low Risk Factors',
      points: medLowPoints,
      maxPoints: 16,
      detail: `${activeRisks.filter((r) => r.severity !== 'high').length} active medium/low risk observation(s).`,
    },
    {
      key: 'scope_conflicts',
      label: 'Scope Conflicts',
      points: scopeConflictPoints,
      maxPoints: 12,
      detail: `${activeRisks.filter((r) => r.type === 'scope_conflict').length} active scope conflict risk(s).`,
    },
    {
      key: 'dependency_uncertainty',
      label: 'Dependency Uncertainty',
      points: dependencyPoints,
      maxPoints: 10,
      detail: `${depRisks.length} dependency risk(s), ${depReqGaps.length} unlinked integration/hosting gap(s).`,
    },
    {
      key: 'timeline_uncertainty',
      label: 'Timeline Uncertainty',
      points: timelinePoints,
      maxPoints: 10,
      detail: `${timeRisks.length} timeline risk(s), ${timeReqGaps.length} unlinked timeline gap(s).`,
    },
    {
      key: 'budget_uncertainty',
      label: 'Budget Uncertainty',
      points: budgetPoints,
      maxPoints: 10,
      detail: `${budgetRisks.length} budget risk(s), ${budgetReqGaps.length} unlinked budget gap(s).`,
    },
  ];

  const totalScore = Math.max(
    0,
    Math.min(100, factors.reduce((sum, f) => sum + f.points, 0))
  );
  const { level, levelLabel } = getRiskLevel(totalScore);

  return {
    score: totalScore,
    level,
    levelLabel,
    methodology:
      'Deterministic weighted score (0-100) combining unresolved risks, unlinked missing/unclear requirements, scope conflicts, and dependency/timeline/budget uncertainty without double-counting linked items.',
    factors,
    counts: {
      openHighRisks: openHighRisks.length,
      openRisks: openRisks.length,
      acknowledgedRisks: acknowledgedRisks.length,
      dismissedRisks: dismissedRisks.length,
      missingItems: missingItems.length,
      unclearItems: unclearItems.length,
    },
  };
}
