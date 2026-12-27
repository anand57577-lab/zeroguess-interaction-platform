import PDFDocument from 'pdfkit';
import { BriefContent } from '../llm/schemas';
import { RiskAnalysis, RiskObservation, StructuredBrief } from '../llm/round3Schemas';
import { computeCompletenessScore } from './completeness';
import { computeDeterministicRiskScore, DeterministicRiskScore, RiskLevel } from './riskScoring';

export interface ReportGeneratorInput {
  reportId: string;
  reportVersion: number;
  briefVersion: number;
  projectTitle: string;
  originalText: string;
  clientName: string;
  clientEmail: string;
  approvedByName: string;
  approvedByEmail?: string | null;
  approvedAt: Date;
  generatedAt: Date;
  content: BriefContent;
  structuredBrief?: StructuredBrief | null;
  riskAnalysis?: RiskAnalysis | null;
}

const COLORS = {
  ink: '#1E293B',
  muted: '#475569',
  subtle: '#64748B',
  bgLight: '#F4F6FA',
  white: '#FFFFFF',
  border: '#CBD5E1',
  borderSoft: '#E2E8F0',
  darkBrand: '#0D1220',
  purple: '#8B5CF6',
  cyan: '#22D3EE',
  cyanDark: '#0891B2',
  emerald: '#059669',
  emeraldBg: '#ECFDF5',
  amber: '#D97706',
  amberBg: '#FFFBEB',
  orange: '#EA580C',
  orangeBg: '#FFF7ED',
  red: '#DC2626',
  redBg: '#FEF2F2',
};

function riskPalette(level: RiskLevel): { fg: string; bg: string; border: string } {
  switch (level) {
    case 'VERY_LOW':
    case 'LOW':
      return { fg: '#047857', bg: '#ECFDF5', border: '#A7F3D0' };
    case 'MODERATE':
      return { fg: '#B45309', bg: '#FFFBEB', border: '#FDE68A' };
    case 'HIGH':
      return { fg: '#C2410C', bg: '#FFF7ED', border: '#FED7AA' };
    case 'CRITICAL':
      return { fg: '#B91C1C', bg: '#FEF2F2', border: '#FECACA' };
  }
}

function severityPalette(severity: RiskObservation['severity']): { fg: string; bg: string } {
  if (severity === 'high') return { fg: '#B91C1C', bg: '#FEE2E2' };
  if (severity === 'medium') return { fg: '#B45309', bg: '#FEF3C7' };
  return { fg: '#047857', bg: '#D1FAE5' };
}

function formatRiskType(type: RiskObservation['type']): string {
  switch (type) {
    case 'scope_conflict':
      return 'Scope Conflict';
    case 'dependency':
      return 'Dependency';
    case 'timeline_concern':
      return 'Timeline Concern';
    case 'budget_concern':
      return 'Budget Concern';
    case 'ambiguity_risk':
      return 'Ambiguity Risk';
  }
}

/**
 * Draws the exact ZEROGUESS vector logo mark from frontend/src/components/ui/Logo.tsx
 */
function drawZeroGuessLogo(
  doc: PDFKit.PDFDocument,
  x: number,
  y: number,
  size: number,
  wordmarkTone: 'light' | 'dark'
): void {
  doc.save();

  const grad = doc.linearGradient(x, y, x + size, y + size);
  grad.stop(0, COLORS.purple).stop(1, COLORS.cyan);

  // Outer gradient border rounded box
  doc.roundedRect(x, y, size, size, size * 0.24).fill(grad);
  // Inner dark badge
  const pad = Math.max(1.2, size * 0.05);
  doc
    .roundedRect(x + pad, y + pad, size - pad * 2, size - pad * 2, size * 0.2)
    .fill(COLORS.darkBrand);

  // Scale 24x24 SVG coordinate space into badge
  const scale = size / 24;
  const zGrad = doc.linearGradient(
    x + 5.5 * scale,
    y + 7.5 * scale,
    x + 18.5 * scale,
    y + 16.5 * scale
  );
  zGrad.stop(0, '#A78BFA').stop(1, COLORS.cyan);

  doc
    .moveTo(x + 5.5 * scale, y + 7.5 * scale)
    .lineTo(x + 15.5 * scale, y + 7.5 * scale)
    .lineTo(x + 8.5 * scale, y + 16.5 * scale)
    .lineTo(x + 18.5 * scale, y + 16.5 * scale)
    .lineWidth(2.2 * scale)
    .lineCap('round')
    .lineJoin('round')
    .stroke(zGrad);

  doc.circle(x + 18.5 * scale, y + 7.5 * scale, 2 * scale).fill(COLORS.cyan);

  // Wordmark next to icon
  const fontSize = size * 0.56;
  const textX = x + size + size * 0.3;
  const textY = y + size * 0.22;

  doc.font('Helvetica-Bold').fontSize(fontSize);
  const zeroColor = wordmarkTone === 'light' ? '#F8FAFC' : COLORS.ink;
  const guessColor = wordmarkTone === 'light' ? COLORS.cyan : COLORS.cyanDark;

  doc.fillColor(zeroColor).text('ZERO', textX, textY, { continued: true, lineBreak: false });
  doc.fillColor(guessColor).text('GUESS', { lineBreak: false });

  doc.restore();
}

export function buildExecutiveSummaryNarrative(
  input: ReportGeneratorInput,
  completenessScore: number,
  riskScore: DeterministicRiskScore
): string {
  const { content, structuredBrief, riskAnalysis } = input;
  const confirmedCount = content.confirmed.length;
  const unclearCount = content.unclear.length;
  const missingCount = content.missing.length;
  const activeRisks = (riskAnalysis?.risks ?? []).filter((r) => r.status !== 'DISMISSED');
  const openHigh = activeRisks.filter((r) => r.severity === 'high' && r.status === 'OPEN');

  const intentSentence = structuredBrief?.overview?.trim()
    ? structuredBrief.overview.trim().replace(/\s+/g, ' ')
    : content.projectSummary.trim().replace(/\s+/g, ' ');

  const objectivesList = structuredBrief?.objectives ?? [];
  const objectiveSentence =
    objectivesList.length > 0
      ? `Primary objectives focus on ${objectivesList
          .slice(0, 2)
          .map((o) => o.replace(/\.$/, ''))
          .join(' and ')}.`
      : `Formal project objectives have not yet been itemized beyond the initial scope summary.`;

  const confirmedPreview =
    confirmedCount > 0
      ? `To date, ${confirmedCount} requirement${
          confirmedCount === 1 ? ' has' : 's have'
        } been verified against source evidence (including ${content.confirmed
          .slice(0, 2)
          .map((c) => `"${c.requirement.replace(/\.$/, '')}"`)
          .join('; ')}).`
      : `No concrete requirements have been formally confirmed against source evidence yet.`;

  const unresolvedParts: string[] = [];
  if (unclearCount > 0) {
    unresolvedParts.push(
      `${unclearCount} ambiguous item${unclearCount === 1 ? '' : 's'} requiring clarification`
    );
  }
  if (missingCount > 0) {
    unresolvedParts.push(
      `${missingCount} missing scope decision${missingCount === 1 ? '' : 's'}`
    );
  }
  const hasTimeline = (structuredBrief?.agreedDeadlines?.length ?? 0) > 0;
  const hasBudgetConfirmed = !content.missing.some((m) => m.category === 'budget') &&
    !content.unclear.some((u) => u.category === 'budget');

  const commercialNotes: string[] = [];
  if (!hasTimeline) commercialNotes.push('delivery deadlines');
  if (!hasBudgetConfirmed) commercialNotes.push('budget parameters');

  const unresolvedSentence =
    unresolvedParts.length > 0
      ? `However, the specification remains at ${completenessScore}% completeness, with ${unresolvedParts.join(
          ' and '
        )}${
          commercialNotes.length > 0
            ? `, and unconfirmed ${commercialNotes.join(' and ')}`
            : ''
        }.`
      : `All extracted requirements have reached ${completenessScore}% completeness${
          commercialNotes.length > 0
            ? `, though ${commercialNotes.join(' and ')} remain unconfirmed in the source text`
            : ''
        }.`;

  const topRiskTitles = activeRisks
    .slice(0, 2)
    .map((r) => r.title.replace(/\.$/, ''))
    .join(' and ');

  const riskSentence =
    activeRisks.length > 0
      ? `Overall project risk is assessed at ${riskScore.score}/100 (${riskScore.levelLabel} Risk), driven by ${
          openHigh.length > 0
            ? `${openHigh.length} unresolved high-severity risk${openHigh.length === 1 ? '' : 's'}`
            : 'identified scope and delivery uncertainties'
        }${topRiskTitles ? ` such as ${topRiskTitles}` : ''}.`
      : `Overall project risk is assessed at ${riskScore.score}/100 (${riskScore.levelLabel} Risk) based on current requirement completeness and scope clarity.`;

  const recommendationSentence =
    missingCount > 0 || unclearCount > 0 || openHigh.length > 0
      ? `Before engineering implementation begins, stakeholders should lock the pending decisions—particularly ${[
          ...content.missing.slice(0, 2).map((m) => m.category),
          ...content.unclear.slice(0, 1).map((u) => u.category),
        ]
          .filter((v, i, a) => a.indexOf(v) === i)
          .join(', ')}—and resolve open risk mitigations to prevent mid-project rework.`
      : `With requirements verified and reviewed, the project is positioned to proceed to implementation under the approved scope baseline.`;

  return [
    intentSentence,
    objectiveSentence,
    confirmedPreview,
    unresolvedSentence,
    riskSentence,
    recommendationSentence,
  ].join(' ');
}

function buildRecommendations(input: ReportGeneratorInput): string[] {
  const recs: string[] = [];
  const activeRisks = (input.riskAnalysis?.risks ?? []).filter((r) => r.status !== 'DISMISSED');

  for (const r of activeRisks.slice(0, 4)) {
    if (r.suggestedAction) {
      recs.push(`${r.title}: ${r.suggestedAction}`);
    }
  }

  if (input.content.missing.length > 0) {
    const topMissing = input.content.missing
      .slice(0, 3)
      .map((m) => m.decisionNeeded)
      .join('; ');
    recs.push(`Resolve missing scope decisions before development kickoff: ${topMissing}.`);
  }

  if (input.content.unclear.length > 0) {
    recs.push(
      `Establish measurable acceptance criteria for ${input.content.unclear.length} ambiguous requirement(s) so visual, performance, or timeline expectations are objective.`
    );
  }

  if (recs.length === 0) {
    recs.push(
      'Maintain change-control discipline against this approved brief version and log any future scope additions as a new version.'
    );
  }

  return recs;
}

export async function generateProjectReportPdf(input: ReportGeneratorInput): Promise<Buffer> {
  const completeness = computeCompletenessScore(input.content);
  const riskScore = computeDeterministicRiskScore({
    content: input.content,
    structuredBrief: input.structuredBrief,
    riskAnalysis: input.riskAnalysis,
  });

  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 68, bottom: 56, left: 48, right: 48 },
      bufferPages: true,
      info: {
        Title: `ZEROGUESS — Project Scope & Requirement Report (${input.projectTitle})`,
        Author: 'ZeroGuess Scope & Requirement Platform',
        Subject: `Approved Project Report v${input.reportVersion}`,
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const pageWidth = doc.page.width;
    const contentWidth = pageWidth - 96; // left 48 + right 48
    const bottomLimit = doc.page.height - 68;
    const maxBodyHeight = bottomLimit - doc.page.margins.top;

    const ensureSpace = (needed: number) => {
      if (doc.y + needed > bottomLimit) {
        doc.addPage();
      }
    };

    const startSectionPage = () => {
      if (doc.y > doc.page.margins.top + 10) {
        doc.addPage();
      }
    };

    const drawSectionHeading = (eyebrow: string, title: string) => {
      ensureSpace(46);
      doc
        .font('Helvetica-Bold')
        .fontSize(8)
        .fillColor(COLORS.purple)
        .text(eyebrow.toUpperCase(), 48, doc.y, { characterSpacing: 0.8 });
      doc.moveDown(0.15);
      doc
        .font('Helvetica-Bold')
        .fontSize(15)
        .fillColor(COLORS.ink)
        .text(title, 48, doc.y);
      doc.moveDown(0.25);
      const lineY = doc.y;
      doc
        .moveTo(48, lineY)
        .lineTo(48 + contentWidth, lineY)
        .lineWidth(1)
        .stroke(COLORS.borderSoft);
      doc.y = lineY + 10;
    };

    const drawCalloutBox = (
      title: string,
      bodyLines: Array<{ label?: string; text: string; italic?: boolean }>,
      palette: { bg: string; border: string; accent: string }
    ) => {
      const padding = 10;
      const innerWidth = contentWidth - padding * 2 - 4;
      const titleHeight = doc.font('Helvetica-Bold').fontSize(9).heightOfString(title, {
        width: innerWidth,
      });
      let linesHeight = 0;
      for (const line of bodyLines) {
        const prefix = line.label ? `${line.label}: ` : '';
        doc.font(line.italic ? 'Helvetica-Oblique' : 'Helvetica').fontSize(9);
        linesHeight += doc.heightOfString(`${prefix}${line.text}`, { width: innerWidth }) + 3;
      }
      const boxHeight = Math.max(40, 14 + titleHeight + linesHeight + 4);
      ensureSpace(Math.min(boxHeight + 6, maxBodyHeight));

      const startY = doc.y;
      const clampedBoxHeight = Math.min(boxHeight, bottomLimit - startY);
      doc
        .roundedRect(48, startY, contentWidth, clampedBoxHeight, 6)
        .fillAndStroke(palette.bg, palette.border);
      doc.rect(48, startY, 3.5, clampedBoxHeight).fill(palette.accent);

      doc
        .font('Helvetica-Bold')
        .fontSize(9)
        .fillColor(palette.accent)
        .text(title, 48 + padding + 4, startY + 8, { width: innerWidth });

      let curY = doc.y + 3;
      for (const line of bodyLines) {
        if (curY > bottomLimit - 14) break;
        doc
          .font(line.italic ? 'Helvetica-Oblique' : 'Helvetica')
          .fontSize(9)
          .fillColor(line.italic ? COLORS.muted : COLORS.ink);
        if (line.label) {
          doc
            .font('Helvetica-Bold')
            .text(`${line.label}: `, 48 + padding + 4, curY, {
              continued: true,
              width: innerWidth,
            })
            .font(line.italic ? 'Helvetica-Oblique' : 'Helvetica')
            .text(line.text);
        } else {
          doc.text(line.text, 48 + padding + 4, curY, {
            width: innerWidth,
          });
        }
        curY = doc.y + 2;
      }

      doc.y = Math.min(bottomLimit, Math.max(startY + clampedBoxHeight, curY)) + 8;
    };

    const drawBulletListCard = (title: string, items: string[], emptyLabel: string) => {
      const padding = 10;
      const innerWidth = contentWidth - padding * 2;
      const textItems = items.length > 0 ? items : [emptyLabel];
      const titleHeight = doc.font('Helvetica-Bold').fontSize(9).heightOfString(title, {
        width: innerWidth,
      });
      doc.font('Helvetica').fontSize(9);
      let bodyH = 16 + titleHeight;
      for (const item of textItems) {
        bodyH += doc.heightOfString(`•  ${item}`, { width: innerWidth }) + 3;
      }
      ensureSpace(Math.min(bodyH + 8, maxBodyHeight));

      const startY = doc.y;
      const clampedH = Math.min(bodyH, bottomLimit - startY);
      doc
        .roundedRect(48, startY, contentWidth, clampedH, 6)
        .fillAndStroke(COLORS.bgLight, COLORS.borderSoft);

      doc
        .font('Helvetica-Bold')
        .fontSize(9)
        .fillColor(COLORS.ink)
        .text(title, 48 + padding, startY + 8, { width: innerWidth });

      let curY = doc.y + 3;
      for (const item of textItems) {
        if (curY > bottomLimit - 14) break;
        doc
          .font(items.length === 0 ? 'Helvetica-Oblique' : 'Helvetica')
          .fontSize(9)
          .fillColor(items.length === 0 ? COLORS.subtle : COLORS.ink)
          .text(items.length === 0 ? item : `•  ${item}`, 48 + padding, curY, {
            width: innerWidth,
          });
        curY = doc.y + 2;
      }
      doc.y = Math.min(bottomLimit, Math.max(startY + clampedH, curY)) + 8;
    };

    // =========================================================================
    // PAGE 1 — EXECUTIVE SUMMARY
    // =========================================================================
    const bannerH = 92;
    doc.roundedRect(48, 36, contentWidth, bannerH, 10).fill(COLORS.darkBrand);
    // Top gradient accent bar
    const topGrad = doc.linearGradient(48, 36, 48 + contentWidth, 36);
    topGrad.stop(0, COLORS.purple).stop(1, COLORS.cyan);
    doc.rect(48, 36, contentWidth, 4).fill(topGrad);

    drawZeroGuessLogo(doc, 64, 52, 22, 'light');

    doc
      .font('Helvetica-Bold')
      .fontSize(13)
      .fillColor('#F8FAFC')
      .text('ZEROGUESS — Project Scope & Requirement Report', 64, 84, {
        width: contentWidth - 170,
      });

    // Approval pill in banner top-right
    doc
      .roundedRect(48 + contentWidth - 140, 52, 124, 22, 11)
      .fill('#065F46');
    doc
      .font('Helvetica-Bold')
      .fontSize(8.5)
      .fillColor('#A7F3D0')
      .text(`APPROVED · v${input.reportVersion}`, 48 + contentWidth - 140, 59, {
        width: 124,
        align: 'center',
      });

    doc
      .font('Helvetica')
      .fontSize(8)
      .fillColor('#94A3B8')
      .text(
        `Generated ${input.generatedAt.toLocaleDateString()}`,
        48 + contentWidth - 140,
        82,
        { width: 124, align: 'center' }
      );

    doc.y = 36 + bannerH + 14;

    // Metadata Grid Card
    const metaY = doc.y;
    const metaH = 66;
    doc
      .roundedRect(48, metaY, contentWidth, metaH, 8)
      .fillAndStroke(COLORS.bgLight, COLORS.borderSoft);

    const colW = contentWidth / 3;
    const drawMetaCell = (col: number, row: number, label: string, value: string) => {
      const cx = 60 + col * colW;
      const cy = metaY + 10 + row * 28;
      doc
        .font('Helvetica-Bold')
        .fontSize(7.5)
        .fillColor(COLORS.subtle)
        .text(label.toUpperCase(), cx, cy, { width: colW - 16 });
      doc
        .font('Helvetica-Bold')
        .fontSize(9.5)
        .fillColor(COLORS.ink)
        .text(value, cx, cy + 10, { width: colW - 16, ellipsis: true, lineBreak: false });
    };

    drawMetaCell(0, 0, 'Project Name', input.projectTitle);
    drawMetaCell(1, 0, 'Project Category', input.content.projectType || 'Unspecified');
    drawMetaCell(2, 0, 'Client', input.clientName);
    drawMetaCell(0, 1, 'Report / Brief Version', `Report v${input.reportVersion} (Brief v${input.briefVersion})`);
    drawMetaCell(1, 1, 'Approval Status', 'Approved');
    drawMetaCell(2, 1, 'Approved Date', input.approvedAt.toLocaleDateString());

    doc.y = metaY + metaH + 16;

    // KPI Cards: Requirement Completeness & Project Risk Score
    const kpiY = doc.y;
    const kpiGap = 12;
    const kpiW = (contentWidth - kpiGap) / 2;
    const kpiH = 82;

    // Left KPI: Completeness
    doc
      .roundedRect(48, kpiY, kpiW, kpiH, 8)
      .fillAndStroke(COLORS.white, COLORS.border);
    doc
      .font('Helvetica-Bold')
      .fontSize(8)
      .fillColor(COLORS.subtle)
      .text('REQUIREMENT COMPLETENESS SCORE', 60, kpiY + 11);
    doc
      .font('Helvetica-Bold')
      .fontSize(20)
      .fillColor(COLORS.ink)
      .text(`${completeness.score}%`, 60, kpiY + 25);

    const barW = kpiW - 24;
    doc.roundedRect(60, kpiY + 51, barW, 6, 3).fill('#E2E8F0');
    if (completeness.score > 0) {
      const fillW = Math.max(6, (barW * completeness.score) / 100);
      doc.roundedRect(60, kpiY + 51, fillW, 6, 3).fill(COLORS.purple);
    }
    doc
      .font('Helvetica')
      .fontSize(8)
      .fillColor(COLORS.muted)
      .text(
        `${completeness.confirmedCount} confirmed · ${completeness.unclearCount} unclear · ${completeness.missingCount} missing`,
        60,
        kpiY + 63,
        { width: barW }
      );

    // Right KPI: Risk Score
    const rX = 48 + kpiW + kpiGap;
    const rPal = riskPalette(riskScore.level);
    doc.roundedRect(rX, kpiY, kpiW, kpiH, 8).fillAndStroke(rPal.bg, rPal.border);
    doc
      .font('Helvetica-Bold')
      .fontSize(8)
      .fillColor(COLORS.subtle)
      .text('OVERALL PROJECT RISK SCORE', rX + 12, kpiY + 11);
    doc
      .font('Helvetica-Bold')
      .fontSize(18)
      .fillColor(rPal.fg)
      .text(`${riskScore.score}/100 — ${riskScore.levelLabel.toUpperCase()} RISK`, rX + 12, kpiY + 26, {
        width: barW,
      });

    doc.roundedRect(rX + 12, kpiY + 51, barW, 6, 3).fill('#E2E8F0');
    if (riskScore.score > 0) {
      const rFillW = Math.max(6, (barW * riskScore.score) / 100);
      doc.roundedRect(rX + 12, kpiY + 51, rFillW, 6, 3).fill(rPal.fg);
    }
    doc
      .font('Helvetica')
      .fontSize(8)
      .fillColor(COLORS.muted)
      .text(
        `${riskScore.counts.openHighRisks} open high risk(s) · ${riskScore.counts.openRisks} total open risk(s)`,
        rX + 12,
        kpiY + 63,
        { width: barW }
      );

    doc.y = kpiY + kpiH + 18;

    // Executive Summary Narrative
    drawSectionHeading('Page 1 · Executive Summary', 'Executive Summary & Strategic Overview');
    const executiveNarrative = buildExecutiveSummaryNarrative(input, completeness.score, riskScore);
    doc
      .font('Helvetica')
      .fontSize(10)
      .fillColor(COLORS.ink)
      .text(executiveNarrative, 48, doc.y, {
        width: contentWidth,
        align: 'left',
        lineGap: 3,
      });
    doc.moveDown(0.9);

    // Project Objectives
    const objectives = input.structuredBrief?.objectives ?? [];
    drawBulletListCard(
      'Project Objectives',
      objectives,
      'Project objectives have not yet been formally itemized in the structured brief.'
    );

    // Brief Summary of Main Outstanding Concerns
    const outstandingConcerns: string[] = [];
    for (const r of (input.riskAnalysis?.risks ?? [])
      .filter((x) => x.status !== 'DISMISSED')
      .slice(0, 3)) {
      outstandingConcerns.push(`[${r.severity.toUpperCase()} RISK] ${r.title}: ${r.explanation}`);
    }
    for (const m of input.content.missing.slice(0, 3)) {
      outstandingConcerns.push(`[MISSING · ${m.category}] ${m.decisionNeeded}`);
    }
    for (const u of input.content.unclear.slice(0, 2)) {
      outstandingConcerns.push(`[UNCLEAR · ${u.category}] ${u.requirement} (${u.reason})`);
    }
    drawBulletListCard(
      'Main Outstanding Concerns & Pre-Implementation Priorities',
      outstandingConcerns,
      'No outstanding concerns or unresolved decisions remain.'
    );

    // =========================================================================
    // PAGE 2 — SCOPE AND REQUIREMENTS
    // =========================================================================
    startSectionPage();
    drawSectionHeading('Page 2 · Scope & Requirements', 'Scope Baseline & Requirement Evidence');

    // Confirmed Requirements
    doc
      .font('Helvetica-Bold')
      .fontSize(11)
      .fillColor(COLORS.emerald)
      .text(`Confirmed Requirements (${input.content.confirmed.length})`, 48, doc.y);
    doc.moveDown(0.35);

    if (input.content.confirmed.length === 0) {
      drawCalloutBox(
        'No Confirmed Requirements',
        [{ text: 'No explicit technical or functional requirements were confirmed in the source.' }],
        { bg: COLORS.bgLight, border: COLORS.borderSoft, accent: COLORS.subtle }
      );
    } else {
      for (const item of input.content.confirmed) {
        drawCalloutBox(
          item.category.toUpperCase(),
          [
            { text: item.requirement },
            { label: 'Source Quote', text: `"${item.sourceQuote}"`, italic: true },
          ],
          { bg: COLORS.emeraldBg, border: '#A7F3D0', accent: COLORS.emerald }
        );
      }
    }

    // Agreed Deliverables
    const deliverables = input.structuredBrief?.deliverables ?? [];
    drawBulletListCard(
      `Agreed Deliverables (${deliverables.length})`,
      deliverables,
      'Deliverables have not yet been formally confirmed in a structured specification.'
    );

    // Unclear Requirements
    ensureSpace(40);
    doc
      .font('Helvetica-Bold')
      .fontSize(11)
      .fillColor(COLORS.amber)
      .text(`Unclear Requirements (${input.content.unclear.length})`, 48, doc.y);
    doc.moveDown(0.35);

    if (input.content.unclear.length === 0) {
      drawCalloutBox(
        'No Unclear Items',
        [{ text: 'No ambiguous requirements remain.' }],
        { bg: COLORS.bgLight, border: COLORS.borderSoft, accent: COLORS.subtle }
      );
    } else {
      for (const item of input.content.unclear) {
        drawCalloutBox(
          `${item.category.toUpperCase()} · AMBIGUOUS`,
          [
            { text: item.requirement },
            { label: 'Reason for Uncertainty', text: item.reason },
            { label: 'Source Quote', text: `"${item.sourceQuote}"`, italic: true },
          ],
          { bg: COLORS.amberBg, border: '#FDE68A', accent: COLORS.amber }
        );
      }
    }

    // Missing Information
    ensureSpace(40);
    doc
      .font('Helvetica-Bold')
      .fontSize(11)
      .fillColor(COLORS.orange)
      .text(`Missing Information (${input.content.missing.length})`, 48, doc.y);
    doc.moveDown(0.35);

    if (input.content.missing.length === 0) {
      drawCalloutBox(
        'No Missing Decisions',
        [{ text: 'All core scope decisions have been addressed.' }],
        { bg: COLORS.bgLight, border: COLORS.borderSoft, accent: COLORS.subtle }
      );
    } else {
      for (const item of input.content.missing) {
        drawCalloutBox(
          `${item.category.toUpperCase()} · MISSING DECISION`,
          [
            { text: item.decisionNeeded },
            { label: 'Why It Matters', text: item.whyItMatters },
          ],
          { bg: COLORS.orangeBg, border: '#FED7AA', accent: COLORS.orange }
        );
      }
    }

    // Immutable Original Client Request
    drawCalloutBox(
      'Original Client Request (Immutable Source of Truth)',
      [{ text: input.originalText }],
      { bg: COLORS.bgLight, border: COLORS.border, accent: COLORS.purple }
    );

    // =========================================================================
    // PAGE 3 — RISK ASSESSMENT AND RECOMMENDATIONS
    // =========================================================================
    startSectionPage();
    drawSectionHeading(
      'Page 3 · Risk Assessment',
      'Deterministic Risk Score, Factors & Mitigations'
    );

    const p3RiskPal = riskPalette(riskScore.level);
    drawCalloutBox(
      `OVERALL RISK SCORE: ${riskScore.score}/100 — ${riskScore.levelLabel.toUpperCase()} RISK`,
      [
        { text: riskScore.methodology },
        ...(input.riskAnalysis?.overallAssessment
          ? [{ label: 'Qualitative Summary', text: input.riskAnalysis.overallAssessment }]
          : []),
      ],
      { bg: p3RiskPal.bg, border: p3RiskPal.border, accent: p3RiskPal.fg }
    );

    // Risk Factor Breakdown Table
    ensureSpace(140);
    doc
      .font('Helvetica-Bold')
      .fontSize(10.5)
      .fillColor(COLORS.ink)
      .text('Risk Score Factor Breakdown', 48, doc.y);
    doc.moveDown(0.35);

    const tableTop = doc.y;
    doc.rect(48, tableTop, contentWidth, 20).fill(COLORS.darkBrand);
    doc
      .font('Helvetica-Bold')
      .fontSize(8)
      .fillColor('#F8FAFC')
      .text('RISK FACTOR', 56, tableTop + 6, { width: 175 })
      .text('POINTS', 235, tableTop + 6, { width: 65, align: 'center' })
      .text('EVIDENCE / RATIONALE', 308, tableTop + 6, { width: contentWidth - 266 });

    let rowY = tableTop + 20;
    for (let i = 0; i < riskScore.factors.length; i += 1) {
      const f = riskScore.factors[i];
      const rowH = Math.max(
        20,
        doc.font('Helvetica').fontSize(8.5).heightOfString(f.detail, {
          width: contentWidth - 266,
        }) + 10
      );
      if (rowY + rowH > bottomLimit) {
        doc.addPage();
        rowY = 72;
      }
      doc
        .rect(48, rowY, contentWidth, rowH)
        .fillAndStroke(i % 2 === 0 ? COLORS.white : COLORS.bgLight, COLORS.borderSoft);
      doc
        .font('Helvetica-Bold')
        .fontSize(8.5)
        .fillColor(COLORS.ink)
        .text(f.label, 56, rowY + 5, { width: 175 });
      doc
        .font('Helvetica-Bold')
        .fontSize(8.5)
        .fillColor(f.points > 0 ? COLORS.orange : COLORS.subtle)
        .text(`${f.points} / ${f.maxPoints}`, 235, rowY + 5, { width: 65, align: 'center' });
      doc
        .font('Helvetica')
        .fontSize(8.5)
        .fillColor(COLORS.muted)
        .text(f.detail, 308, rowY + 5, { width: contentWidth - 266 });
      rowY += rowH;
    }
    doc.y = rowY + 14;

    // Individual Risk Factors
    const risks = input.riskAnalysis?.risks ?? [];
    ensureSpace(40);
    doc
      .font('Helvetica-Bold')
      .fontSize(10.5)
      .fillColor(COLORS.ink)
      .text(`Individual Risk Factors (${risks.length})`, 48, doc.y);
    doc.moveDown(0.35);

    if (risks.length === 0) {
      drawCalloutBox(
        'No Specific Risk Observations Recorded',
        [
          {
            text: 'No AI risk assessment observations were recorded on this brief version. The deterministic risk score above reflects requirement completeness and unresolved scope gaps.',
          },
        ],
        { bg: COLORS.bgLight, border: COLORS.borderSoft, accent: COLORS.subtle }
      );
    } else {
      for (const risk of risks) {
        const sPal = severityPalette(risk.severity);
        drawCalloutBox(
          `${risk.severity.toUpperCase()} SEVERITY · ${formatRiskType(risk.type).toUpperCase()} · STATUS: ${risk.status}`,
          [
            { label: 'Risk', text: risk.title },
            { label: 'Explanation', text: risk.explanation },
            {
              label: 'Potential Business Impact',
              text:
                risk.impact ||
                'May introduce schedule variance, scope creep, or rework if left unresolved.',
            },
            { label: 'Recommended Mitigation', text: risk.suggestedAction },
          ],
          { bg: COLORS.white, border: COLORS.border, accent: sPal.fg }
        );
      }
    }

    // Dependencies, Constraints & Recommendations
    const deps = input.structuredBrief?.dependencies ?? [];
    const constraints = input.structuredBrief?.constraints ?? [];
    if (deps.length > 0 || constraints.length > 0) {
      drawBulletListCard(
        'Dependencies & Constraints',
        [
          ...deps.map((d) => `Dependency: ${d}`),
          ...constraints.map((c) => `Constraint: ${c}`),
        ],
        'No external dependencies or constraints specified.'
      );
    }

    drawBulletListCard(
      'Implementation Recommendations',
      buildRecommendations(input),
      'Proceed with baseline execution.'
    );

    // =========================================================================
    // PAGE 4 — STRUCTURED SPECIFICATION AND APPROVAL
    // =========================================================================
    startSectionPage();
    drawSectionHeading(
      'Page 4 · Specification & Approval',
      'Structured Project Specification & Sign-Off'
    );

    const sb = input.structuredBrief;
    drawCalloutBox(
      'Project Overview',
      [
        {
          text:
            sb?.overview ||
            input.content.projectSummary ||
            'No overview recorded.',
        },
      ],
      { bg: COLORS.bgLight, border: COLORS.borderSoft, accent: COLORS.purple }
    );

    drawBulletListCard(
      'Confirmed Features & Scope',
      sb?.confirmedFeatures ?? input.content.confirmed.map((c) => c.requirement),
      'No confirmed features itemized yet.'
    );

    drawBulletListCard(
      'Deliverables',
      sb?.deliverables ?? [],
      'Not yet formally specified in structured specification.'
    );

    drawBulletListCard(
      'Acceptance Criteria',
      sb?.acceptanceCriteria ?? [],
      'Acceptance criteria have not yet been formally defined.'
    );

    // Timeline & Budget transparency block
    const budgetMissing = input.content.missing.filter((m) => m.category === 'budget');
    const budgetUnclear = input.content.unclear.filter((u) => u.category === 'budget');
    const budgetConfirmed = input.content.confirmed.filter((c) => c.category === 'budget');
    const timelineText =
      sb && sb.agreedDeadlines.length > 0
        ? sb.agreedDeadlines.join('; ')
        : 'Not confirmed in source requirements.';
    const budgetText =
      budgetConfirmed.length > 0
        ? budgetConfirmed.map((b) => b.requirement).join('; ')
        : budgetUnclear.length > 0
        ? `Unclear (${budgetUnclear.map((b) => b.requirement).join('; ')})`
        : budgetMissing.length > 0
        ? 'Not confirmed (flagged as missing budget decision).'
        : 'Not confirmed in source requirements.';

    drawCalloutBox(
      'Timeline & Budget Status',
      [
        { label: 'Agreed Timeline / Deadlines', text: timelineText },
        { label: 'Budget Status', text: budgetText },
      ],
      { bg: COLORS.bgLight, border: COLORS.borderSoft, accent: COLORS.cyanDark }
    );

    // Unresolved Decisions
    const unresolvedLines =
      sb && sb.unresolvedItems.length > 0
        ? sb.unresolvedItems.map((u) => `[${u.status}] ${u.topic}: ${u.detail}`)
        : [
            ...input.content.unclear.map((u) => `[UNCLEAR] ${u.requirement} — ${u.reason}`),
            ...input.content.missing.map(
              (m) => `[MISSING] ${m.decisionNeeded} — ${m.whyItMatters}`
            ),
          ];

    drawBulletListCard(
      `Unresolved Decisions (${unresolvedLines.length})`,
      unresolvedLines,
      'No unresolved decisions remain.'
    );

    // Formal Approval Sign-off Box
    drawCalloutBox(
      'Formal Approval & Governance Record',
      [
        { label: 'Approval Status', text: 'APPROVED' },
        {
          label: 'Approved By',
          text: input.approvedByEmail
            ? `${input.approvedByName} (${input.approvedByEmail})`
            : input.approvedByName,
        },
        { label: 'Approval Timestamp', text: input.approvedAt.toLocaleString() },
        { label: 'Brief Version', text: `v${input.briefVersion}` },
        { label: 'Report Version', text: `v${input.reportVersion}` },
        { label: 'Report ID', text: input.reportId },
      ],
      { bg: COLORS.emeraldBg, border: '#A7F3D0', accent: COLORS.emerald }
    );

    // =========================================================================
    // HEADER (pages 2+) & FOOTER (all pages) + PAGE NUMBERS
    // Temporarily zero out page margins while writing headers/footers so
    // PDFKit never triggers automatic overflow addPage() calls.
    // =========================================================================
    const range = doc.bufferedPageRange();
    const totalPages = range.count;
    for (let i = range.start; i < range.start + totalPages; i += 1) {
      doc.switchToPage(i);
      const prevMargins = { ...doc.page.margins };
      doc.page.margins.top = 0;
      doc.page.margins.bottom = 0;

      const pageNum = i - range.start + 1;

      if (pageNum > 1) {
        drawZeroGuessLogo(doc, 48, 22, 16, 'dark');
        doc
          .font('Helvetica')
          .fontSize(8)
          .fillColor(COLORS.subtle)
          .text(
            `${input.projectTitle} · Report v${input.reportVersion} · Approved`,
            210,
            27,
            { width: contentWidth - 162, align: 'right', lineBreak: false }
          );
        doc
          .moveTo(48, 44)
          .lineTo(48 + contentWidth, 44)
          .lineWidth(0.6)
          .stroke(COLORS.borderSoft);
      }

      const footerY = doc.page.height - 38;
      doc
        .moveTo(48, footerY - 6)
        .lineTo(48 + contentWidth, footerY - 6)
        .lineWidth(0.6)
        .stroke(COLORS.borderSoft);
      doc
        .font('Helvetica')
        .fontSize(8)
        .fillColor(COLORS.subtle)
        .text(
          `ZEROGUESS — Project Scope & Requirement Report · Generated ${input.generatedAt.toLocaleDateString()}`,
          48,
          footerY,
          { width: contentWidth - 90, lineBreak: false }
        );
      doc
        .font('Helvetica-Bold')
        .fontSize(8)
        .fillColor(COLORS.muted)
        .text(`Page ${pageNum} of ${totalPages}`, 48 + contentWidth - 85, footerY, {
          width: 85,
          align: 'right',
          lineBreak: false,
        });

      doc.page.margins.top = prevMargins.top;
      doc.page.margins.bottom = prevMargins.bottom;
    }

    doc.end();
  });
}
