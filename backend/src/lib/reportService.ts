import { BriefStatus, ReportStatus } from '@prisma/client';
import { prisma } from './prisma';
import { computeCompletenessScore } from './completeness';
import { generateProjectReportPdf } from './pdfReportGenerator';
import { computeDeterministicRiskScore } from './riskScoring';
import { BriefContent } from '../llm/schemas';
import { RiskAnalysis, StructuredBrief } from '../llm/round3Schemas';

export interface ApprovedReportMetadata {
  id: string;
  requestId: string;
  briefId: string;
  reportVersion: number;
  title: string;
  status: ReportStatus;
  riskScore: number;
  riskLevel: string;
  completenessScore: number;
  errorMessage: string | null;
  generatedAt: Date | null;
  approvedAt: Date;
  createdAt: Date;
}

export const REPORT_METADATA_SELECT = {
  id: true,
  requestId: true,
  briefId: true,
  reportVersion: true,
  title: true,
  status: true,
  riskScore: true,
  riskLevel: true,
  completenessScore: true,
  errorMessage: true,
  generatedAt: true,
  approvedAt: true,
  createdAt: true,
} as const;

export function buildReportTitle(projectTitle: string): string {
  return `ZEROGUESS — ${projectTitle}`;
}

export function buildSafePdfFilename(projectTitle: string, version?: number): string {
  const clean = projectTitle
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60);
  const base = clean || 'Project_Report';
  return version ? `ZEROGUESS_${base}_v${version}.pdf` : `ZEROGUESS_${base}.pdf`;
}

/**
 * Generates and stores (or updates) the persistent ApprovedReport PDF for an already-approved Brief.
 * Never throws on PDF rendering failures; records FAILED status cleanly so employee can retry.
 */
export async function generateAndStoreApprovedReport(
  briefId: string
): Promise<ApprovedReportMetadata> {
  const brief = await prisma.brief.findUnique({
    where: { id: briefId },
    include: {
      approvedBy: { select: { id: true, name: true, email: true } },
      request: {
        include: {
          client: { select: { id: true, name: true, email: true } },
        },
      },
      report: { select: { id: true } },
    },
  });

  if (!brief || brief.status !== BriefStatus.APPROVED) {
    throw new Error('Only approved briefs can generate an official report.');
  }

  const content = brief.content as unknown as BriefContent;
  const structuredBrief = (brief.structuredBrief as unknown as StructuredBrief | null) ?? null;
  const riskAnalysis = (brief.riskAnalysis as unknown as RiskAnalysis | null) ?? null;

  const completeness = computeCompletenessScore(content);
  const riskScore = computeDeterministicRiskScore({
    content,
    structuredBrief,
    riskAnalysis,
  });

  const approvedAt = brief.approvedAt ?? new Date();
  const generatedAt = new Date();
  const title = buildReportTitle(brief.request.title);

  // Upsert initial metadata row so we have a stable reportId for the PDF metadata
  const baseReport = await prisma.approvedReport.upsert({
    where: { briefId: brief.id },
    create: {
      requestId: brief.requestId,
      briefId: brief.id,
      reportVersion: brief.version,
      title,
      status: ReportStatus.FAILED,
      riskScore: riskScore.score,
      riskLevel: riskScore.level,
      completenessScore: completeness.score,
      approvedAt,
    },
    update: {
      title,
      riskScore: riskScore.score,
      riskLevel: riskScore.level,
      completenessScore: completeness.score,
      approvedAt,
    },
    select: REPORT_METADATA_SELECT,
  });

  try {
    const pdfBuffer = await generateProjectReportPdf({
      reportId: baseReport.id,
      reportVersion: brief.version,
      briefVersion: brief.version,
      projectTitle: brief.request.title,
      originalText: brief.request.originalText,
      clientName: brief.request.client.name,
      clientEmail: brief.request.client.email,
      approvedByName: brief.approvedBy?.name ?? 'Project Manager',
      approvedByEmail: brief.approvedBy?.email ?? null,
      approvedAt,
      generatedAt,
      content,
      structuredBrief,
      riskAnalysis,
    });

    const readyReport = await prisma.approvedReport.update({
      where: { id: baseReport.id },
      data: {
        status: ReportStatus.READY,
        pdfData: new Uint8Array(pdfBuffer),
        generatedAt,
        errorMessage: null,
      },
      select: REPORT_METADATA_SELECT,
    });

    return readyReport;
  } catch (err) {
    console.error(`[ZeroGuess:ReportGeneration] Failed for brief ${brief.id}:`, err);
    const failedReport = await prisma.approvedReport.update({
      where: { id: baseReport.id },
      data: {
        status: ReportStatus.FAILED,
        pdfData: null,
        errorMessage: 'Report generation encountered an unexpected error. Please retry.',
      },
      select: REPORT_METADATA_SELECT,
    });
    return failedReport;
  }
}

/**
 * Ensures any approved brief on a request has a persisted ApprovedReport row
 * (handles briefs approved before the ApprovedReport table existed).
 */
export async function ensureApprovedReportsForRequest(requestId: string): Promise<void> {
  const missingBriefs = await prisma.brief.findMany({
    where: {
      requestId,
      status: BriefStatus.APPROVED,
      report: { is: null },
    },
    select: { id: true },
  });

  for (const brief of missingBriefs) {
    await generateAndStoreApprovedReport(brief.id);
  }
}
