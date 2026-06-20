import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { mockDeep, mockReset } from 'jest-mock-extended';
import {
  ApplicationSource,
  ApplicationStageKind,
  ApplicationStageStatus,
  ApplicationStatus,
  AssignmentReviewDecision,
  AssignmentSubmissionMode,
  InterviewCategory,
  StageProgressionTrigger,
  StageUnlockMode,
} from '@prisma/client';
import { ApplicationsService } from './applications.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { NotificationsService } from '../notifications/notifications.service';
import { IStorageProvider } from '../storage/storage.interface';

const prisma = mockDeep<PrismaService>();
const audit = mockDeep<AuditService>();
const notifications = mockDeep<NotificationsService>();
const storage = mockDeep<IStorageProvider>();

describe('ApplicationsService', () => {
  let service: ApplicationsService;

  beforeEach(() => {
    mockReset(prisma);
    mockReset(audit);
    mockReset(notifications);
    mockReset(storage);
    prisma.$transaction.mockImplementation(
      async (
        callback: (tx: PrismaService) => Promise<unknown>,
      ): Promise<unknown> => callback(prisma),
    );
    audit.record.mockResolvedValue(undefined);
    notifications.notify.mockResolvedValue(null);
    service = new ApplicationsService(prisma, audit, notifications, storage);
  });

  it('creates a new immutable workflow version and disables the previous active version', async () => {
    prisma.jobPosting.findFirst.mockResolvedValue({ id: 'job_1' } as never);
    prisma.applicationWorkflowVersion.aggregate.mockResolvedValue({
      _max: { version: 2 },
    } as never);
    prisma.applicationWorkflowVersion.updateMany.mockResolvedValue({
      count: 1,
    } as never);
    prisma.applicationWorkflowVersion.create.mockResolvedValue({
      id: 'version_3',
      clerkOrgId: 'org_1',
      jobId: 'job_1',
      version: 3,
      isActive: true,
      createdByUserId: 'user_recruiter',
      changeSummary: 'Add phone screen',
      createdAt: new Date('2026-06-18T10:00:00.000Z'),
      stageDefinitions: [
        {
          id: 'stage_def_1',
          clerkOrgId: 'org_1',
          jobId: 'job_1',
          workflowVersionId: 'version_3',
          order: 1,
          kind: ApplicationStageKind.PHONE_SCREENING,
          name: 'Phone screen',
          description: null,
          unlockMode: StageUnlockMode.AVAILABLE_FROM_START,
          progressionTrigger: StageProgressionTrigger.ON_COMPLETION,
          reviewerUserId: null,
          assignmentTemplate: null,
          scorecardTemplate: null,
          active: true,
          createdAt: new Date('2026-06-18T10:00:00.000Z'),
          updatedAt: new Date('2026-06-18T10:00:00.000Z'),
        },
      ],
    } as never);

    const result = await service.createWorkflowVersion(
      'org_1',
      'user_recruiter',
      'job_1',
      {
        changeSummary: 'Add phone screen',
        stages: [
          {
            kind: ApplicationStageKind.PHONE_SCREENING,
            name: 'Phone screen',
            unlockMode: StageUnlockMode.AVAILABLE_FROM_START,
          },
        ],
      },
    );

    expect(result).toHaveLength(1);
    expect(prisma.applicationWorkflowVersion.updateMany).toHaveBeenCalledWith({
      where: { jobId: 'job_1', clerkOrgId: 'org_1', isActive: true },
      data: { isActive: false },
    });
    expect(prisma.applicationWorkflowVersion.create).toHaveBeenCalled();
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'application.workflow.version.create',
        targetId: 'version_3',
      }),
    );
  });

  it('returns active workflow definitions for a recruiter-owned job', async () => {
    prisma.jobPosting.findFirst.mockResolvedValue({ id: 'job_1' } as never);
    prisma.applicationWorkflowVersion.findFirst.mockResolvedValue({
      id: 'workflow_1',
      stageDefinitions: [
        makeStageDefinition('def_screen', 1, ApplicationStageKind.CV_SCREENING),
        makeStageDefinition(
          'def_assignment',
          2,
          ApplicationStageKind.ASSIGNMENT,
        ),
      ],
    } as never);

    const result = await service.getActiveWorkflowVersion('org_1', 'job_1');

    expect(result).toHaveLength(2);
    expect(result[0]).toMatchObject({
      id: 'def_screen',
      order: 1,
      kind: ApplicationStageKind.CV_SCREENING,
    });
    expect(prisma.applicationWorkflowVersion.findFirst).toHaveBeenCalledWith({
      where: { clerkOrgId: 'org_1', jobId: 'job_1', isActive: true },
      include: {
        stageDefinitions: { orderBy: { order: 'asc' } },
      },
    });
  });

  it('returns 404 when reading a workflow for another organization', async () => {
    prisma.jobPosting.findFirst.mockResolvedValue(null);

    await expect(
      service.getActiveWorkflowVersion('org_1', 'foreign_job'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects duplicate active applications for the same candidate and job', async () => {
    prisma.jobPosting.findFirst.mockResolvedValue({
      id: 'job_1',
      clerkOrgId: 'org_1',
      status: 'ACTIVE',
      expiresAt: null,
    } as never);
    prisma.applicationIdempotencyKey.findUnique.mockResolvedValue(null);
    prisma.jobApplication.findFirst.mockResolvedValue({
      id: 'app_existing',
    } as never);

    await expect(
      service.createRecruiterApplication('org_1', 'user_recruiter', {
        jobId: 'job_1',
        candidateEmail: 'Candidate@Example.com',
        source: ApplicationSource.REFERRAL,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('materializes default workflow stages from the job when no workflow exists', async () => {
    prisma.jobPosting.findFirst
      .mockResolvedValueOnce({
        id: 'job_1',
        clerkOrgId: 'org_1',
        status: 'ACTIVE',
        expiresAt: null,
      } as never)
      .mockResolvedValueOnce({
        stages: [InterviewCategory.HR, InterviewCategory.LIVE_CODING],
      } as never);
    prisma.applicationIdempotencyKey.findUnique.mockResolvedValue(null);
    prisma.jobApplication.findFirst.mockResolvedValue(null);
    prisma.applicationWorkflowVersion.findFirst.mockResolvedValue(null);
    prisma.applicationWorkflowVersion.create.mockResolvedValue({
      id: 'workflow_1',
      clerkOrgId: 'org_1',
      jobId: 'job_1',
      version: 1,
      isActive: true,
      createdByUserId: 'user_recruiter',
      changeSummary: 'Generated from job interview stages',
      createdAt: new Date('2026-06-18T10:00:00.000Z'),
      stageDefinitions: [
        makeStageDefinition('def_hr', 1, ApplicationStageKind.HR_INTERVIEW),
        makeStageDefinition(
          'def_code',
          2,
          ApplicationStageKind.CODING_CHALLENGE,
        ),
      ],
    } as never);
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.jobApplication.create.mockResolvedValue({
      id: 'app_1',
    } as never);
    prisma.applicationStageInstance.create
      .mockResolvedValueOnce({ id: 'stage_hr' } as never)
      .mockResolvedValueOnce({ id: 'stage_code' } as never);
    prisma.applicationActivity.create.mockResolvedValue({
      id: 'activity_1',
    } as never);
    prisma.jobApplication.findFirst.mockResolvedValueOnce(null);
    prisma.jobApplication.findFirst.mockResolvedValueOnce(
      makeApplicationDetails() as never,
    );

    const result = await service.createRecruiterApplication(
      'org_1',
      'user_recruiter',
      {
        jobId: 'job_1',
        candidateEmail: 'candidate@example.com',
        source: ApplicationSource.RECRUITER_CREATED,
      },
    );

    expect(result.id).toBe('app_1');
    expect(prisma.applicationWorkflowVersion.create).toHaveBeenCalled();
    expect(prisma.applicationStageInstance.create).toHaveBeenCalledTimes(2);
  });

  it('blocks candidate submissions after the deadline has passed', async () => {
    prisma.applicationAssignment.findFirst.mockResolvedValue({
      id: 'assignment_1',
      applicationId: 'app_1',
      stageInstanceId: 'stage_1',
      clerkOrgId: 'org_1',
      title: 'Case study',
      description: 'Build something',
      requirements: null,
      deadlineAt: new Date('2026-01-01T10:00:00.000Z'),
      submissionMode: AssignmentSubmissionMode.LINK_ONLY,
      allowedExtensions: ['pdf'],
      maxFileSizeBytes: 1000,
      revisionsAllowed: false,
      maxRevisions: null,
      progressionTrigger: StageProgressionTrigger.ON_APPROVAL,
      reviewerUserId: null,
      createdByUserId: 'user_recruiter',
      createdAt: new Date('2026-01-01T09:00:00.000Z'),
      updatedAt: new Date('2026-01-01T09:00:00.000Z'),
      application: {
        id: 'app_1',
        clerkOrgId: 'org_1',
        jobId: 'job_1',
        workflowVersionId: 'workflow_1',
        candidateId: 'user_candidate',
        candidateEmail: 'candidate@example.com',
        candidateName: null,
        source: ApplicationSource.PUBLIC_JOB_PAGE,
        sourceLabel: null,
        status: ApplicationStatus.IN_PROGRESS,
        active: true,
        candidateProfileSnapshot: null,
        createdByUserId: 'user_candidate',
        withdrawnAt: null,
        completedAt: null,
        createdAt: new Date('2026-01-01T09:00:00.000Z'),
        updatedAt: new Date('2026-01-01T09:00:00.000Z'),
      },
      submissions: [],
    } as never);

    await expect(
      service.submitAssignment('user_candidate', 'assignment_1', {
        linkUrl: 'https://example.com/submission',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('enforces reviewer assignment before accepting a review decision', async () => {
    prisma.applicationAssignment.findFirst.mockResolvedValue({
      id: 'assignment_1',
      applicationId: 'app_1',
      stageInstanceId: 'stage_1',
      clerkOrgId: 'org_1',
      reviewerUserId: 'assigned_reviewer',
      stageInstance: {
        id: 'stage_1',
        order: 1,
        completedAt: null,
      },
      application: {
        id: 'app_1',
        candidateId: 'candidate_1',
      },
    } as never);
    prisma.applicationAssignmentSubmission.findFirst.mockResolvedValue({
      id: 'submission_1',
      assignmentId: 'assignment_1',
    } as never);

    await expect(
      service.reviewAssignmentSubmission(
        'org_1',
        'different_reviewer',
        'assignment_1',
        'submission_1',
        { decision: AssignmentReviewDecision.APPROVED },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('returns 404 for cross-tenant application reads', async () => {
    prisma.jobApplication.findFirst.mockResolvedValue(null);

    await expect(
      service.getRecruiterApplication('org_1', 'foreign_app'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

function makeStageDefinition(
  id: string,
  order: number,
  kind: ApplicationStageKind,
) {
  return {
    id,
    clerkOrgId: 'org_1',
    jobId: 'job_1',
    workflowVersionId: 'workflow_1',
    order,
    kind,
    name:
      kind === ApplicationStageKind.HR_INTERVIEW
        ? 'HR Interview'
        : 'Coding Challenge',
    description: null,
    unlockMode:
      order === 1
        ? StageUnlockMode.AVAILABLE_FROM_START
        : StageUnlockMode.AUTOMATIC,
    progressionTrigger: StageProgressionTrigger.ON_COMPLETION,
    reviewerUserId: null,
    assignmentTemplate: null,
    scorecardTemplate: null,
    active: true,
    createdAt: new Date('2026-06-18T10:00:00.000Z'),
    updatedAt: new Date('2026-06-18T10:00:00.000Z'),
  };
}

function makeApplicationDetails() {
  return {
    id: 'app_1',
    clerkOrgId: 'org_1',
    jobId: 'job_1',
    workflowVersionId: 'workflow_1',
    candidateId: null,
    candidateEmail: 'candidate@example.com',
    candidateName: null,
    source: ApplicationSource.RECRUITER_CREATED,
    sourceLabel: null,
    status: ApplicationStatus.APPLIED,
    active: true,
    candidateProfileSnapshot: null,
    createdByUserId: 'user_recruiter',
    withdrawnAt: null,
    completedAt: null,
    createdAt: new Date('2026-06-18T10:00:00.000Z'),
    updatedAt: new Date('2026-06-18T10:00:00.000Z'),
    job: {
      id: 'job_1',
      title: 'Frontend Engineer',
      companyName: 'Karworks',
      location: 'Remote',
    },
    stages: [
      {
        id: 'stage_1',
        applicationId: 'app_1',
        clerkOrgId: 'org_1',
        stageDefinitionId: 'def_hr',
        order: 1,
        kind: ApplicationStageKind.HR_INTERVIEW,
        name: 'HR Interview',
        description: null,
        status: ApplicationStageStatus.AVAILABLE,
        unlockMode: StageUnlockMode.AVAILABLE_FROM_START,
        progressionTrigger: StageProgressionTrigger.ON_COMPLETION,
        reviewerUserId: null,
        scorecardTemplate: null,
        sequentialInterviewId: null,
        availableAt: new Date('2026-06-18T10:00:00.000Z'),
        startedAt: null,
        submittedAt: null,
        completedAt: null,
        decidedAt: null,
        createdAt: new Date('2026-06-18T10:00:00.000Z'),
        updatedAt: new Date('2026-06-18T10:00:00.000Z'),
        assignments: [],
      },
    ],
    activities: [],
  };
}
