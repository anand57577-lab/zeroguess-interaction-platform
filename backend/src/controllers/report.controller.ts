import { Request, Response } from 'express';
import { BriefStatus, Prisma, ReportStatus, RequestStatus, Role } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import {
  buildSafePdfFilename,
  ensureApprovedReportsForRequest,
  generateAndStoreApprovedReport,
  REPORT_METADATA_SELECT,
} from '../lib/reportService';

const uuidSchema = z.string().uuid('Invalid identifier format');

function isClientRole(role: Role): boolean {
  return role === Role.CLIENT || role === Role.DEMO_CLIENT;
}

function buildReportRequestFilter(user: { userId: string; role: Role }): Prisma.ProjectRequestWhereInput {
  if (user.role === Role.CLIENT) {
    return { clientId: user.userId };
  }
  if (user.role === Role.DEMO_CLIENT) {
    return { clientId: user.userId, isDemo: true };
  }
  if (user.role === Role.DEMO_EMPLOYEE) {
    return { isDemo: true };
  }
  if (user.role === Role.EMPLOYEE) {
    return {};
  }
  return { id: '__unauthorized__' };
}

function buildReportVisibilityWhere(
  user: { userId: string; role: Role }
): Prisma.ApprovedReportWhereInput {
  const reqFilter = buildReportRequestFilter(user);
  if (isClientRole(user.role)) {
    return {
      status: ReportStatus.READY,
      brief: { status: BriefStatus.APPROVED },
      request: {
        ...reqFilter,
        status: RequestStatus.APPROVED,
      },
    };
  }

  return {
    brief: { status: BriefStatus.APPROVED },
    request: reqFilter,
  };
}

export async function getLatestReportForRequest(req: Request, res: Response): Promise<void> {
  const user = req.user!;
  const parsedId = uuidSchema.safeParse(req.params.requestId);
  if (!parsedId.success) {
    res.status(400).json({ error: 'Invalid project request ID' });
    return;
  }
  const requestId = parsedId.data;

  const accessibleRequest = await prisma.projectRequest.findFirst({
    where: {
      id: requestId,
      ...buildReportRequestFilter(user),
    },
    select: { id: true, status: true },
  });

  if (!accessibleRequest) {
    res.status(404).json({ error: 'Project request not found' });
    return;
  }

  await ensureApprovedReportsForRequest(accessibleRequest.id);

  const report = await prisma.approvedReport.findFirst({
    where: {
      requestId: accessibleRequest.id,
      ...buildReportVisibilityWhere(user),
    },
    orderBy: [{ reportVersion: 'desc' }, { approvedAt: 'desc' }],
    select: {
      ...REPORT_METADATA_SELECT,
      request: { select: { id: true, title: true } },
      brief: {
        select: {
          version: true,
          approvedBy: { select: { id: true, name: true } },
        },
      },
    },
  });

  if (!report) {
    res.status(404).json({ error: 'No approved report available for this project yet.' });
    return;
  }

  res.json({ report });
}

export async function listReportsForRequest(req: Request, res: Response): Promise<void> {
  const user = req.user!;
  const parsedId = uuidSchema.safeParse(req.params.requestId);
  if (!parsedId.success) {
    res.status(400).json({ error: 'Invalid project request ID' });
    return;
  }
  const requestId = parsedId.data;

  const accessibleRequest = await prisma.projectRequest.findFirst({
    where: {
      id: requestId,
      ...buildReportRequestFilter(user),
    },
    select: { id: true },
  });

  if (!accessibleRequest) {
    res.status(404).json({ error: 'Project request not found' });
    return;
  }

  await ensureApprovedReportsForRequest(accessibleRequest.id);

  const reports = await prisma.approvedReport.findMany({
    where: {
      requestId: accessibleRequest.id,
      ...buildReportVisibilityWhere(user),
    },
    orderBy: [{ reportVersion: 'desc' }, { approvedAt: 'desc' }],
    select: {
      ...REPORT_METADATA_SELECT,
      request: { select: { id: true, title: true } },
      brief: {
        select: {
          version: true,
          approvedBy: { select: { id: true, name: true } },
        },
      },
    },
  });

  res.json({ reports });
}

export async function getReportById(req: Request, res: Response): Promise<void> {
  const user = req.user!;
  const parsedId = uuidSchema.safeParse(req.params.reportId);
  if (!parsedId.success) {
    res.status(400).json({ error: 'Invalid report ID' });
    return;
  }
  const reportId = parsedId.data;

  const report = await prisma.approvedReport.findFirst({
    where: {
      id: reportId,
      ...buildReportVisibilityWhere(user),
    },
    select: {
      ...REPORT_METADATA_SELECT,
      request: { select: { id: true, title: true } },
      brief: {
        select: {
          version: true,
          approvedBy: { select: { id: true, name: true } },
        },
      },
    },
  });

  if (!report) {
    res.status(404).json({ error: 'Approved report not found' });
    return;
  }

  res.json({ report });
}

async function serveReportPdf(
  req: Request,
  res: Response,
  disposition: 'inline' | 'attachment'
): Promise<void> {
  const user = req.user!;
  const parsedId = uuidSchema.safeParse(req.params.reportId);
  if (!parsedId.success) {
    res.status(400).json({ error: 'Invalid report ID' });
    return;
  }
  const reportId = parsedId.data;

  const report = await prisma.approvedReport.findFirst({
    where: {
      id: reportId,
      ...buildReportVisibilityWhere(user),
    },
    select: {
      id: true,
      briefId: true,
      reportVersion: true,
      status: true,
      pdfData: true,
      request: { select: { title: true } },
    },
  });

  if (!report) {
    res.status(404).json({ error: 'Approved report not found' });
    return;
  }

  let pdfBuffer: Buffer | null = report.pdfData ? Buffer.from(report.pdfData) : null;

  if (!pdfBuffer || report.status !== ReportStatus.READY) {
    // Regenerate reliably from immutable approved brief if bytes are absent
    const regenerated = await generateAndStoreApprovedReport(report.briefId);
    if (regenerated.status !== ReportStatus.READY) {
      res.status(502).json({
        error: 'Report PDF could not be generated right now. Please try again.',
      });
      return;
    }
    const refetched = await prisma.approvedReport.findUnique({
      where: { id: report.id },
      select: { pdfData: true },
    });
    pdfBuffer = refetched?.pdfData ? Buffer.from(refetched.pdfData) : null;
  }

  if (!pdfBuffer) {
    res.status(502).json({ error: 'Report PDF is currently unavailable.' });
    return;
  }

  const filename =
    disposition === 'attachment'
      ? buildSafePdfFilename(report.request.title)
      : buildSafePdfFilename(report.request.title, report.reportVersion);

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `${disposition}; filename="${filename}"`);
  res.setHeader('Content-Length', String(pdfBuffer.length));
  res.setHeader('Cache-Control', 'private, no-store');
  res.send(pdfBuffer);
}

export async function previewReportPdf(req: Request, res: Response): Promise<void> {
  await serveReportPdf(req, res, 'inline');
}

export async function downloadReportPdf(req: Request, res: Response): Promise<void> {
  await serveReportPdf(req, res, 'attachment');
}

export async function retryReportGeneration(req: Request, res: Response): Promise<void> {
  const user = req.user!;
  const parsedId = uuidSchema.safeParse(req.params.reportId);
  if (!parsedId.success) {
    res.status(400).json({ error: 'Invalid report ID' });
    return;
  }
  const reportId = parsedId.data;

  const existing = await prisma.approvedReport.findFirst({
    where: {
      id: reportId,
      brief: { status: BriefStatus.APPROVED },
      request: buildReportRequestFilter(user),
    },
    select: { id: true, briefId: true },
  });

  if (!existing) {
    res.status(404).json({ error: 'Approved report not found' });
    return;
  }

  const report = await generateAndStoreApprovedReport(existing.briefId);
  if (report.status === ReportStatus.FAILED) {
    res.status(502).json({
      error: report.errorMessage || 'Report generation failed. Please try again.',
      report,
    });
    return;
  }

  res.json({
    message: 'Report generated successfully.',
    report,
  });
}

export async function generateReportForApprovedBrief(req: Request, res: Response): Promise<void> {
  const user = req.user!;
  const parsedId = uuidSchema.safeParse(req.params.id);
  if (!parsedId.success) {
    res.status(400).json({ error: 'Invalid brief ID' });
    return;
  }
  const briefId = parsedId.data;

  const brief = await prisma.brief.findFirst({
    where: {
      id: briefId,
      request: buildReportRequestFilter(user),
    },
    select: { id: true, status: true },
  });

  if (!brief) {
    res.status(404).json({ error: 'Brief not found' });
    return;
  }

  if (brief.status !== BriefStatus.APPROVED) {
    res.status(409).json({ error: 'Approve the brief before generating the official report.' });
    return;
  }

  const report = await generateAndStoreApprovedReport(brief.id);
  if (report.status === ReportStatus.FAILED) {
    res.status(502).json({
      error: report.errorMessage || 'Report generation failed. Please try again.',
      report,
    });
    return;
  }

  res.json({
    message: 'Report generated successfully.',
    report,
  });
}
