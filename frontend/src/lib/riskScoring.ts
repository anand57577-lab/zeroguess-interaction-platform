import {
  BriefContent,
  DeterministicRiskScore,
  RiskAnalysis,
  RiskFactorBreakdown,
  RiskLevel,
  RiskObservation,
  StructuredBrief,
} from '../types';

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

  const coveredItemIds = new Set<string>();
  for (const r of activeRisks) {
    for (const id of r.relatedItemIds ?? []) {
      if (id) coveredItemIds.add(id);
    }
  }

  const unlinkedMissing = missingItems.filter((m) => !coveredItemIds.has(m.id));
  const unlinkedUnclear = unclearItems.filter((u) => !coveredItemIds.has(u.id));

  const highRiskPoints = Math.min(
    26,
    Math.round(
      activeRisks
        .filter((r) => r.severity === 'high')
        .reduce((sum, r) => sum + 13 * statusMultiplier(r.status), 0)
    )
  );

  const medLowPoints = Math.min(
    16,
    Math.round(
      activeRisks
        .filter((r) => r.severity !== 'high')
        .reduce((sum, r) => sum + (r.severity === 'medium' ? 8 : 4) * statusMultiplier(r.status), 0)
    )
  );

  const missingPoints = Math.min(22, Math.round(unlinkedMissing.length * 6.5));
  const unclearPoints = Math.min(16, Math.round(unlinkedUnclear.length * 4.5));

  const scopeConflictPoints = Math.min(
    12,
    Math.round(
      activeRisks
        .filter((r) => r.type === 'scope_conflict')
        .reduce((sum, r) => sum + 8 * statusMultiplier(r.status), 0)
    )
  );

  const depRisks = activeRisks.filter((r) => r.type === 'dependency');
  const depReqGaps = [
    ...unlinkedMissing.filter(
      (m) => m.category === 'integrations' || m.category === 'hosting/maintenance'
    ),
    ...unlinkedUnclear.filter(
      (u) => u.category === 'integrations' || u.category === 'hosting/maintenance'
    ),
  ];
  const dependencyPoints = Math.min(
    10,
    Math.round(
      depRisks.reduce((sum, r) => sum + 7 * statusMultiplier(r.status), 0) +
        (depRisks.length === 0 && depReqGaps.length > 0
          ? Math.min(10, depReqGaps.length * 5)
          : 0)
    )
  );

  const timeRisks = activeRisks.filter((r) => r.type === 'timeline_concern');
  const timeReqGaps = [
    ...unlinkedMissing.filter((m) => m.category === 'timeline'),
    ...unlinkedUnclear.filter((u) => u.category === 'timeline'),
  ];
  const noAgreedDeadlines =
    input.structuredBrief !== null &&
    input.structuredBrief !== undefined &&
    input.structuredBrief.agreedDeadlines.length === 0;
  const timelinePoints = Math.min(
    10,
    Math.round(
      timeRisks.reduce((sum, r) => sum + 7 * statusMultiplier(r.status), 0) +
        (timeRisks.length === 0 && timeReqGaps.length > 0
          ? Math.min(10, timeReqGaps.length * 6)
          : timeRisks.length === 0 && noAgreedDeadlines
          ? 5
          : 0)
    )
  );

  const budgetRisks = activeRisks.filter((r) => r.type === 'budget_concern');
  const budgetReqGaps = [
    ...unlinkedMissing.filter((m) => m.category === 'budget'),
    ...unlinkedUnclear.filter((u) => u.category === 'budget'),
  ];
  const budgetPoints = Math.min(
    10,
    Math.round(
      budgetRisks.reduce((sum, r) => sum + 7 * statusMultiplier(r.status), 0) +
        (budgetRisks.length === 0 && budgetReqGaps.length > 0
          ? Math.min(10, budgetReqGaps.length * 6)
          : 0)
    )
  );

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

  const score = Math.max(0, Math.min(100, factors.reduce((sum, f) => sum + f.points, 0)));
  const { level, levelLabel } = getRiskLevel(score);

  return {
    score,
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
