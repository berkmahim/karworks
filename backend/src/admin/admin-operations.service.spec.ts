import { NotFoundException } from '@nestjs/common';
import {
  CandidatePipelineStatus,
  JobWorkMode,
  JobVisibility,
  OrganizationAccountStatus,
  PlatformAdminRole,
  PlatformAdminStatus,
  TranscriptVisibility,
} from '@prisma/client';
import { DeepMockProxy, mockDeep, mockReset } from 'jest-mock-extended';
import { AuditService } from '../audit/audit.service';
import { OrgMembersService } from '../org/org-members.service';
import { PrismaService } from '../prisma/prisma.service';
import { type PlatformAdminActor } from './admin-actor';
import { AdminOperationsService } from './admin-operations.service';

const FIXED_DATE = new Date('2026-06-18T10:00:00.000Z');

const actor: PlatformAdminActor = {
  adminId: 'adm_ops',
  email: 'ops@karworks.ai',
  clerkUserId: 'user_ops',
  role: PlatformAdminRole.OPERATIONS,
  status: PlatformAdminStatus.ACTIVE,
  source: 'db',
};

describe('AdminOperationsService', () => {
  let service: AdminOperationsService;
  let prisma: DeepMockProxy<PrismaService>;
  const audit = { record: jest.fn().mockResolvedValue(undefined) };
  const orgMembers = { countForOrg: jest.fn().mockResolvedValue(7) };

  beforeEach(() => {
    prisma = mockDeep<PrismaService>();
    service = new AdminOperationsService(
      prisma,
      audit as unknown as AuditService,
      orgMembers as unknown as OrgMembersService,
    );
  });

  afterEach(() => {
    mockReset(prisma);
    audit.record.mockClear();
    orgMembers.countForOrg.mockClear();
  });

  it('updates candidate pipeline review with platform admin attribution', async () => {
    prisma.sequentialInterview.findUnique
      .mockResolvedValueOnce({ id: 'seq_1', clerkOrgId: 'org_1' } as never)
      .mockResolvedValueOnce({
        id: 'seq_1',
        candidateId: 'user_1',
        clerkOrgId: 'org_1',
        jobId: 'job_1',
        status: 'COMPLETED',
        createdAt: FIXED_DATE,
        completedAt: FIXED_DATE,
        candidate: {
          id: 'user_1',
          email: 'candidate@acme.test',
          targetRole: 'Engineer',
        },
        job: { id: 'job_1', title: 'Senior Engineer' },
        recruiterReview: {
          pipelineStatus: CandidatePipelineStatus.SHORTLISTED,
          note: 'Strong systems signal',
        },
      } as never);
    prisma.recruiterCandidateReview.upsert.mockResolvedValue({} as never);
    prisma.interview.findMany.mockResolvedValue([] as never);

    const result = await service.updateCandidateReview('seq_1', actor, {
      pipelineStatus: CandidatePipelineStatus.SHORTLISTED,
      note: 'Strong systems signal',
    });

    expect(result.pipelineStatus).toBe(CandidatePipelineStatus.SHORTLISTED);
    expect(prisma.recruiterCandidateReview.upsert).toHaveBeenCalledWith({
      where: { sequentialInterviewId: 'seq_1' },
      create: expect.objectContaining({ updatedByUserId: actor.adminId }),
      update: expect.objectContaining({ updatedByUserId: actor.adminId }),
    });
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        actorAdminId: actor.adminId,
        action: 'admin.candidate.review.update',
      }),
    );
  });

  it('404s candidate review updates for unknown pipelines', async () => {
    prisma.sequentialInterview.findUnique.mockResolvedValue(null);

    await expect(
      service.updateCandidateReview('missing', actor, {
        pipelineStatus: CandidatePipelineStatus.REJECTED,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('suspends organization settings and returns current seat usage', async () => {
    prisma.recruiterOrgSettings.upsert.mockResolvedValue({
      clerkOrgId: 'org_1',
      status: OrganizationAccountStatus.SUSPENDED,
      suspendedAt: FIXED_DATE,
      suspensionReason: 'billing hold',
      suspendedByAdminId: actor.adminId,
      retentionDays: 730,
      transcriptVisibility: TranscriptVisibility.HIRING_TEAM,
      exportEnabled: false,
      requireScorecard: true,
      seatLimit: 50,
      updatedByUserId: actor.adminId,
      createdAt: FIXED_DATE,
      updatedAt: FIXED_DATE,
    } as never);

    const result = await service.updateOrgSettings('org_1', actor, {
      status: OrganizationAccountStatus.SUSPENDED,
      suspensionReason: 'billing hold',
      retentionDays: 730,
      transcriptVisibility: TranscriptVisibility.HIRING_TEAM,
      exportEnabled: false,
      requireScorecard: true,
      seatLimit: 50,
    });

    expect(result).toMatchObject({
      clerkOrgId: 'org_1',
      status: OrganizationAccountStatus.SUSPENDED,
      seatsUsed: 7,
    });
    expect(prisma.recruiterOrgSettings.upsert).toHaveBeenCalledWith({
      where: { clerkOrgId: 'org_1' },
      create: expect.objectContaining({
        suspendedByAdminId: actor.adminId,
        seatLimit: 50,
      }),
      update: expect.objectContaining({
        suspendedByAdminId: actor.adminId,
        suspensionReason: 'billing hold',
      }),
    });
  });

  it('admin-locks a job posting with a reason', async () => {
    prisma.jobPosting.findUnique.mockResolvedValue({ id: 'job_1' } as never);
    prisma.jobPosting.update.mockResolvedValue({
      id: 'job_1',
      status: 'CLOSED',
      adminLocked: true,
      adminLockReason: 'legal review',
      visibility: JobVisibility.PRIVATE,
      workMode: JobWorkMode.REMOTE,
    } as never);

    const result = await service.updateJobStatus('job_1', actor, {
      status: 'CLOSED',
      adminLocked: true,
      reason: 'legal review',
    });

    expect(result.adminLocked).toBe(true);
    expect(prisma.jobPosting.update).toHaveBeenCalledWith({
      where: { id: 'job_1' },
      data: expect.objectContaining({
        status: 'CLOSED',
        adminLocked: true,
        adminLockReason: 'legal review',
        adminLockedByAdminId: actor.adminId,
        adminLockedAt: expect.any(Date),
      }),
    });
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'admin.job.status.update' }),
    );
  });
});
