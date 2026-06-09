import {
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InterviewVisualSignal, VisualSignalPhase } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PlatformSettingsService } from '../admin/platform-settings.service';
import { SubmitVisualSignalsDto } from './dto/visual-signal.dto';

export interface VisualSignalSummary {
  sampleCount: number;
  coverageMs: number;
  source: string;
  overall: VisualSignalAggregate;
  candidateAnswering: VisualSignalAggregate | null;
  aiSpeaking: VisualSignalAggregate | null;
  highNervousnessWindows: VisualSignalWindowSummary[];
  lowConfidenceWindows: VisualSignalWindowSummary[];
  notes: string[];
}

interface VisualSignalAggregate {
  confidenceScore: number;
  nervousnessScore: number;
  uncertaintyScore: number;
  attentionScore: number;
  facePresentRatio: number;
  lightingQuality: number;
  motionScore: number;
}

interface VisualSignalWindowSummary {
  startedAtMs: number;
  endedAtMs: number;
  phase: VisualSignalPhase;
  confidenceScore: number;
  nervousnessScore: number;
  uncertaintyScore: number;
}

@Injectable()
export class VisualSignalsService {
  private readonly logger = new Logger(VisualSignalsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly platformSettings: PlatformSettingsService,
  ) {}

  /**
   * Persist compact browser-side visual affect windows for one interview.
   * Ownership is enforced against the Interview row. Raw camera frames are
   * never accepted or stored by this API.
   */
  async record(
    interviewId: string,
    candidateId: string,
    dto: SubmitVisualSignalsDto,
  ): Promise<{ accepted: number }> {
    if (!(await this.platformSettings.isVisualAffectEnabled())) {
      return { accepted: 0 };
    }

    const interview = await this.prisma.interview.findUnique({
      where: { id: interviewId },
      select: { id: true, candidateId: true },
    });
    if (!interview) {
      throw new NotFoundException(`Interview ${interviewId} not found`);
    }
    if (interview.candidateId !== candidateId) {
      throw new ForbiddenException(
        'You may only submit visual signals for your own interviews',
      );
    }

    const rows = dto.windows
      .filter((window) => window.endedAtMs > window.startedAtMs)
      .map((window) => ({
        interviewId,
        candidateId,
        phase: window.phase,
        startedAtMs: window.startedAtMs,
        endedAtMs: window.endedAtMs,
        source: window.source,
        facePresentRatio: window.facePresentRatio,
        attentionScore: window.attentionScore,
        confidenceScore: window.confidenceScore,
        nervousnessScore: window.nervousnessScore,
        uncertaintyScore: window.uncertaintyScore,
        lightingQuality: window.lightingQuality,
        motionScore: window.motionScore,
      }));

    if (rows.length === 0) return { accepted: 0 };

    await this.prisma.interviewVisualSignal.createMany({ data: rows });
    this.logger.log(
      `Stored ${rows.length} visual signal window(s) for interview ${interviewId}`,
    );
    return { accepted: rows.length };
  }

  /**
   * Build the evaluation-facing visual summary. The evaluator treats this as
   * supporting evidence only: the transcript remains the source of truth.
   */
  async summarize(interviewId: string): Promise<VisualSignalSummary | null> {
    const rows = await this.prisma.interviewVisualSignal.findMany({
      where: { interviewId },
      orderBy: { startedAtMs: 'asc' },
    });
    if (rows.length < 3) return null;

    const candidateRows = rows.filter(
      (row) => row.phase === VisualSignalPhase.CANDIDATE_ANSWERING,
    );
    const aiRows = rows.filter(
      (row) => row.phase === VisualSignalPhase.AI_SPEAKING,
    );
    const coverageMs = rows.reduce(
      (sum, row) => sum + Math.max(0, row.endedAtMs - row.startedAtMs),
      0,
    );
    const overall = aggregate(rows);
    const candidateAnswering =
      candidateRows.length > 0 ? aggregate(candidateRows) : null;
    const aiSpeaking = aiRows.length > 0 ? aggregate(aiRows) : null;
    const highNervousnessWindows = rows
      .filter((row) => row.nervousnessScore >= 70)
      .slice(0, 6)
      .map(toWindowSummary);
    const lowConfidenceWindows = rows
      .filter((row) => row.confidenceScore <= 45)
      .slice(0, 6)
      .map(toWindowSummary);

    return {
      sampleCount: rows.length,
      coverageMs,
      source: Array.from(new Set(rows.map((row) => row.source))).join(', '),
      overall,
      candidateAnswering,
      aiSpeaking,
      highNervousnessWindows,
      lowConfidenceWindows,
      notes: notesFor(overall, candidateAnswering, coverageMs),
    };
  }
}

function aggregate(rows: InterviewVisualSignal[]): VisualSignalAggregate {
  const avg = (selector: (row: InterviewVisualSignal) => number): number =>
    Math.round(rows.reduce((sum, row) => sum + selector(row), 0) / rows.length);
  return {
    confidenceScore: avg((row) => row.confidenceScore),
    nervousnessScore: avg((row) => row.nervousnessScore),
    uncertaintyScore: avg((row) => row.uncertaintyScore),
    attentionScore: avg((row) => row.attentionScore),
    facePresentRatio:
      Math.round(
        (rows.reduce((sum, row) => sum + row.facePresentRatio, 0) /
          rows.length) *
          100,
      ) / 100,
    lightingQuality: avg((row) => row.lightingQuality),
    motionScore: avg((row) => row.motionScore),
  };
}

function toWindowSummary(
  row: InterviewVisualSignal,
): VisualSignalWindowSummary {
  return {
    startedAtMs: row.startedAtMs,
    endedAtMs: row.endedAtMs,
    phase: row.phase,
    confidenceScore: row.confidenceScore,
    nervousnessScore: row.nervousnessScore,
    uncertaintyScore: row.uncertaintyScore,
  };
}

function notesFor(
  overall: VisualSignalAggregate,
  candidate: VisualSignalAggregate | null,
  coverageMs: number,
): string[] {
  const notes: string[] = [];
  if (coverageMs < 30_000) {
    notes.push('Limited camera coverage; treat visual signals cautiously.');
  }
  if (overall.facePresentRatio < 0.6) {
    notes.push('Face was not reliably visible for much of the session.');
  }
  if (overall.lightingQuality < 45) {
    notes.push('Lighting was weak, reducing visual-analysis confidence.');
  }
  if (candidate?.confidenceScore != null && candidate.confidenceScore >= 70) {
    notes.push('Candidate appeared visually composed during answer windows.');
  }
  if (candidate?.nervousnessScore != null && candidate.nervousnessScore >= 65) {
    notes.push('Candidate showed elevated nervousness during answer windows.');
  }
  if (candidate?.uncertaintyScore != null && candidate.uncertaintyScore >= 65) {
    notes.push('Candidate showed visible uncertainty while answering.');
  }
  return notes.length > 0
    ? notes
    : ['Visual delivery signals were stable and usable.'];
}
