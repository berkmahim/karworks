import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { mock, mockDeep, mockReset } from 'jest-mock-extended';
import { InterviewSchedule, InterviewScheduleStatus } from '@prisma/client';
import { InterviewScheduleService } from './interview-schedule.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { EmailService } from '../email/email.service';

const ORG_ID = 'org_abc';
const OTHER_ORG = 'org_other';
const USER_ID = 'user_recruiter';
const SCHEDULE_ID = '44444444-4444-4444-4444-444444444444';
const FLOW_ID = '55555555-5555-5555-5555-555555555555';
const JOB_ID = '66666666-6666-6666-6666-666666666666';
const START = new Date('2026-06-01T10:00:00.000Z');
const END = new Date('2026-06-01T11:00:00.000Z');

function makeSchedule(
  overrides: Partial<InterviewSchedule> = {},
): InterviewSchedule {
  return {
    id: SCHEDULE_ID,
    clerkOrgId: ORG_ID,
    sequentialInterviewId: FLOW_ID,
    jobId: JOB_ID,
    candidateEmail: 'candidate@example.com',
    scheduledStart: START,
    scheduledEnd: END,
    durationMinutes: 60,
    timezone: 'Europe/Istanbul',
    status: InterviewScheduleStatus.SCHEDULED,
    sequence: 0,
    location: 'Google Meet',
    meetingUrl: 'https://meet.google.com/abc-defg-hij',
    calendarProvider: null,
    calendarEventId: null,
    createdByUserId: USER_ID,
    updatedByUserId: null,
    createdAt: new Date('2026-05-30T00:00:00.000Z'),
    updatedAt: new Date('2026-05-30T00:00:00.000Z'),
    ...overrides,
  };
}

describe('InterviewScheduleService', () => {
  let service: InterviewScheduleService;
  const prisma = mockDeep<PrismaService>();
  const audit = mock<AuditService>();
  const email = mock<EmailService>();

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InterviewScheduleService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: audit },
        { provide: EmailService, useValue: email },
      ],
    }).compile();
    service = module.get(InterviewScheduleService);
    audit.record.mockResolvedValue(undefined);
    email.send.mockResolvedValue(undefined);
  });

  afterEach(() => {
    mockReset(prisma);
    mockReset(audit);
    mockReset(email);
  });

  it('creates an org-scoped schedule and sends a calendar invite', async () => {
    prisma.jobPosting.findFirst.mockResolvedValue({ id: JOB_ID });
    prisma.sequentialInterview.findFirst.mockResolvedValue({ id: FLOW_ID });
    prisma.interviewSchedule.create.mockResolvedValue(makeSchedule());

    const result = await service.create(ORG_ID, USER_ID, {
      sequentialInterviewId: FLOW_ID,
      jobId: JOB_ID,
      candidateEmail: 'Candidate@Example.com',
      scheduledStart: START.toISOString(),
      durationMinutes: 60,
      timezone: 'Europe/Istanbul',
      location: 'Google Meet',
      meetingUrl: 'https://meet.google.com/abc-defg-hij',
    });

    expect(result.id).toBe(SCHEDULE_ID);
    expect(prisma.interviewSchedule.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        clerkOrgId: ORG_ID,
        candidateEmail: 'candidate@example.com',
        scheduledStart: START,
        scheduledEnd: END,
      }),
    });
    expect(email.send).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'candidate@example.com',
        subject: 'Interview scheduled',
        attachments: [
          expect.objectContaining({
            filename: 'karworks-interview.ics',
            contentType: 'text/calendar; charset=utf-8; method=REQUEST',
          }),
        ],
      }),
    );
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'interview.schedule.create',
        targetId: SCHEDULE_ID,
      }),
    );
  });

  it('404s when a referenced flow belongs to another org', async () => {
    prisma.sequentialInterview.findFirst.mockResolvedValue(null);

    await expect(
      service.create(OTHER_ORG, USER_ID, {
        sequentialInterviewId: FLOW_ID,
        candidateEmail: 'candidate@example.com',
        scheduledStart: START.toISOString(),
        durationMinutes: 60,
        timezone: 'Europe/Istanbul',
      }),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.interviewSchedule.create).not.toHaveBeenCalled();
  });

  it('lists schedules with query filters', async () => {
    prisma.interviewSchedule.findMany.mockResolvedValue([makeSchedule()]);

    const result = await service.listForOrg(ORG_ID, {
      jobId: JOB_ID,
      sequentialInterviewId: FLOW_ID,
      candidateEmail: 'Candidate@Example.com',
      status: InterviewScheduleStatus.SCHEDULED,
    });

    expect(result).toHaveLength(1);
    expect(prisma.interviewSchedule.findMany).toHaveBeenCalledWith({
      where: {
        clerkOrgId: ORG_ID,
        jobId: JOB_ID,
        sequentialInterviewId: FLOW_ID,
        candidateEmail: 'candidate@example.com',
        status: InterviewScheduleStatus.SCHEDULED,
      },
      orderBy: { scheduledStart: 'asc' },
    });
  });

  it('reschedules and increments the calendar sequence', async () => {
    prisma.interviewSchedule.findFirst.mockResolvedValue(makeSchedule());
    prisma.interviewSchedule.update.mockResolvedValue(
      makeSchedule({
        scheduledStart: new Date('2026-06-02T10:00:00.000Z'),
        scheduledEnd: new Date('2026-06-02T11:30:00.000Z'),
        durationMinutes: 90,
        status: InterviewScheduleStatus.RESCHEDULED,
        sequence: 1,
        updatedByUserId: USER_ID,
      }),
    );

    const result = await service.reschedule(SCHEDULE_ID, ORG_ID, USER_ID, {
      scheduledStart: '2026-06-02T10:00:00.000Z',
      durationMinutes: 90,
    });

    expect(result.status).toBe(InterviewScheduleStatus.RESCHEDULED);
    expect(prisma.interviewSchedule.update).toHaveBeenCalledWith({
      where: { id: SCHEDULE_ID },
      data: expect.objectContaining({
        status: InterviewScheduleStatus.RESCHEDULED,
        sequence: { increment: 1 },
      }),
    });
    expect(email.send).toHaveBeenCalledWith(
      expect.objectContaining({ subject: 'Interview rescheduled' }),
    );
  });

  it('cancels with METHOD:CANCEL in the ICS attachment', async () => {
    prisma.interviewSchedule.findFirst.mockResolvedValue(makeSchedule());
    prisma.interviewSchedule.update.mockResolvedValue(
      makeSchedule({
        status: InterviewScheduleStatus.CANCELLED,
        sequence: 1,
      }),
    );

    await service.cancel(SCHEDULE_ID, ORG_ID, USER_ID);

    const attachment = email.send.mock.calls[0][0].attachments?.[0];
    expect(attachment?.contentType).toBe(
      'text/calendar; charset=utf-8; method=CANCEL',
    );
    expect(attachment?.content).toContain('METHOD:CANCEL');
    expect(attachment?.content).toContain('STATUS:CANCELLED');
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'interview.schedule.cancel' }),
    );
  });

  it('builds a deterministic RFC-5545 event shell', () => {
    const ics = service.buildIcs({
      schedule: makeSchedule(),
      method: 'REQUEST',
      summary: 'Karworks interview',
      description: 'Bring notes, questions; and context.',
    });

    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('METHOD:REQUEST');
    expect(ics).toContain(`UID:${SCHEDULE_ID}@karworks.ai`);
    expect(ics).toContain('DTSTART:20260601T100000Z');
    expect(ics).toContain('DTEND:20260601T110000Z');
    expect(ics).toContain(
      'DESCRIPTION:Bring notes\\, questions\\; and context.',
    );
  });
});
