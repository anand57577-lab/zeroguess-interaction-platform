import { Request, Response } from 'express';
import { BriefStatus, Prisma, QuestionStatus, ReportStatus, RequestStatus, Role } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { buildProjectActivityTimeline, getClientNextStep } from '../lib/activityTimeline';
import { ensureApprovedReportsForRequest, REPORT_METADATA_SELECT } from '../lib/reportService';
import { analyzeRequest } from '../llm/analyzer';
import { LLMAnalysisError } from '../llm/provider';
import { BriefContent } from '../llm/schemas';

export const createRequestSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(120),
  originalText: z
    .string()
    .trim()
    .min(10, 'Please describe your project in at least 10 characters')
    .max(5000, 'Request text must be under 5000 characters'),
});

/**
 * Helper: runs initial LLM analysis for a ProjectRequest and persists Brief v1
 * plus AI-suggested ClarificationQuestions (askedById: null).
 */
export async function runAndStoreInitialAnalysis(requestId: string, originalText: string): Promise<{
  ok: true;
  brief: Awaited<ReturnType<typeof prisma.brief.create>>;
} | {
  ok: false;
  error: LLMAnalysisError;
}> {
  try {
    const result = await analyzeRequest(originalText);
    const briefContent: BriefContent = result.brief;

    const existingLatest = await prisma.brief.findFirst({
      where: { requestId },
      orderBy: { version: 'desc' },
      select: { version: true },
    });
    const nextVersion = existingLatest ? existingLatest.version + 1 : 1;

    const brief = await prisma.$transaction(async (tx) => {
      const createdBrief = await tx.brief.create({
        data: {
          requestId,
          version: nextVersion,
          content: briefContent as unknown as Prisma.InputJsonValue,
          status: BriefStatus.DRAFT,
        },
      });

      if (briefContent.clarificationQuestions.length > 0) {
        await tx.clarificationQuestion.createMany({
          data: briefContent.clarificationQuestions.map((q) => ({
            briefId: createdBrief.id,
            question: q.question,
            relatedItemId: q.relatedItemId,
            status: QuestionStatus.PENDING,
            askedById: null, // AI-suggested; employee must select and send
          })),
        });
      }

      await tx.projectRequest.update({
        where: { id: requestId },
        data: { status: RequestStatus.ANALYZED },
      });

      return createdBrief;
    });

    return { ok: true, brief };
  } catch (err) {
    await prisma.projectRequest.update({
      where: { id: requestId },
      data: { status: RequestStatus.ANALYSIS_FAILED },
    });

    const llmError =
      err instanceof LLMAnalysisError
        ? err
        : new LLMAnalysisError(
            'PROVIDER_ERROR',
            err instanceof Error ? err.message : 'Analysis failed unexpectedly'
          );

    return { ok: false, error: llmError };
  }
}

export async function createRequest(req: Request, res: Response): Promise<void> {
  const clientId = req.user!.userId;
  const { title, originalText } = req.body as z.infer<typeof createRequestSchema>;

  const request = await prisma.projectRequest.create({
    data: {
      clientId,
      title,
      originalText,
      status: RequestStatus.SUBMITTED,
      isDemo: req.user?.role === Role.DEMO_CLIENT,
    },
  });

  const outcome = await runAndStoreInitialAnalysis(request.id, originalText);

  if (!outcome.ok) {
    res.status(502).json({
      error: outcome.error.message,
      code: outcome.error.code,
      request: {
        id: request.id,
        title: request.title,
        originalText: request.originalText,
        status: RequestStatus.ANALYSIS_FAILED,
        createdAt: request.createdAt,
        updatedAt: new Date(),
      },
    });
    return;
  }

  res.status(201).json({
    request: {
      id: request.id,
      title: request.title,
      originalText: request.originalText,
      status: RequestStatus.ANALYZED,
      createdAt: request.createdAt,
      updatedAt: new Date(),
    },
  });
}

export async function listOwnRequests(req: Request, res: Response): Promise<void> {
  const clientId = req.user!.userId;

  const requests = await prisma.projectRequest.findMany({
    where: {
      clientId,
      ...(req.user?.role === Role.DEMO_CLIENT ? { isDemo: true } : {}),
    },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      title: true,
      originalText: true,
      status: true,
      createdAt: true,
      updatedAt: true,
      briefs: {
        orderBy: { version: 'desc' },
        take: 1,
        select: {
          id: true,
          version: true,
          status: true,
          approvedAt: true,
          _count: {
            select: {
              questions: {
                where: { askedById: { not: null }, status: QuestionStatus.PENDING },
              },
            },
          },
        },
      },
      messages: {
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          senderId: true,
          content: true,
          isRead: true,
          createdAt: true,
          sender: {
            select: { id: true, name: true, role: true },
          },
        },
      },
      reports: {
        where: {
          status: ReportStatus.READY,
          brief: { status: BriefStatus.APPROVED },
        },
        orderBy: [{ reportVersion: 'desc' }, { approvedAt: 'desc' }],
        take: 1,
        select: REPORT_METADATA_SELECT,
      },
    },
  });

  // Lazily ensure reports exist for legacy approved requests
  for (const r of requests) {
    if (r.status === RequestStatus.APPROVED && r.reports.length === 0) {
      await ensureApprovedReportsForRequest(r.id);
      const created = await prisma.approvedReport.findFirst({
        where: {
          requestId: r.id,
          status: ReportStatus.READY,
          brief: { status: BriefStatus.APPROVED },
        },
        orderBy: [{ reportVersion: 'desc' }, { approvedAt: 'desc' }],
        select: REPORT_METADATA_SELECT,
      });
      if (created) {
        r.reports.push(created);
      }
    }
  }

  const shaped = requests.map((r) => {
    const latestBrief = r.briefs[0] ?? null;
    const pendingQuestionsCount = latestBrief?._count.questions ?? 0;
    const unreadMessagesCount = r.messages.filter(
      (m) => m.senderId !== clientId && !m.isRead
    ).length;
    const latestEmployeeMsg =
      r.messages.find(
        (m) => m.sender.role === Role.EMPLOYEE || m.sender.role === Role.DEMO_EMPLOYEE
      ) ?? null;

    return {
      id: r.id,
      title: r.title,
      originalText: r.originalText,
      status: r.status,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
      pendingQuestionsCount,
      hasApprovedBrief: r.status === RequestStatus.APPROVED,
      latestBriefVersion: latestBrief?.version ?? null,
      latestReport: r.status === RequestStatus.APPROVED ? r.reports[0] ?? null : null,
      unreadMessagesCount,
      nextStep: getClientNextStep(r.status, pendingQuestionsCount),
      latestEmployeeUpdate: latestEmployeeMsg
        ? {
            content: latestEmployeeMsg.content,
            senderName: latestEmployeeMsg.sender.name,
            createdAt: latestEmployeeMsg.createdAt,
          }
        : null,
    };
  });

  res.json({ requests: shaped });
}

export async function getOwnRequestById(req: Request, res: Response): Promise<void> {
  const clientId = req.user!.userId;
  const id = String(req.params.id);

  const precheck = await prisma.projectRequest.findFirst({
    where: {
      id,
      clientId,
      ...(req.user?.role === Role.DEMO_CLIENT ? { isDemo: true } : {}),
    },
    select: { id: true, status: true },
  });

  if (!precheck) {
    res.status(404).json({ error: 'Project request not found' });
    return;
  }

  if (precheck.status === RequestStatus.APPROVED) {
    await ensureApprovedReportsForRequest(precheck.id);
  }

  const request = await prisma.projectRequest.findFirst({
    where: {
      id,
      clientId,
      ...(req.user?.role === Role.DEMO_CLIENT ? { isDemo: true } : {}),
    },
    select: {
      id: true,
      title: true,
      originalText: true,
      status: true,
      createdAt: true,
      updatedAt: true,
      reports: {
        where: {
          status: ReportStatus.READY,
          brief: { status: BriefStatus.APPROVED },
        },
        orderBy: [{ reportVersion: 'desc' }, { approvedAt: 'desc' }],
        select: REPORT_METADATA_SELECT,
      },
      briefs: {
        orderBy: { version: 'desc' },
        select: {
          id: true,
          version: true,
          content: true,
          structuredBrief: true,
          changeSource: true,
          changeSummary: true,
          status: true,
          createdAt: true,
          approvedAt: true,
          approvedBy: {
            select: { id: true, name: true },
          },
          questions: {
            orderBy: { createdAt: 'asc' },
            select: {
              id: true,
              question: true,
              relatedItemId: true,
              status: true,
              askedById: true,
              createdAt: true,
              askedBy: {
                select: { id: true, name: true },
              },
              response: {
                select: {
                  id: true,
                  answerText: true,
                  answeredAt: true,
                },
              },
            },
          },
        },
      },
      messages: {
        where: {
          sender: {
            role: { in: [Role.EMPLOYEE, Role.DEMO_EMPLOYEE] },
          },
        },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          content: true,
          isRead: true,
          createdAt: true,
          sender: {
            select: { id: true, name: true, role: true },
          },
        },
      },
    },
  });

  if (!request) {
    res.status(404).json({ error: 'Project request not found' });
    return;
  }

  // Only expose brief content to clients once APPROVED
  const approvedBrief = request.briefs.find((b) => b.status === BriefStatus.APPROVED) ?? null;

  // Flatten all questions sent by employees across brief versions (never expose unsent AI drafts)
  const questions = request.briefs.flatMap((b) =>
    b.questions
      .filter((q) => q.askedById !== null)
      .map((q) => ({
        id: q.id,
        question: q.question,
        relatedItemId: q.relatedItemId,
        status: q.status,
        createdAt: q.createdAt,
        response: q.response,
        briefVersion: b.version,
      }))
  );

  const pendingQuestionsCount = questions.filter((q) => q.status === QuestionStatus.PENDING).length;
  const unreadMessagesCount = request.messages.filter((m) => !m.isRead).length;
  const latestEmployeeMsg = request.messages[0] ?? null;

  const activities = buildProjectActivityTimeline(
    {
      id: request.id,
      status: request.status,
      createdAt: request.createdAt,
      updatedAt: request.updatedAt,
      briefs: request.briefs.map((b) => ({
        id: b.id,
        version: b.version,
        status: b.status,
        changeSource: b.changeSource,
        changeSummary: b.changeSummary,
        structuredBrief: b.structuredBrief,
        riskAnalysis: null,
        createdAt: b.createdAt,
        approvedAt: b.approvedAt,
        approvedBy: b.approvedBy,
        questions: b.questions,
      })),
    },
    { includeInternalDetails: false }
  );

  res.json({
    request: {
      id: request.id,
      title: request.title,
      originalText: request.originalText,
      status: request.status,
      createdAt: request.createdAt,
      updatedAt: request.updatedAt,
      approvedBrief:
        request.status === RequestStatus.APPROVED && approvedBrief
          ? {
              id: approvedBrief.id,
              version: approvedBrief.version,
              content: approvedBrief.content,
              structuredBrief: approvedBrief.structuredBrief,
              status: approvedBrief.status,
              approvedAt: approvedBrief.approvedAt,
              approvedBy: approvedBrief.approvedBy,
            }
          : null,
      latestReport:
        request.status === RequestStatus.APPROVED ? request.reports[0] ?? null : null,
      reports: request.status === RequestStatus.APPROVED ? request.reports : [],
      questions,
      activities,
      unreadMessagesCount,
      nextStep: getClientNextStep(request.status, pendingQuestionsCount),
      latestEmployeeUpdate: latestEmployeeMsg
        ? {
            content: latestEmployeeMsg.content,
            senderName: latestEmployeeMsg.sender.name,
            createdAt: latestEmployeeMsg.createdAt,
          }
        : null,
    },
  });
}

export async function retryOwnAnalysis(req: Request, res: Response): Promise<void> {
  const clientId = req.user!.userId;
  const id = String(req.params.id);

  const request = await prisma.projectRequest.findFirst({
    where: {
      id,
      clientId,
      ...(req.user?.role === Role.DEMO_CLIENT ? { isDemo: true } : {}),
    },
  });

  if (!request) {
    res.status(404).json({ error: 'Project request not found' });
    return;
  }

  if (request.status !== RequestStatus.ANALYSIS_FAILED) {
    res.status(409).json({ error: 'Only failed requests can retry initial analysis' });
    return;
  }

  const outcome = await runAndStoreInitialAnalysis(request.id, request.originalText);
  if (!outcome.ok) {
    res.status(502).json({
      error: outcome.error.message,
      code: outcome.error.code,
    });
    return;
  }

  res.json({
    message: 'Analysis completed successfully',
    status: RequestStatus.ANALYZED,
    briefVersion: outcome.brief.version,
  });
}
