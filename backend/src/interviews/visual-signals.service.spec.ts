import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { VisualSignalPhase } from '@prisma/client';
import { mockDeep, mockReset } from 'jest-mock-extended';
import { PrismaService } from '../prisma/prisma.service';
import { VisualSignalsService } from './visual-signals.service';

const INTERVIEW_ID = '550e8400-e29b-41d4-a716-446655440000';
const CANDIDATE_ID = 'user_candidate';

describe('VisualSignalsService', () => {
  let service: VisualSignalsService;
  const prisma = mockDeep<PrismaService>();
  const originalVisualAffectFlag = process.env.VISUAL_AFFECT_ENABLED;

  beforeEach(async () => {
    process.env.VISUAL_AFFECT_ENABLED = 'true';
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        VisualSignalsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get(VisualSignalsService);
  });

  afterEach(() => {
    mockReset(prisma);
    if (originalVisualAffectFlag === undefined) {
      delete process.env.VISUAL_AFFECT_ENABLED;
    } else {
      process.env.VISUAL_AFFECT_ENABLED = originalVisualAffectFlag;
    }
  });

  it('no-ops when visual affect is disabled', async () => {
    process.env.VISUAL_AFFECT_ENABLED = 'false';

    await expect(
      service.record(INTERVIEW_ID, CANDIDATE_ID, { windows: [] }),
    ).resolves.toEqual({ accepted: 0 });

    expect(prisma.interview.findUnique).not.toHaveBeenCalled();
    expect(prisma.interviewVisualSignal.createMany).not.toHaveBeenCalled();
  });

  it('stores owned compact visual-signal windows', async () => {
    prisma.interview.findUnique.mockResolvedValue({
      id: INTERVIEW_ID,
      candidateId: CANDIDATE_ID,
    });
    prisma.interviewVisualSignal.createMany.mockResolvedValue({ count: 1 });

    await expect(
      service.record(INTERVIEW_ID, CANDIDATE_ID, {
        windows: [
          {
            phase: VisualSignalPhase.CANDIDATE_ANSWERING,
            startedAtMs: 1000,
            endedAtMs: 6000,
            source: 'browser-face-detector-v1',
            facePresentRatio: 1,
            attentionScore: 84,
            confidenceScore: 71,
            nervousnessScore: 25,
            uncertaintyScore: 31,
            lightingQuality: 80,
            motionScore: 20,
          },
        ],
      }),
    ).resolves.toEqual({ accepted: 1 });

    expect(prisma.interviewVisualSignal.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          interviewId: INTERVIEW_ID,
          candidateId: CANDIDATE_ID,
          phase: VisualSignalPhase.CANDIDATE_ANSWERING,
          confidenceScore: 71,
        }),
      ],
    });
  });

  it('rejects cross-candidate submissions', async () => {
    prisma.interview.findUnique.mockResolvedValue({
      id: INTERVIEW_ID,
      candidateId: 'other_user',
    });

    await expect(
      service.record(INTERVIEW_ID, CANDIDATE_ID, { windows: [] }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('throws 404 when the interview is missing', async () => {
    prisma.interview.findUnique.mockResolvedValue(null);

    await expect(
      service.record(INTERVIEW_ID, CANDIDATE_ID, { windows: [] }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('summarizes overall and candidate-answering visual signals', async () => {
    prisma.interviewVisualSignal.findMany.mockResolvedValue([
      makeSignal(0, 5000, VisualSignalPhase.AI_SPEAKING, {
        confidenceScore: 65,
        nervousnessScore: 30,
        uncertaintyScore: 35,
      }),
      makeSignal(5000, 10000, VisualSignalPhase.CANDIDATE_ANSWERING, {
        confidenceScore: 42,
        nervousnessScore: 76,
        uncertaintyScore: 70,
      }),
      makeSignal(10000, 15000, VisualSignalPhase.CANDIDATE_ANSWERING, {
        confidenceScore: 50,
        nervousnessScore: 68,
        uncertaintyScore: 66,
      }),
    ]);

    const summary = await service.summarize(INTERVIEW_ID);

    expect(summary?.sampleCount).toBe(3);
    expect(summary?.candidateAnswering?.nervousnessScore).toBe(72);
    expect(summary?.highNervousnessWindows).toHaveLength(1);
    expect(summary?.lowConfidenceWindows).toHaveLength(1);
    expect(summary?.notes).toContain(
      'Limited camera coverage; treat visual signals cautiously.',
    );
  });

  it('returns null when there is not enough camera coverage', async () => {
    prisma.interviewVisualSignal.findMany.mockResolvedValue([
      makeSignal(0, 5000, VisualSignalPhase.CANDIDATE_ANSWERING),
    ]);

    await expect(service.summarize(INTERVIEW_ID)).resolves.toBeNull();
  });
});

function makeSignal(
  startedAtMs: number,
  endedAtMs: number,
  phase: VisualSignalPhase,
  overrides: Partial<{
    confidenceScore: number;
    nervousnessScore: number;
    uncertaintyScore: number;
  }> = {},
) {
  return {
    id: `${startedAtMs}`,
    interviewId: INTERVIEW_ID,
    candidateId: CANDIDATE_ID,
    phase,
    startedAtMs,
    endedAtMs,
    source: 'browser-face-detector-v1',
    facePresentRatio: 1,
    attentionScore: 80,
    confidenceScore: overrides.confidenceScore ?? 70,
    nervousnessScore: overrides.nervousnessScore ?? 30,
    uncertaintyScore: overrides.uncertaintyScore ?? 35,
    lightingQuality: 78,
    motionScore: 20,
    createdAt: new Date('2026-05-31T00:00:00.000Z'),
  };
}
