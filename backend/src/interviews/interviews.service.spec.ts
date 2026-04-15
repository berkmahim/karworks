import { Test, TestingModule } from '@nestjs/testing';
import { InterviewsService } from './interviews.service';
import { PrismaService } from '../prisma/prisma.service';
import { InterviewStatus } from '@prisma/client';
import type { Interview } from '@prisma/client';

// ---------------------------------------------------------------------------
// Fixture
// ---------------------------------------------------------------------------

const MOCK_INTERVIEW_ID = '550e8400-e29b-41d4-a716-446655440000';
const MOCK_JOB_ID = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890';
const MOCK_CANDIDATE_ID = 'user_abc123';

function makeMockInterview(overrides: Partial<Interview> = {}): Interview {
  return {
    id: MOCK_INTERVIEW_ID,
    candidateId: MOCK_CANDIDATE_ID,
    jobId: null,
    status: InterviewStatus.PENDING,
    transcript: null,
    videoUrl: null,
    createdAt: new Date('2026-04-15T10:00:00Z'),
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// PrismaService mock
// ---------------------------------------------------------------------------

const mockPrismaService = {
  interview: {
    create: jest.fn(),
  },
};

// ---------------------------------------------------------------------------
// Test suite
// ---------------------------------------------------------------------------

describe('InterviewsService', () => {
  let service: InterviewsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InterviewsService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<InterviewsService>(InterviewsService);
    jest.clearAllMocks();
  });

  // ── create ──────────────────────────────────────────────────────────────

  describe('create', () => {
    it('creates an interview and returns a DTO with the correct candidateId', async () => {
      const mockInterview = makeMockInterview();
      mockPrismaService.interview.create.mockResolvedValue(mockInterview);

      const result = await service.create(MOCK_CANDIDATE_ID, {});

      expect(result.id).toBe(MOCK_INTERVIEW_ID);
      expect(result.candidateId).toBe(MOCK_CANDIDATE_ID);
      expect(result.status).toBe(InterviewStatus.PENDING);
    });

    it('always passes status PENDING to prisma regardless of input', async () => {
      const mockInterview = makeMockInterview();
      mockPrismaService.interview.create.mockResolvedValue(mockInterview);

      await service.create(MOCK_CANDIDATE_ID, {});

      expect(mockPrismaService.interview.create).toHaveBeenCalledWith({
        data: {
          candidateId: MOCK_CANDIDATE_ID,
          jobId: null,
          status: InterviewStatus.PENDING,
        },
      });
    });

    it('passes jobId when provided', async () => {
      const mockInterview = makeMockInterview({ jobId: MOCK_JOB_ID });
      mockPrismaService.interview.create.mockResolvedValue(mockInterview);

      const result = await service.create(MOCK_CANDIDATE_ID, {
        jobId: MOCK_JOB_ID,
      });

      expect(mockPrismaService.interview.create).toHaveBeenCalledWith({
        data: {
          candidateId: MOCK_CANDIDATE_ID,
          jobId: MOCK_JOB_ID,
          status: InterviewStatus.PENDING,
        },
      });
      expect(result.jobId).toBe(MOCK_JOB_ID);
    });

    it('passes null jobId when dto.jobId is undefined', async () => {
      mockPrismaService.interview.create.mockResolvedValue(makeMockInterview());

      await service.create(MOCK_CANDIDATE_ID, {});

      const createCall = mockPrismaService.interview.create.mock.calls[0][0] as {
        data: { jobId: unknown };
      };
      expect(createCall.data.jobId).toBeNull();
    });

    it('candidateId comes from the service argument, NOT from dto', async () => {
      // Simulate a spoofed DTO that tries to set a different candidateId.
      // The service must ignore it — candidateId is always the auth sub.
      const attackerCandidateId = 'user_attacker';
      const spoofedDto = { jobId: undefined } as Record<string, unknown>;
      spoofedDto['candidateId'] = attackerCandidateId; // should be ignored

      mockPrismaService.interview.create.mockResolvedValue(
        makeMockInterview({ candidateId: MOCK_CANDIDATE_ID }),
      );

      await service.create(MOCK_CANDIDATE_ID, spoofedDto as { jobId?: string });

      const createCall = mockPrismaService.interview.create.mock.calls[0][0] as {
        data: { candidateId: string };
      };
      // The candidateId in the Prisma call must be from the auth context
      expect(createCall.data.candidateId).toBe(MOCK_CANDIDATE_ID);
      expect(createCall.data.candidateId).not.toBe(attackerCandidateId);
    });

    it('returns a DTO containing the UUID returned by Prisma', async () => {
      const customId = 'custom-uuid-1234-5678-abcd-ef0123456789';
      mockPrismaService.interview.create.mockResolvedValue(
        makeMockInterview({ id: customId }),
      );

      const result = await service.create(MOCK_CANDIDATE_ID, {});

      expect(result.id).toBe(customId);
    });

    it('propagates Prisma errors', async () => {
      mockPrismaService.interview.create.mockRejectedValue(
        new Error('DB connection lost'),
      );

      await expect(service.create(MOCK_CANDIDATE_ID, {})).rejects.toThrow(
        'DB connection lost',
      );
    });
  });
});
