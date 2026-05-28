import { mockDeep, mockReset } from 'jest-mock-extended';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from './audit.service';

const prisma = mockDeep<PrismaService>();

beforeEach(() => {
  mockReset(prisma);
});

function makeRow(overrides: {
  id: string;
  actorUserId?: string;
  action?: string;
  targetType?: string;
  targetId?: string;
  metadata?: unknown;
  createdAt?: Date;
}) {
  return {
    id: overrides.id,
    clerkOrgId: 'org_1',
    actorUserId: overrides.actorUserId ?? 'user_a',
    action: overrides.action ?? 'job.create',
    targetType: overrides.targetType ?? 'JobPosting',
    targetId: overrides.targetId ?? 'job_1',
    metadata: overrides.metadata ?? null,
    createdAt: overrides.createdAt ?? new Date('2025-09-01T00:00:00.000Z'),
  };
}

describe('AuditService.list', () => {
  it('paginates with sensible defaults and clamps page size', async () => {
    const service = new AuditService(prisma);
    prisma.auditLog.count.mockResolvedValue(120);
    prisma.auditLog.findMany.mockResolvedValue([makeRow({ id: 'a' })] as never);
    prisma.orgMember.findMany.mockResolvedValue([] as never);

    const out = await service.list('org_1', { page: 2, pageSize: 999 });

    expect(out.page).toBe(2);
    expect(out.pageSize).toBe(200); // clamped
    expect(out.total).toBe(120);
    expect(prisma.auditLog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 200,
        take: 200,
        orderBy: { createdAt: 'desc' },
      }),
    );
  });

  it('applies action / actor / target / date filters', async () => {
    const service = new AuditService(prisma);
    prisma.auditLog.count.mockResolvedValue(0);
    prisma.auditLog.findMany.mockResolvedValue([] as never);
    prisma.orgMember.findMany.mockResolvedValue([] as never);

    await service.list('org_1', {
      action: 'candidate.status.update',
      actorUserId: 'user_a',
      targetType: 'SequentialInterview',
      from: '2025-01-01T00:00:00.000Z',
      to: '2025-12-31T23:59:59.999Z',
    });

    expect(prisma.auditLog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          clerkOrgId: 'org_1',
          action: 'candidate.status.update',
          actorUserId: 'user_a',
          targetType: 'SequentialInterview',
          createdAt: {
            gte: new Date('2025-01-01T00:00:00.000Z'),
            lte: new Date('2025-12-31T23:59:59.999Z'),
          },
        }),
      }),
    );
  });

  it('applies a case-insensitive search across action / target type / target id', async () => {
    const service = new AuditService(prisma);
    prisma.auditLog.count.mockResolvedValue(0);
    prisma.auditLog.findMany.mockResolvedValue([] as never);
    prisma.orgMember.findMany.mockResolvedValue([] as never);

    await service.list('org_1', { search: 'export' });

    const call = prisma.auditLog.findMany.mock.calls[0][0] as {
      where: { OR: unknown[] };
    };
    expect(call.where.OR).toHaveLength(3);
  });

  it('resolves actor emails from OrgMember snapshot and skips synthetic system actor', async () => {
    const service = new AuditService(prisma);
    prisma.auditLog.count.mockResolvedValue(3);
    prisma.auditLog.findMany.mockResolvedValue([
      makeRow({ id: 'a', actorUserId: 'user_a' }),
      makeRow({ id: 'b', actorUserId: 'system' }),
      makeRow({ id: 'c', actorUserId: 'user_b' }),
    ] as never);
    prisma.orgMember.findMany.mockResolvedValue([
      { clerkUserId: 'user_a', email: 'alex@acme.com' },
    ] as never);

    const out = await service.list('org_1');

    const memberCall = prisma.orgMember.findMany.mock.calls[0][0] as {
      where: { clerkUserId: { in: string[] } };
    };
    // 'system' should NOT be in the IN clause
    expect(memberCall.where.clerkUserId.in).toEqual(
      expect.arrayContaining(['user_a', 'user_b']),
    );
    expect(memberCall.where.clerkUserId.in).not.toContain('system');

    expect(out.rows[0].actorEmail).toBe('alex@acme.com');
    expect(out.rows[1].actorEmail).toBeNull(); // system
    expect(out.rows[2].actorEmail).toBeNull(); // not in snapshot
  });
});

describe('AuditService.exportCsv', () => {
  it('emits a header row + one CSV row per audit entry, ignoring pagination', async () => {
    const service = new AuditService(prisma);
    prisma.auditLog.findMany.mockResolvedValue([
      makeRow({
        id: 'a',
        action: 'candidates.export.csv',
        targetType: 'CandidateExport',
        targetId: 'all',
        actorUserId: 'user_a',
        metadata: { count: 12 },
      }),
    ] as never);
    prisma.orgMember.findMany.mockResolvedValue([
      { clerkUserId: 'user_a', email: 'alex@acme.com' },
    ] as never);
    prisma.auditLog.create.mockResolvedValue({} as never);

    const csv = await service.exportCsv('org_1', 'user_a', {});

    const lines = csv.split('\n');
    expect(lines[0]).toContain('createdAt');
    expect(lines[0]).toContain('actorEmail');
    expect(lines).toHaveLength(2);
    expect(lines[1]).toContain('candidates.export.csv');
    expect(lines[1]).toContain('alex@acme.com');
    // metadata JSON gets stringified and quote-escaped
    expect(lines[1]).toContain('""count"":12');
  });

  it('records a meta audit event so downloads are themselves traceable', async () => {
    const service = new AuditService(prisma);
    prisma.auditLog.findMany.mockResolvedValue([] as never);
    prisma.orgMember.findMany.mockResolvedValue([] as never);
    prisma.auditLog.create.mockResolvedValue({} as never);

    await service.exportCsv('org_1', 'user_a', { action: 'job.create' });

    // The exportCsv method fires audit.record asynchronously (void),
    // so wait one tick for the microtask to flush.
    await Promise.resolve();
    await Promise.resolve();

    expect(prisma.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'audit.export.csv',
          targetType: 'AuditExport',
          targetId: 'org_1',
          actorUserId: 'user_a',
        }),
      }),
    );
  });
});

describe('AuditService.record', () => {
  it('swallows DB errors so audit logging never breaks the host action', async () => {
    const service = new AuditService(prisma);
    prisma.auditLog.create.mockRejectedValue(new Error('boom'));

    await expect(
      service.record({
        clerkOrgId: 'org_1',
        actorUserId: 'user_a',
        action: 'job.create',
        targetType: 'JobPosting',
        targetId: 'job_1',
      }),
    ).resolves.toBeUndefined();
  });
});
