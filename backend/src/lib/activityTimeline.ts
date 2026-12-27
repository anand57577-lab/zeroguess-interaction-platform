import { BriefStatus, ChangeSource, QuestionStatus, RequestStatus } from '@prisma/client';

export type ActivityEventType =
  | 'REQUEST_SUBMITTED'
  | 'ANALYSIS_COMPLETED'
  | 'QUESTIONS_SENT'
  | 'CLIENT_RESPONDED'
  | 'REANALYSIS_COMPLETED'
  | 'VERSION_CREATED'
  | 'STRUCTURED_BRIEF_GENERATED'
  | 'RISK_ANALYSIS_COMPLETED'
  | 'BRIEF_APPROVED';

export interface ActivityEvent {
  id: string;
  type: ActivityEventType;
  title: string;
  description: string | null;
  timestamp: string;
  actorName?: string | null;
}

export interface TimelineSourceBrief {
  id: string;
  version: number;
  status: BriefStatus;
  changeSource: ChangeSource;
  changeSummary: string | null;
  structuredBrief: unknown;
  riskAnalysis: unknown;
  createdAt: Date;
  approvedAt: Date | null;
  createdBy?: { id: string; name: string } | null;
  approvedBy?: { id: string; name: string } | null;
  questions: Array<{
    id: string;
    askedById: string | null;
    status: QuestionStatus;
    createdAt: Date;
    askedBy?: { id: string; name: string } | null;
    response?: { answeredAt: Date } | null;
  }>;
}

export interface TimelineSourceRequest {
  id: string;
  status: RequestStatus;
  createdAt: Date;
  updatedAt: Date;
  briefs: TimelineSourceBrief[];
}

export function buildProjectActivityTimeline(
  request: TimelineSourceRequest,
  options: { includeInternalDetails: boolean }
): ActivityEvent[] {
  const events: ActivityEvent[] = [
    {
      id: `req-submitted-${request.id}`,
      type: 'REQUEST_SUBMITTED',
      title: 'Project request submitted',
      description: 'Original project request saved as immutable source.',
      timestamp: request.createdAt.toISOString(),
    },
  ];

  const sortedBriefs = [...request.briefs].sort((a, b) => a.version - b.version);

  for (const brief of sortedBriefs) {
    if (brief.version === 1 && brief.changeSource === ChangeSource.INITIAL_ANALYSIS) {
      events.push({
        id: `brief-init-${brief.id}`,
        type: 'ANALYSIS_COMPLETED',
        title: 'Requirement analysis completed',
        description: options.includeInternalDetails
          ? 'Generated Brief v1 with confirmed, unclear, and missing requirements.'
          : 'Initial requirement breakdown completed for review.',
        timestamp: brief.createdAt.toISOString(),
      });
    } else if (brief.changeSource === ChangeSource.CLIENT_RESPONSE) {
      events.push({
        id: `brief-reanalyze-${brief.id}`,
        type: 'REANALYSIS_COMPLETED',
        title: 'Brief re-analysis completed',
        description: options.includeInternalDetails
          ? brief.changeSummary || `Brief v${brief.version} created from client answers.`
          : 'Requirements updated using your clarification answers.',
        timestamp: brief.createdAt.toISOString(),
        actorName: options.includeInternalDetails ? brief.createdBy?.name ?? null : null,
      });
    } else if (brief.version > 1 && brief.changeSource === ChangeSource.EMPLOYEE_EDIT) {
      events.push({
        id: `brief-version-${brief.id}`,
        type: 'VERSION_CREATED',
        title: options.includeInternalDetails
          ? `New brief version v${brief.version} created`
          : 'Project brief revised by team',
        description: options.includeInternalDetails ? brief.changeSummary : null,
        timestamp: brief.createdAt.toISOString(),
        actorName: options.includeInternalDetails ? brief.createdBy?.name ?? null : null,
      });
    }

    const sentQuestions = brief.questions.filter((q) => q.askedById !== null);
    if (sentQuestions.length > 0) {
      const firstSentAt = sentQuestions
        .map((q) => q.createdAt)
        .sort((a, b) => a.getTime() - b.getTime())[0];
      const askedByName = sentQuestions.find((q) => q.askedBy?.name)?.askedBy?.name ?? null;
      events.push({
        id: `questions-sent-${brief.id}`,
        type: 'QUESTIONS_SENT',
        title: 'Clarification questions sent',
        description: `${sentQuestions.length} clarification ${
          sentQuestions.length === 1 ? 'question' : 'questions'
        } sent to client.`,
        timestamp: firstSentAt.toISOString(),
        actorName: askedByName,
      });
    }

    const answeredQuestions = sentQuestions.filter((q) => q.response?.answeredAt);
    if (answeredQuestions.length > 0) {
      const latestAnswerAt = answeredQuestions
        .map((q) => q.response!.answeredAt)
        .sort((a, b) => b.getTime() - a.getTime())[0];
      events.push({
        id: `client-answered-${brief.id}`,
        type: 'CLIENT_RESPONDED',
        title: 'Client submitted clarification responses',
        description: `${answeredQuestions.length} clarification ${
          answeredQuestions.length === 1 ? 'response' : 'responses'
        } submitted.`,
        timestamp: latestAnswerAt.toISOString(),
      });
    }

    const structured = brief.structuredBrief as { generatedAt?: string } | null;
    if (
      structured?.generatedAt &&
      (options.includeInternalDetails || brief.status === BriefStatus.APPROVED)
    ) {
      events.push({
        id: `structured-${brief.id}`,
        type: 'STRUCTURED_BRIEF_GENERATED',
        title: 'Structured project brief generated',
        description: options.includeInternalDetails
          ? `Structured specification drafted for Brief v${brief.version}.`
          : null,
        timestamp: new Date(structured.generatedAt).toISOString(),
      });
    }

    const risk = brief.riskAnalysis as { generatedAt?: string } | null;
    if (options.includeInternalDetails && risk?.generatedAt) {
      events.push({
        id: `risk-${brief.id}`,
        type: 'RISK_ANALYSIS_COMPLETED',
        title: 'Risk analysis completed',
        description: `Scope and risk observations generated for Brief v${brief.version}.`,
        timestamp: new Date(risk.generatedAt).toISOString(),
      });
    }

    if (brief.status === BriefStatus.APPROVED && brief.approvedAt) {
      events.push({
        id: `approved-${brief.id}`,
        type: 'BRIEF_APPROVED',
        title: 'Brief approved',
        description: `Brief v${brief.version} approved and finalized.`,
        timestamp: brief.approvedAt.toISOString(),
        actorName: brief.approvedBy?.name ?? null,
      });
    }
  }

  return events.sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );
}

export function getClientNextStep(status: RequestStatus, pendingQuestionsCount: number): string {
  if (status === RequestStatus.ANALYSIS_FAILED) {
    return 'Retry initial requirement analysis so our team can review your request.';
  }
  if (pendingQuestionsCount > 0 || status === RequestStatus.AWAITING_CLIENT) {
    return 'Answer the pending clarification questions to help finalize your project scope.';
  }
  switch (status) {
    case RequestStatus.SUBMITTED:
      return 'Your request is queued for initial requirement extraction.';
    case RequestStatus.ANALYZED:
      return 'A project manager is reviewing your initial requirements.';
    case RequestStatus.UNDER_REVIEW:
      return 'Your responses are under review while the final project brief is prepared.';
    case RequestStatus.APPROVED:
      return 'Your approved project brief is ready to review, print, or download.';
    default:
      return 'Your request is in progress.';
  }
}
