import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import {
  CandidatePipelineStatus,
  CandidateCollaborationType,
  AtsProvider,
  EmailTemplate,
  IntegrationStatus,
  InterviewCategory,
  InterviewDifficulty,
  InterviewStatus,
  JobInvitationStatus,
  JobPosting,
  JobVisibility,
  JobWorkMode,
  Prisma,
  RecruiterCommunicationType,
  SequentialInterviewStatus,
  TranscriptVisibility,
} from '@prisma/client';
import { mock, mockDeep, mockReset } from 'jest-mock-extended';
import { JobsService } from './jobs.service';
import { PrismaService } from '../prisma/prisma.service';
import { CodingSubmissionService } from '../coding-interview/coding-submission.service';
import { ProblemGenerationQueueService } from '../coding-interview/problem-generation-queue.service';
import { AuditService } from '../audit/audit.service';
import { EmailService } from '../email/email.service';
import { OrgMembersService } from '../org/org-members.service';
import { EmailTemplatesService } from './email-templates.service';

const ORG_A = 'org_aaa';
const ORG_B = 'org_bbb';
const RECRUITER = 'user_recruiter_1';

// Typed deep mock: every prisma.<model>.<method> is a typed jest mock, so
// reading `.mock.calls[…]` and stubbing `.mockResolvedValue(…)` is type-safe.
const prisma = mockDeep<PrismaService>();
const coding = mock<CodingSubmissionService>();
const problemQueue = mock<ProblemGenerationQueueService>();
const audit = mock<AuditService>();
const email = mock<EmailService>();
const orgMembers = mock<OrgMembersService>();
const emailTemplates = mock<EmailTemplatesService>();

function makeJob(overrides: Partial<JobPosting> = {}): JobPosting {
  return {
    id: 'job_1',
    clerkOrgId: ORG_A,
    createdByUserId: RECRUITER,
    title: 'Senior Frontend Engineer',
    companyName: 'Karworks',
    location: 'Istanbul, Turkey',
    workMode: JobWorkMode.HYBRID,
    skills: ['React', 'TypeScript'],
    description: 'Build the product UI.',
    seniority: InterviewDifficulty.SENIOR,
    visibility: JobVisibility.PUBLIC,
    stages: [InterviewCategory.HR, InterviewCategory.TECHNICAL],
    discipline: null,
    specialization: null,
    codingLanguage: null,
    language: 'English',
    status: 'ACTIVE',
    createdAt: new Date('2026-05-22T00:00:00Z'),
    updatedAt: new Date('2026-05-22T00:00:00Z'),
    expiresAt: null,
    scorecardTemplate: null,
    ...overrides,
  };
}

function makeEmailTemplate(
  overrides: Partial<EmailTemplate> = {},
): EmailTemplate {
  return {
    id: 'email_template_1',
    clerkOrgId: ORG_A,
    createdByUserId: RECRUITER,
    type: RecruiterCommunicationType.INVITE,
    name: 'Default invite',
    subject: 'Custom invite for {{jobTitle}}',
    body: 'Hi {{candidateEmail}}, complete {{jobTitle}} here: {{link}}',
    isDefault: true,
    createdAt: new Date('2026-05-26T00:00:00Z'),
    updatedAt: new Date('2026-05-26T00:00:00Z'),
    ...overrides,
  };
}

describe('JobsService', () => {
  let service: JobsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        JobsService,
        { provide: PrismaService, useValue: prisma },
        { provide: CodingSubmissionService, useValue: coding },
        { provide: ProblemGenerationQueueService, useValue: problemQueue },
        { provide: AuditService, useValue: audit },
        { provide: EmailService, useValue: email },
        { provide: OrgMembersService, useValue: orgMembers },
        { provide: EmailTemplatesService, useValue: emailTemplates },
      ],
    }).compile();
    service = module.get(JobsService);
    coding.getInterviewCodingScores.mockResolvedValue(new Map());
    problemQueue.enqueue.mockResolvedValue(undefined);
    audit.record.mockResolvedValue(undefined);
    email.send.mockResolvedValue(undefined);
    orgMembers.countForOrg.mockResolvedValue(3);
    coding.getInterviewIntegritySignals.mockResolvedValue(null);
    emailTemplates.getDefaultForType.mockResolvedValue(null);
    emailTemplates.render.mockImplementation((template, vars) => ({
      subject: template.subject.replace(
        /\{\{(\w+)\}\}/g,
        (_match, key: string) => vars[key] ?? '',
      ),
      body: template.body.replace(
        /\{\{(\w+)\}\}/g,
        (_match, key: string) => vars[key] ?? '',
      ),
    }));
  });

  afterEach(() => {
    mockReset(prisma);
    mockReset(coding);
    mockReset(problemQueue);
    mockReset(audit);
    mockReset(email);
    mockReset(orgMembers);
    mockReset(emailTemplates);
  });

  describe('buildInterviewContext', () => {
    it('includes every recruiter-owned requirement source in the room brief', () => {
      const context = service.buildInterviewContext(
        makeJob({
          skills: ['React', 'TypeScript'],
          scorecardTemplate: {
            name: 'Frontend rubric',
            competencies: [{ name: 'Architecture', weight: 40 }],
          },
        }),
      );

      expect(context).toContain('JOB TITLE: Senior Frontend Engineer');
      expect(context).toContain('EXPLICIT SKILLS: React, TypeScript');
      expect(context).toContain('Build the product UI.');
      expect(context).toContain('Frontend rubric');
      expect(context).toContain('Architecture');
    });

    it('keeps scorecard requirements and the full bounded posting description', () => {
      const description = `Critical requirement. ${'x'.repeat(7_900)}`;
      const context = service.buildInterviewContext(
        makeJob({
          description,
          scorecardTemplate: {
            name: 'Non-negotiable rubric',
            competencies: [{ name: 'Incident ownership', weight: 100 }],
          },
        }),
      );

      expect(context.indexOf('Non-negotiable rubric')).toBeLessThan(
        context.indexOf('RECRUITER JOB DESCRIPTION:'),
      );
      expect(context).toContain('Incident ownership');
      expect(context).toContain(description);
    });
  });

  describe('create', () => {
    it('persists the posting with org + author from the session, not the body', async () => {
      const job = makeJob();
      prisma.jobPosting.create.mockResolvedValue(job);

      const result = await service.create(ORG_A, RECRUITER, {
        title: '  Senior Frontend Engineer  ',
        description: '  Build the product UI.  ',
        seniority: InterviewDifficulty.SENIOR,
        stages: [InterviewCategory.HR, InterviewCategory.TECHNICAL],
        language: 'English',
      });

      const data = prisma.jobPosting.create.mock.calls[0][0].data;
      expect(data.clerkOrgId).toBe(ORG_A);
      expect(data.createdByUserId).toBe(RECRUITER);
      expect(data.title).toBe('Senior Frontend Engineer'); // trimmed
      expect(data.description).toBe('Build the product UI.'); // trimmed
      expect(data.status).toBe('ACTIVE');
      expect(result.id).toBe('job_1');
    });

    it('persists a structured scorecard template with the posting', async () => {
      prisma.jobPosting.create.mockResolvedValue(
        makeJob({
          scorecardTemplate: {
            name: 'Frontend rubric',
            passThreshold: 70,
            criteria: [
              {
                name: 'Architecture',
                description: 'Explains tradeoffs clearly.',
                weight: 40,
                knockout: true,
              },
            ],
          },
        }),
      );

      await service.create(ORG_A, RECRUITER, {
        title: 'Frontend Engineer',
        description: 'Build the product UI.',
        seniority: InterviewDifficulty.SENIOR,
        stages: [InterviewCategory.TECHNICAL],
        scorecardTemplate: {
          name: 'Frontend rubric',
          passThreshold: 70,
          criteria: [
            {
              name: 'Architecture',
              description: 'Explains tradeoffs clearly.',
              weight: 40,
              knockout: true,
            },
          ],
        },
      });

      expect(prisma.jobPosting.create.mock.calls[0][0].data).toEqual(
        expect.objectContaining({
          scorecardTemplate: expect.objectContaining({
            name: 'Frontend rubric',
          }),
        }),
      );
    });
  });

  describe('findAllForOrg', () => {
    it('scopes the query to the caller org', async () => {
      prisma.jobPosting.findMany.mockResolvedValue([makeJob()]);
      await service.findAllForOrg(ORG_A);
      expect(prisma.jobPosting.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { clerkOrgId: ORG_A } }),
      );
    });
  });

  describe('findOneForOrg', () => {
    it('returns the posting when it belongs to the org', async () => {
      prisma.jobPosting.findUnique.mockResolvedValue(makeJob());
      const result = await service.findOneForOrg('job_1', ORG_A);
      expect(result.id).toBe('job_1');
    });

    it('404s when the posting belongs to another org (no cross-tenant leak)', async () => {
      prisma.jobPosting.findUnique.mockResolvedValue(
        makeJob({ clerkOrgId: ORG_B }),
      );
      await expect(service.findOneForOrg('job_1', ORG_A)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('404s when the posting does not exist', async () => {
      prisma.jobPosting.findUnique.mockResolvedValue(null);
      await expect(service.findOneForOrg('missing', ORG_A)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('update', () => {
    it('applies only provided fields and rejects cross-tenant edits', async () => {
      prisma.jobPosting.findUnique.mockResolvedValue(
        makeJob({ clerkOrgId: ORG_B }),
      );
      await expect(
        service.update('job_1', ORG_A, { status: 'CLOSED' }),
      ).rejects.toThrow(NotFoundException);
      expect(prisma.jobPosting.update).not.toHaveBeenCalled();
    });

    it('updates the status when owned', async () => {
      prisma.jobPosting.findUnique.mockResolvedValue(makeJob());
      prisma.jobPosting.update.mockResolvedValue(makeJob({ status: 'CLOSED' }));
      const result = await service.update('job_1', ORG_A, { status: 'CLOSED' });
      expect(prisma.jobPosting.update.mock.calls[0][0].data).toEqual({
        status: 'CLOSED',
      });
      expect(result.status).toBe('CLOSED');
    });

    it('updates the scorecard template when owned', async () => {
      prisma.jobPosting.findUnique.mockResolvedValue(makeJob());
      prisma.jobPosting.update.mockResolvedValue(
        makeJob({
          scorecardTemplate: {
            name: 'Updated rubric',
            criteria: [
              {
                name: 'Communication',
                description: 'Communicates clearly.',
                weight: 25,
              },
            ],
          },
        }),
      );

      await service.update('job_1', ORG_A, {
        scorecardTemplate: {
          name: 'Updated rubric',
          criteria: [
            {
              name: 'Communication',
              description: 'Communicates clearly.',
              weight: 25,
            },
          ],
        },
      });

      expect(prisma.jobPosting.update.mock.calls[0][0].data).toEqual({
        scorecardTemplate: expect.objectContaining({ name: 'Updated rubric' }),
      });
    });
  });

  describe('remove', () => {
    it('refuses to delete another org posting', async () => {
      prisma.jobPosting.findUnique.mockResolvedValue(
        makeJob({ clerkOrgId: ORG_B }),
      );
      await expect(service.remove('job_1', ORG_A)).rejects.toThrow(
        NotFoundException,
      );
      expect(prisma.jobPosting.delete).not.toHaveBeenCalled();
    });

    it('deletes an owned posting', async () => {
      prisma.jobPosting.findUnique.mockResolvedValue(makeJob());
      prisma.jobPosting.delete.mockResolvedValue(makeJob());
      await service.remove('job_1', ORG_A);
      expect(prisma.jobPosting.delete).toHaveBeenCalledWith({
        where: { id: 'job_1' },
      });
    });
  });

  describe('findPublic', () => {
    it('returns the candidate-safe projection with open=true for ACTIVE', async () => {
      prisma.jobPosting.findUnique.mockResolvedValue(makeJob());
      const result = await service.findPublic('job_1');
      expect(result).toEqual({
        id: 'job_1',
        title: 'Senior Frontend Engineer',
        companyName: 'Karworks',
        location: 'Istanbul, Turkey',
        workMode: JobWorkMode.HYBRID,
        skills: ['React', 'TypeScript'],
        description: 'Build the product UI.',
        seniority: InterviewDifficulty.SENIOR,
        visibility: JobVisibility.PUBLIC,
        stages: [InterviewCategory.HR, InterviewCategory.TECHNICAL],
        language: 'English',
        codingLanguage: null,
        expiresAt: null,
        open: true,
        isExpired: false,
      });
      // No tenant/author fields leak through the public projection.
      expect(result).not.toHaveProperty('clerkOrgId');
      expect(result).not.toHaveProperty('createdByUserId');
    });

    it('marks open=false for a CLOSED posting', async () => {
      prisma.jobPosting.findUnique.mockResolvedValue(
        makeJob({ status: 'CLOSED' }),
      );
      const result = await service.findPublic('job_1');
      expect(result.open).toBe(false);
    });

    it('404s for a missing posting', async () => {
      prisma.jobPosting.findUnique.mockResolvedValue(null);
      await expect(service.findPublic('missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('public directory and invitations', () => {
    it('lists only open public jobs with pagination metadata', async () => {
      prisma.jobPosting.findMany.mockResolvedValue([makeJob()]);
      prisma.jobPosting.count.mockResolvedValue(1);

      const result = await service.listPublicJobs({
        search: 'react remote istanbul',
        location: 'Istanbul',
        workMode: JobWorkMode.HYBRID,
        page: 1,
        pageSize: 20,
      });

      expect(prisma.jobPosting.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            visibility: JobVisibility.PUBLIC,
            status: 'ACTIVE',
            workMode: JobWorkMode.HYBRID,
            AND: expect.arrayContaining([
              expect.objectContaining({
                OR: expect.arrayContaining([
                  { title: { contains: 'react', mode: 'insensitive' } },
                  { skills: { hasSome: ['react', 'REACT', 'React'] } },
                ]),
              }),
              expect.objectContaining({
                location: { contains: 'Istanbul', mode: 'insensitive' },
              }),
            ]),
          }),
          take: 20,
        }),
      );
      expect(result.rows).toEqual([
        expect.objectContaining({
          id: 'job_1',
          title: 'Senior Frontend Engineer',
          companyName: 'Karworks',
          location: 'Istanbul, Turkey',
          workMode: JobWorkMode.HYBRID,
          skills: ['React', 'TypeScript'],
          open: true,
        }),
      ]);
      expect(result.total).toBe(1);
    });

    it('creates normalized invitations and sends private apply emails', async () => {
      const job = makeJob({ visibility: JobVisibility.PRIVATE });
      prisma.jobPosting.findUnique.mockResolvedValue(job);
      prisma.jobInvitation.upsert
        .mockResolvedValueOnce({
          id: 'inv_1',
          jobId: 'job_1',
          clerkOrgId: ORG_A,
          email: 'candidate@example.com',
          invitedByUserId: RECRUITER,
          candidateId: null,
          sequentialInterviewId: null,
          status: JobInvitationStatus.PENDING,
          createdAt: new Date('2026-06-14T00:00:00Z'),
          updatedAt: new Date('2026-06-14T00:00:00Z'),
        })
        .mockResolvedValueOnce({
          id: 'inv_2',
          jobId: 'job_1',
          clerkOrgId: ORG_A,
          email: 'other@example.com',
          invitedByUserId: RECRUITER,
          candidateId: null,
          sequentialInterviewId: null,
          status: JobInvitationStatus.PENDING,
          createdAt: new Date('2026-06-14T00:00:00Z'),
          updatedAt: new Date('2026-06-14T00:00:00Z'),
        });

      const result = await service.inviteToJob(ORG_A, RECRUITER, 'job_1', [
        ' Candidate@Example.com ',
        'other@example.com',
        'candidate@example.com',
      ]);

      expect(result.map((row) => row.email)).toEqual([
        'candidate@example.com',
        'other@example.com',
      ]);
      expect(prisma.jobInvitation.upsert).toHaveBeenCalledTimes(2);
      expect(email.send).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'candidate@example.com',
          subject: 'Interview invitation: Senior Frontend Engineer',
        }),
      );
    });

    it('allows public job applications without an invitation', async () => {
      prisma.jobPosting.findUnique.mockResolvedValue(makeJob());

      const result = await service.assertJobApplicationAllowed(
        'job_1',
        'user_1',
      );

      expect(result.invitation).toBeNull();
      expect(prisma.user.findUnique).not.toHaveBeenCalled();
    });

    it('requires a non-revoked invitation for private job applications', async () => {
      prisma.jobPosting.findUnique.mockResolvedValue(
        makeJob({ visibility: JobVisibility.PRIVATE }),
      );
      prisma.user.findUnique.mockResolvedValue({
        email: 'Candidate@Example.com',
      } as never);
      prisma.jobInvitation.findUnique.mockResolvedValue({
        id: 'inv_1',
        jobId: 'job_1',
        clerkOrgId: ORG_A,
        email: 'candidate@example.com',
        invitedByUserId: RECRUITER,
        candidateId: null,
        sequentialInterviewId: null,
        status: JobInvitationStatus.PENDING,
        createdAt: new Date('2026-06-14T00:00:00Z'),
        updatedAt: new Date('2026-06-14T00:00:00Z'),
      });

      const result = await service.assertJobApplicationAllowed(
        'job_1',
        'user_1',
      );

      expect(result.invitation?.id).toBe('inv_1');
      expect(prisma.jobInvitation.findUnique).toHaveBeenCalledWith({
        where: {
          jobId_email: { jobId: 'job_1', email: 'candidate@example.com' },
        },
      });
    });

    it('blocks revoked or missing private invitations', async () => {
      prisma.jobPosting.findUnique.mockResolvedValue(
        makeJob({ visibility: JobVisibility.PRIVATE }),
      );
      prisma.user.findUnique.mockResolvedValue({
        email: 'candidate@example.com',
      } as never);
      prisma.jobInvitation.findUnique.mockResolvedValue({
        id: 'inv_1',
        jobId: 'job_1',
        clerkOrgId: ORG_A,
        email: 'candidate@example.com',
        invitedByUserId: RECRUITER,
        candidateId: null,
        sequentialInterviewId: null,
        status: JobInvitationStatus.REVOKED,
        createdAt: new Date('2026-06-14T00:00:00Z'),
        updatedAt: new Date('2026-06-14T00:00:00Z'),
      });

      await expect(
        service.assertJobApplicationAllowed('job_1', 'user_1'),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('listRecruiterCandidates', () => {
    it('returns org-scoped leaderboard rows sorted by score', async () => {
      prisma.sequentialInterview.findMany.mockResolvedValue([
        makeFlow({
          id: 'seq_low',
          candidateId: 'user_low',
          candidate: {
            id: 'user_low',
            email: 'low@example.com',
            targetRole: 'Frontend Engineer',
          },
        }),
        makeFlow({
          id: 'seq_high',
          candidateId: 'user_high',
          candidate: {
            id: 'user_high',
            email: 'high@example.com',
            targetRole: 'Frontend Engineer',
          },
        }),
      ]);
      prisma.interview.findMany.mockResolvedValue([
        makeInterview({
          id: 'int_low',
          sequentialInterviewId: 'seq_low',
          evaluation: { overallScore: 61, skillRatings: [] },
        }),
        makeInterview({
          id: 'int_high',
          sequentialInterviewId: 'seq_high',
          evaluation: { overallScore: 84, skillRatings: [] },
        }),
      ]);

      const result = await service.listRecruiterCandidates(ORG_A, 'job_1');

      expect(prisma.sequentialInterview.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { clerkOrgId: ORG_A, jobId: 'job_1' },
        }),
      );
      expect(result.map((row) => row.sequentialInterviewId)).toEqual([
        'seq_high',
        'seq_low',
      ]);
      expect(result[0].overallScore).toBe(84);
    });
  });

  describe('getRecruiterAnalytics', () => {
    it('returns org-scoped funnel, score, stage, and pipeline analytics', async () => {
      prisma.jobPosting.findMany.mockResolvedValue([
        makeJob(),
        makeJob({
          id: 'job_expired',
          expiresAt: new Date('2026-05-01T00:00:00Z'),
        }),
      ]);
      prisma.sequentialInterview.findMany.mockResolvedValue([
        makeFlow({
          id: 'seq_completed',
          status: SequentialInterviewStatus.COMPLETED,
          completedAt: new Date('2026-05-23T00:00:00Z'),
          recruiterReview: {
            pipelineStatus: CandidatePipelineStatus.SHORTLISTED,
            note: null,
          },
        }),
        makeFlow({
          id: 'seq_progress',
          candidateId: 'user_progress',
          recruiterReview: null,
        }),
      ]);
      prisma.interview.findMany.mockResolvedValue([
        makeInterview({
          id: 'int_completed_hr',
          sequentialInterviewId: 'seq_completed',
          category: InterviewCategory.HR,
          evaluation: { overallScore: 90, skillRatings: [] },
        }),
        makeInterview({
          id: 'int_completed_tech',
          sequentialInterviewId: 'seq_completed',
          category: InterviewCategory.TECHNICAL,
          evaluation: { overallScore: 70, skillRatings: [] },
        }),
        makeInterview({
          id: 'int_progress_hr',
          sequentialInterviewId: 'seq_progress',
          category: InterviewCategory.HR,
          evaluation: null,
        }),
      ]);

      const result = await service.getRecruiterAnalytics(ORG_A);

      expect(prisma.jobPosting.findMany).toHaveBeenCalledWith({
        where: { clerkOrgId: ORG_A },
      });
      expect(result).toMatchObject({
        totalJobs: 2,
        activeJobs: 1,
        expiredJobs: 1,
        totalCandidates: 2,
        completedCandidates: 1,
        completionRate: 50,
        averageScore: 80,
      });
      expect(result.pipeline).toContainEqual({
        status: CandidatePipelineStatus.SHORTLISTED,
        count: 1,
      });
      expect(result.pipeline).toContainEqual({
        status: CandidatePipelineStatus.NEW,
        count: 1,
      });
      expect(result.stages).toContainEqual({
        category: InterviewCategory.HR,
        total: 2,
        completed: 1,
        averageScore: 90,
      });
      expect(result.scoreBuckets).toContainEqual({
        label: '70-84',
        count: 1,
      });
      // Time series is always a fixed-width 12-week window.
      expect(result.weeklyActivity).toHaveLength(12);
      // Every bucket has the expected shape regardless of activity volume.
      expect(result.weeklyActivity[0]).toMatchObject({
        weekStart: expect.any(String),
        started: expect.any(Number),
        completed: expect.any(Number),
      });
    });

    it('scopes every panel to a single posting when jobId is passed', async () => {
      prisma.jobPosting.findMany.mockResolvedValue([makeJob()]);
      prisma.sequentialInterview.findMany.mockResolvedValue([]);
      prisma.interview.findMany.mockResolvedValue([]);

      await service.getRecruiterAnalytics(ORG_A, 'job_x');

      expect(prisma.jobPosting.findMany).toHaveBeenCalledWith({
        where: { clerkOrgId: ORG_A, id: 'job_x' },
      });
      expect(prisma.sequentialInterview.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { clerkOrgId: ORG_A, jobId: 'job_x' },
        }),
      );
    });
  });

  describe('candidate communications', () => {
    it('sends, records, and audits a candidate communication', async () => {
      prisma.sequentialInterview.findUnique.mockResolvedValue(
        makeFlow({ id: 'seq_1' }),
      );
      prisma.recruiterCommunication.create.mockResolvedValue({
        id: 'comm_1',
        clerkOrgId: ORG_A,
        jobId: null,
        sequentialInterviewId: 'seq_1',
        candidateEmail: 'candidate@example.com',
        type: RecruiterCommunicationType.REMINDER,
        subject: 'Reminder',
        body: 'Please complete the interview.',
        sentByUserId: RECRUITER,
        sentAt: new Date('2026-05-26T00:00:00Z'),
      });

      const result = await service.sendCandidateCommunication(
        ORG_A,
        RECRUITER,
        {
          sequentialInterviewId: 'seq_1',
          candidateEmail: 'Candidate@Example.com',
          type: RecruiterCommunicationType.REMINDER,
          subject: ' Reminder ',
          body: ' Please complete the interview. ',
        },
      );

      expect(prisma.recruiterCommunication.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          clerkOrgId: ORG_A,
          sequentialInterviewId: 'seq_1',
          candidateEmail: 'candidate@example.com',
          type: RecruiterCommunicationType.REMINDER,
        }),
      });
      expect(email.send).toHaveBeenCalledWith({
        to: 'candidate@example.com',
        subject: 'Reminder',
        text: 'Please complete the interview.',
      });
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'candidate.communication.send',
          targetId: 'comm_1',
        }),
      );
      expect(result.id).toBe('comm_1');
    });

    it('bulk invites candidates with the job link', async () => {
      prisma.jobPosting.findUnique.mockResolvedValue(makeJob());
      prisma.recruiterCommunication.create
        .mockResolvedValueOnce({
          id: 'comm_1',
          clerkOrgId: ORG_A,
          jobId: 'job_1',
          sequentialInterviewId: null,
          candidateEmail: 'a@example.com',
          type: RecruiterCommunicationType.INVITE,
          subject: 'Interview invitation: Senior Frontend Engineer',
          body: 'Start here',
          sentByUserId: RECRUITER,
          sentAt: new Date('2026-05-26T00:00:00Z'),
        })
        .mockResolvedValueOnce({
          id: 'comm_2',
          clerkOrgId: ORG_A,
          jobId: 'job_1',
          sequentialInterviewId: null,
          candidateEmail: 'b@example.com',
          type: RecruiterCommunicationType.INVITE,
          subject: 'Interview invitation: Senior Frontend Engineer',
          body: 'Start here',
          sentByUserId: RECRUITER,
          sentAt: new Date('2026-05-26T00:00:00Z'),
        });

      const result = await service.bulkInviteCandidates(ORG_A, RECRUITER, {
        jobId: 'job_1',
        candidates: [{ email: 'a@example.com' }, { email: 'b@example.com' }],
      });

      expect(result).toHaveLength(2);
      expect(prisma.recruiterCommunication.create).toHaveBeenCalledTimes(2);
      expect(email.send).toHaveBeenCalledTimes(2);
      expect(
        prisma.recruiterCommunication.create.mock.calls[0][0].data.body,
      ).toContain('/interview/sequential/setup?jobId=job_1');
    });

    it('uses the default invite template when no explicit copy is supplied', async () => {
      prisma.jobPosting.findUnique.mockResolvedValue(makeJob());
      emailTemplates.getDefaultForType.mockResolvedValue(makeEmailTemplate());
      prisma.recruiterCommunication.create.mockResolvedValue({
        id: 'comm_1',
        clerkOrgId: ORG_A,
        jobId: 'job_1',
        sequentialInterviewId: null,
        candidateEmail: 'a@example.com',
        type: RecruiterCommunicationType.INVITE,
        subject: 'Custom invite for Senior Frontend Engineer',
        body: 'Hi a@example.com, complete Senior Frontend Engineer here: https://app.test/interview/sequential/setup?jobId=job_1',
        sentByUserId: RECRUITER,
        sentAt: new Date('2026-05-26T00:00:00Z'),
      });
      const originalFrontendUrl = process.env.FRONTEND_URL;
      process.env.FRONTEND_URL = 'https://app.test';

      await service.bulkInviteCandidates(ORG_A, RECRUITER, {
        jobId: 'job_1',
        candidates: [{ email: 'a@example.com' }],
      });

      expect(emailTemplates.getDefaultForType).toHaveBeenCalledWith(
        ORG_A,
        RecruiterCommunicationType.INVITE,
      );
      expect(emailTemplates.render).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'email_template_1' }),
        {
          jobTitle: 'Senior Frontend Engineer',
          candidateEmail: 'a@example.com',
          link: 'https://app.test/interview/sequential/setup?jobId=job_1',
        },
      );
      expect(prisma.recruiterCommunication.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          subject: 'Custom invite for Senior Frontend Engineer',
          body: 'Hi a@example.com, complete Senior Frontend Engineer here: https://app.test/interview/sequential/setup?jobId=job_1',
        }),
      });
      process.env.FRONTEND_URL = originalFrontendUrl;
    });

    it('keeps explicit subject and message ahead of the default template', async () => {
      prisma.jobPosting.findUnique.mockResolvedValue(makeJob());
      emailTemplates.getDefaultForType.mockResolvedValue(makeEmailTemplate());
      prisma.recruiterCommunication.create.mockResolvedValue({
        id: 'comm_1',
        clerkOrgId: ORG_A,
        jobId: 'job_1',
        sequentialInterviewId: null,
        candidateEmail: 'a@example.com',
        type: RecruiterCommunicationType.INVITE,
        subject: 'Manual subject',
        body: 'Manual message\n\nStart here: /interview/sequential/setup?jobId=job_1',
        sentByUserId: RECRUITER,
        sentAt: new Date('2026-05-26T00:00:00Z'),
      });

      await service.bulkInviteCandidates(ORG_A, RECRUITER, {
        jobId: 'job_1',
        candidates: [{ email: 'a@example.com' }],
        subject: ' Manual subject ',
        message: ' Manual message ',
      });

      expect(prisma.recruiterCommunication.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          subject: 'Manual subject',
          body: expect.stringContaining('Manual message'),
        }),
      });
      expect(
        prisma.recruiterCommunication.create.mock.calls[0][0].data.body,
      ).not.toContain('Hi a@example.com');
    });
  });

  describe('recruiter org settings', () => {
    it('creates default org settings on read (race-safe lazy create)', async () => {
      // No row yet → ensureOrgSettings creates defaults.
      prisma.recruiterOrgSettings.findUnique.mockResolvedValue(null);
      prisma.recruiterOrgSettings.create.mockResolvedValue({
        clerkOrgId: ORG_A,
        retentionDays: 365,
        transcriptVisibility: TranscriptVisibility.RECRUITERS,
        exportEnabled: true,
        requireScorecard: false,
        seatLimit: null,
        updatedByUserId: null,
        updatedAt: new Date('2026-05-26T00:00:00Z'),
        createdAt: new Date('2026-05-26T00:00:00Z'),
      });

      const result = await service.getRecruiterOrgSettings(ORG_A);

      expect(prisma.recruiterOrgSettings.create).toHaveBeenCalledWith({
        data: { clerkOrgId: ORG_A },
      });
      expect(result.exportEnabled).toBe(true);
      expect(result.seatsUsed).toBe(3);
    });

    it('re-reads on a concurrent-create P2002 instead of throwing', async () => {
      prisma.recruiterOrgSettings.findUnique
        .mockResolvedValueOnce(null) // first check: no row
        .mockResolvedValueOnce({
          // re-read after the unique-constraint race
          clerkOrgId: ORG_A,
          retentionDays: 365,
          transcriptVisibility: TranscriptVisibility.RECRUITERS,
          exportEnabled: true,
          requireScorecard: false,
          seatLimit: null,
          updatedByUserId: null,
          updatedAt: new Date('2026-05-26T00:00:00Z'),
          createdAt: new Date('2026-05-26T00:00:00Z'),
        } as never);
      prisma.recruiterOrgSettings.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('dup', {
          code: 'P2002',
          clientVersion: '5.22.0',
        }),
      );

      const result = await service.getRecruiterOrgSettings(ORG_A);
      expect(result.exportEnabled).toBe(true);
    });

    it('updates org settings and audits the change', async () => {
      // ensureOrgSettings finds an existing row (no create), then update runs.
      prisma.recruiterOrgSettings.findUnique.mockResolvedValue({
        clerkOrgId: ORG_A,
        retentionDays: 365,
        transcriptVisibility: TranscriptVisibility.RECRUITERS,
        exportEnabled: true,
        requireScorecard: false,
        seatLimit: null,
        updatedByUserId: null,
        updatedAt: new Date('2026-05-26T00:00:00Z'),
        createdAt: new Date('2026-05-26T00:00:00Z'),
      });
      prisma.recruiterOrgSettings.update.mockResolvedValue({
        clerkOrgId: ORG_A,
        retentionDays: 180,
        transcriptVisibility: TranscriptVisibility.ADMINS_ONLY,
        exportEnabled: false,
        requireScorecard: true,
        seatLimit: 10,
        updatedByUserId: RECRUITER,
        updatedAt: new Date('2026-05-26T00:00:00Z'),
        createdAt: new Date('2026-05-26T00:00:00Z'),
      });

      const result = await service.updateRecruiterOrgSettings(
        ORG_A,
        RECRUITER,
        {
          retentionDays: 180,
          transcriptVisibility: TranscriptVisibility.ADMINS_ONLY,
          exportEnabled: false,
          requireScorecard: true,
          seatLimit: 10,
        },
      );

      expect(result.retentionDays).toBe(180);
      expect(result.seatLimit).toBe(10);
      expect(result.seatsUsed).toBe(3);
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'org.settings.update',
          targetId: ORG_A,
        }),
      );
    });
  });

  describe('candidate collaboration', () => {
    it('creates a collaboration task for an org-scoped candidate', async () => {
      prisma.sequentialInterview.findUnique.mockResolvedValue(makeFlow());
      prisma.recruiterCandidateCollaborationItem.create.mockResolvedValue({
        id: 'collab_1',
        sequentialInterviewId: 'seq_1',
        clerkOrgId: ORG_A,
        type: CandidateCollaborationType.TASK,
        body: 'Review architecture answer',
        assignedToUserId: 'user_teammate',
        resolved: false,
        createdByUserId: RECRUITER,
        createdAt: new Date('2026-05-26T00:00:00Z'),
        updatedAt: new Date('2026-05-26T00:00:00Z'),
      });

      const result = await service.createCandidateCollaborationItem(
        ORG_A,
        'seq_1',
        RECRUITER,
        {
          type: CandidateCollaborationType.TASK,
          body: ' Review architecture answer ',
          assignedToUserId: 'user_teammate',
        },
      );

      expect(
        prisma.recruiterCandidateCollaborationItem.create,
      ).toHaveBeenCalledWith({
        data: expect.objectContaining({
          clerkOrgId: ORG_A,
          sequentialInterviewId: 'seq_1',
          body: 'Review architecture answer',
          assignedToUserId: 'user_teammate',
        }),
      });
      expect(result.id).toBe('collab_1');
    });

    it('updates collaboration resolution only inside the org', async () => {
      prisma.recruiterCandidateCollaborationItem.findUnique.mockResolvedValue({
        id: 'collab_1',
        sequentialInterviewId: 'seq_1',
        clerkOrgId: ORG_A,
        type: CandidateCollaborationType.TASK,
        body: 'Review',
        assignedToUserId: null,
        resolved: false,
        createdByUserId: RECRUITER,
        createdAt: new Date('2026-05-26T00:00:00Z'),
        updatedAt: new Date('2026-05-26T00:00:00Z'),
      });
      prisma.recruiterCandidateCollaborationItem.update.mockResolvedValue({
        id: 'collab_1',
        sequentialInterviewId: 'seq_1',
        clerkOrgId: ORG_A,
        type: CandidateCollaborationType.TASK,
        body: 'Review',
        assignedToUserId: null,
        resolved: true,
        createdByUserId: RECRUITER,
        createdAt: new Date('2026-05-26T00:00:00Z'),
        updatedAt: new Date('2026-05-26T00:00:00Z'),
      });

      const result = await service.updateCandidateCollaborationItem(
        ORG_A,
        'collab_1',
        RECRUITER,
        { resolved: true },
      );

      expect(result.resolved).toBe(true);
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'candidate.collaboration.update',
          targetId: 'collab_1',
        }),
      );
    });
  });

  describe('ATS integrations', () => {
    it('upserts an ATS integration and audits it', async () => {
      prisma.atsIntegration.upsert.mockResolvedValue({
        id: 'ats_1',
        clerkOrgId: ORG_A,
        provider: AtsProvider.GREENHOUSE,
        status: IntegrationStatus.CONNECTED,
        externalTenantId: 'greenhouse_acme',
        lastSyncAt: null,
        createdByUserId: RECRUITER,
        updatedByUserId: RECRUITER,
        createdAt: new Date('2026-05-26T00:00:00Z'),
        updatedAt: new Date('2026-05-26T00:00:00Z'),
      });

      const result = await service.upsertAtsIntegration(ORG_A, RECRUITER, {
        provider: AtsProvider.GREENHOUSE,
        status: IntegrationStatus.CONNECTED,
        externalTenantId: 'greenhouse_acme',
      });

      expect(prisma.atsIntegration.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            clerkOrgId_provider: {
              clerkOrgId: ORG_A,
              provider: AtsProvider.GREENHOUSE,
            },
          },
        }),
      );
      expect(result.status).toBe(IntegrationStatus.CONNECTED);
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'ats.integration.upsert',
          targetId: 'ats_1',
        }),
      );
    });
  });

  describe('compareCandidateRadars', () => {
    it('returns normalized radar axes for selected candidates', async () => {
      prisma.sequentialInterview.findMany.mockResolvedValue([
        makeFlow({ id: 'seq_1', candidateId: 'user_1' }),
        makeFlow({ id: 'seq_2', candidateId: 'user_2' }),
      ]);
      prisma.interview.findMany.mockResolvedValue([
        makeInterview({
          sequentialInterviewId: 'seq_1',
          evaluation: {
            overallScore: 80,
            skillRatings: [
              { skill: 'Communication', score: 70 },
              { skill: 'Ownership', score: 90 },
            ],
          },
        }),
        makeInterview({
          sequentialInterviewId: 'seq_2',
          evaluation: {
            overallScore: 75,
            skillRatings: [{ skill: 'Communication', score: 60 }],
          },
        }),
      ]);

      const result = await service.compareCandidateRadars(ORG_A, [
        'seq_1',
        'seq_2',
      ]);

      expect(result.skills).toEqual(['Communication', 'Ownership']);
      expect(result.candidates[0].axes).toEqual([
        { skill: 'Communication', score: 70 },
        { skill: 'Ownership', score: 90 },
      ]);
      expect(result.candidates[1].axes).toEqual([
        { skill: 'Communication', score: 60 },
        { skill: 'Ownership', score: 0 },
      ]);
    });

    it('404s when any selected flow is outside the org', async () => {
      prisma.sequentialInterview.findMany.mockResolvedValue([
        makeFlow({ id: 'seq_1' }),
      ]);

      await expect(
        service.compareCandidateRadars(ORG_A, ['seq_1', 'seq_missing']),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('bulkUpdateCandidateStatus', () => {
    it('moves every owned flow to the target stage in one transaction', async () => {
      prisma.sequentialInterview.findMany.mockResolvedValue([
        makeFlow({ id: 'seq_1' }),
        makeFlow({ id: 'seq_2' }),
      ]);
      prisma.$transaction.mockResolvedValue([] as never);

      const result = await service.bulkUpdateCandidateStatus(
        ORG_A,
        RECRUITER,
        ['seq_1', 'seq_2'],
        CandidatePipelineStatus.SHORTLISTED,
      );

      expect(result).toEqual({
        updated: 2,
        pipelineStatus: CandidatePipelineStatus.SHORTLISTED,
      });
      expect(prisma.sequentialInterview.findMany).toHaveBeenCalledWith({
        where: { id: { in: ['seq_1', 'seq_2'] }, clerkOrgId: ORG_A },
        select: { id: true },
      });
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'candidate.status.bulk-update' }),
      );
    });

    it('dedupes ids and reports the unique applied count', async () => {
      prisma.sequentialInterview.findMany.mockResolvedValue([
        makeFlow({ id: 'seq_1' }),
      ]);
      prisma.$transaction.mockResolvedValue([] as never);

      const result = await service.bulkUpdateCandidateStatus(
        ORG_A,
        RECRUITER,
        ['seq_1', 'seq_1'],
        CandidatePipelineStatus.HIRED,
      );

      expect(result.updated).toBe(1);
      expect(prisma.sequentialInterview.findMany).toHaveBeenCalledWith({
        where: { id: { in: ['seq_1'] }, clerkOrgId: ORG_A },
        select: { id: true },
      });
    });

    it('404s without applying when any id is outside the org', async () => {
      prisma.sequentialInterview.findMany.mockResolvedValue([
        makeFlow({ id: 'seq_1' }),
      ]);

      await expect(
        service.bulkUpdateCandidateStatus(
          ORG_A,
          RECRUITER,
          ['seq_1', 'seq_missing'],
          CandidatePipelineStatus.REJECTED,
        ),
      ).rejects.toThrow(NotFoundException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });
  });

  describe('getCandidateDetail', () => {
    it('returns per-stage scorecards with pros/cons/feedback for the owning org', async () => {
      prisma.sequentialInterview.findUnique.mockResolvedValue(makeFlow());
      prisma.interview.findMany.mockResolvedValue([
        makeInterview({
          id: 'int_tech',
          sequentialInterviewId: 'seq_1',
          category: InterviewCategory.TECHNICAL,
          evaluation: {
            overallScore: 80,
            pros: ['Strong fundamentals'],
            cons: ['Shallow on scaling'],
            detailedFeedback: 'Solid mid-level showing.',
            skillRatings: [{ skill: 'Communication', score: 78 }],
          },
        }),
      ]);

      const result = await service.getCandidateDetail(ORG_A, 'seq_1');

      expect(result.sequentialInterviewId).toBe('seq_1');
      expect(result.overallScore).toBe(80);
      expect(result.stages).toHaveLength(1);
      expect(result.stages[0]).toMatchObject({
        category: InterviewCategory.TECHNICAL,
        score: 80,
        pros: ['Strong fundamentals'],
        cons: ['Shallow on scaling'],
        detailedFeedback: 'Solid mid-level showing.',
        skillRatings: [{ skill: 'Communication', score: 78 }],
      });
    });

    it('shows a zero-score live coding stage as completed in the detail view', async () => {
      prisma.sequentialInterview.findUnique.mockResolvedValue(makeFlow());
      prisma.interview.findMany.mockResolvedValue([
        makeInterview({
          id: 'int_code',
          sequentialInterviewId: 'seq_1',
          category: InterviewCategory.LIVE_CODING,
          status: InterviewStatus.PENDING,
          sequentialStage: 'coding',
        }),
      ]);
      coding.getInterviewCodingScores.mockResolvedValue(
        new Map([['int_code', 0]]),
      );
      prisma.codingSubmission.findMany.mockResolvedValue([]);

      const result = await service.getCandidateDetail(ORG_A, 'seq_1');

      expect(result.stages[0]).toMatchObject({
        category: InterviewCategory.LIVE_CODING,
        score: 0,
        status: InterviewStatus.COMPLETED,
      });
    });

    it('includes coding integrity signals for live-coding stages only', async () => {
      prisma.sequentialInterview.findUnique.mockResolvedValue(makeFlow());
      prisma.interview.findMany.mockResolvedValue([
        makeInterview({
          id: 'int_tech',
          sequentialInterviewId: 'seq_1',
          category: InterviewCategory.TECHNICAL,
          evaluation: { overallScore: 80, skillRatings: [] },
        }),
        makeInterview({
          id: 'int_code',
          sequentialInterviewId: 'seq_1',
          category: InterviewCategory.LIVE_CODING,
          status: InterviewStatus.COMPLETED,
          sequentialStage: 'coding',
        }),
      ]);
      coding.getInterviewCodingScores.mockResolvedValue(
        new Map([['int_code', 70]]),
      );
      prisma.codingSubmission.findMany.mockResolvedValue([]);
      coding.getInterviewIntegritySignals.mockResolvedValue({
        riskLevel: 'medium',
        flags: ['Large paste covered 50% of the final code.'],
        pasteCount: 1,
        pastedChars: 900,
        largestPasteChars: 900,
        pastedRatio: 0.5,
        blurCount: 1,
        blurMs: 15000,
        tabSwitches: 2,
      });

      const result = await service.getCandidateDetail(ORG_A, 'seq_1');

      expect(coding.getInterviewIntegritySignals).toHaveBeenCalledWith(
        'int_code',
      );
      expect(result.stages).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            category: InterviewCategory.TECHNICAL,
            integrity: null,
          }),
          expect.objectContaining({
            category: InterviewCategory.LIVE_CODING,
            integrity: expect.objectContaining({
              riskLevel: 'medium',
              pasteCount: 1,
              tabSwitches: 2,
            }),
          }),
        ]),
      );
    });

    it('404s when the flow belongs to another org (no cross-tenant leak)', async () => {
      prisma.sequentialInterview.findUnique.mockResolvedValue(
        makeFlow({ clerkOrgId: ORG_B }),
      );
      await expect(service.getCandidateDetail(ORG_A, 'seq_1')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('404s when the flow does not exist', async () => {
      prisma.sequentialInterview.findUnique.mockResolvedValue(null);
      await expect(
        service.getCandidateDetail(ORG_A, 'missing'),
      ).rejects.toThrow(NotFoundException);
    });
  });
});

function makeFlow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'seq_1',
    candidateId: 'user_1',
    status: 'IN_PROGRESS',
    stages: [InterviewCategory.HR, InterviewCategory.TECHNICAL],
    hrInterviewId: 'int_hr',
    technicalInterviewId: 'int_tech',
    codingInterviewId: null,
    jobId: 'job_1',
    clerkOrgId: ORG_A,
    targetJobDescription: 'Build UI.',
    difficulty: InterviewDifficulty.SENIOR,
    codingLanguage: null,
    createdAt: new Date('2026-05-22T00:00:00Z'),
    completedAt: null,
    candidate: {
      id: 'user_1',
      email: 'candidate@example.com',
      targetRole: 'Frontend Engineer',
    },
    job: { id: 'job_1', title: 'Senior Frontend Engineer' },
    ...overrides,
  };
}

function makeInterview(overrides: Record<string, unknown> = {}) {
  return {
    id: 'int_1',
    candidateId: 'user_1',
    jobId: 'job_1',
    clerkOrgId: ORG_A,
    status: 'COMPLETED',
    transcript: null,
    videoUrl: null,
    createdAt: new Date('2026-05-22T00:00:00Z'),
    category: InterviewCategory.TECHNICAL,
    discipline: null,
    specialization: null,
    difficulty: InterviewDifficulty.SENIOR,
    targetRoleOverride: null,
    seniorityOverride: null,
    techStackOverride: [],
    languageOverride: null,
    practiceQuestion: null,
    practiceQuestionSourceInterviewId: null,
    dailyChallengeDate: null,
    conversationId: null,
    selectedProblemIds: [],
    targetJobDescription: null,
    generatedPlan: null,
    sequentialInterviewId: 'seq_1',
    sequentialStage: 'technical',
    evaluation: null,
    ...overrides,
  };
}
