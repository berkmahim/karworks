import { mock, mockDeep, mockReset } from 'jest-mock-extended';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { RetentionService } from './retention.service';

const prisma = mockDeep<PrismaService>();
const audit = mock<AuditService>();

beforeEach(() => {
  mockReset(prisma);
  mockReset(audit);
});

const ORG = 'org_1';
const NOW = new Date('2025-09-01T00:00:00.000Z');

function makeFlow(overrides: {
  id: string;
  hrInterviewId?: string | null;
  technicalInterviewId?: string | null;
  codingInterviewId?: string | null;
}) {
  return {
    id: overrides.id,
    hrInterviewId: overrides.hrInterviewId ?? null,
    technicalInterviewId: overrides.technicalInterviewId ?? null,
    codingInterviewId: overrides.codingInterviewId ?? null,
  };
}

describe('RetentionService.runOnce', () => {
  it('deletes completed flows older than retention cutoff and their stage interviews, in one tx', async () => {
    const service = new RetentionService(prisma, audit);
    prisma.recruiterOrgSettings.findMany.mockResolvedValue([
      { clerkOrgId: ORG, retentionDays: 30 },
    ] as never);
    prisma.sequentialInterview.findMany.mockResolvedValue([
      makeFlow({
        id: 'flow_a',
        hrInterviewId: 'iv_hr',
        technicalInterviewId: 'iv_tech',
        codingInterviewId: 'iv_code',
      }),
      makeFlow({
        id: 'flow_b',
        hrInterviewId: null,
        technicalInterviewId: 'iv_tech_b',
        codingInterviewId: null,
      }),
    ] as never);
    prisma.$transaction.mockResolvedValue([] as never);

    const out = await service.runOnce(NOW);

    expect(out.orgsProcessed).toBe(1);
    expect(out.flowsDeleted).toBe(2);
    // 3 ids from flow_a + 1 from flow_b
    expect(out.interviewsDeleted).toBe(4);

    // The cutoff was passed to the query: NOW - 30 days
    const cutoff = new Date(NOW.getTime() - 30 * 24 * 60 * 60 * 1000);
    expect(prisma.sequentialInterview.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          clerkOrgId: ORG,
          completedAt: { lt: cutoff, not: null },
        }),
      }),
    );

    // Tx executed with the parent delete + the child interview delete
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);

    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        clerkOrgId: ORG,
        actorUserId: 'system',
        action: 'retention.delete.batch',
        metadata: expect.objectContaining({
          retentionDays: 30,
          flowsDeleted: 2,
          interviewsDeleted: 4,
        }),
      }),
    );
  });

  it('does nothing for an org with no expired flows', async () => {
    const service = new RetentionService(prisma, audit);
    prisma.recruiterOrgSettings.findMany.mockResolvedValue([
      { clerkOrgId: ORG, retentionDays: 365 },
    ] as never);
    prisma.sequentialInterview.findMany.mockResolvedValue([] as never);

    const out = await service.runOnce(NOW);

    expect(out.flowsDeleted).toBe(0);
    expect(out.interviewsDeleted).toBe(0);
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(audit.record).not.toHaveBeenCalled();
  });

  it('skips orgs with invalid (<= 0) retentionDays and warns', async () => {
    const service = new RetentionService(prisma, audit);
    prisma.recruiterOrgSettings.findMany.mockResolvedValue([
      { clerkOrgId: ORG, retentionDays: 0 },
      { clerkOrgId: 'org_2', retentionDays: -5 },
    ] as never);

    const out = await service.runOnce(NOW);

    expect(out.orgsProcessed).toBe(0);
    expect(prisma.sequentialInterview.findMany).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('omits the interview deleteMany when no flows have any stage ids', async () => {
    const service = new RetentionService(prisma, audit);
    prisma.recruiterOrgSettings.findMany.mockResolvedValue([
      { clerkOrgId: ORG, retentionDays: 30 },
    ] as never);
    prisma.sequentialInterview.findMany.mockResolvedValue([
      makeFlow({ id: 'flow_a' }),
    ] as never);
    prisma.$transaction.mockResolvedValue([] as never);

    const out = await service.runOnce(NOW);

    expect(out.flowsDeleted).toBe(1);
    expect(out.interviewsDeleted).toBe(0);
    // Transaction still runs (parent deleteMany), but with only one op.
    const calls = prisma.$transaction.mock.calls;
    expect(calls.length).toBe(1);
    const ops = calls[0][0];
    expect(Array.isArray(ops) ? ops.length : 0).toBe(1);
  });
});

describe('RetentionService.scheduledSweep', () => {
  it('swallows errors so a bad night never crashes the scheduler', async () => {
    const service = new RetentionService(prisma, audit);
    prisma.recruiterOrgSettings.findMany.mockRejectedValue(
      new Error('boom') as never,
    );
    await expect(service.scheduledSweep()).resolves.toBeUndefined();
  });
});
