import { Test, TestingModule } from '@nestjs/testing';
import { CalendarProvider, InterviewScheduleStatus } from '@prisma/client';
import { mock, mockDeep, mockReset } from 'jest-mock-extended';
import { CalendarConnectionService } from './calendar-connection.service';
import { CalendarProviderClient } from './calendar.types';
import { createCalendarAdapter } from './adapters/calendar-adapter.factory';
import { encryptCredential } from '../common/crypto/credential-cipher';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

jest.mock('./adapters/calendar-adapter.factory', () => ({
  createCalendarAdapter: jest.fn(),
}));

const createCalendarAdapterMock = jest.mocked(createCalendarAdapter);

const ORG = 'org_1';
const USER = 'user_1';
const SCHEDULE_ID = 'sched_1';

describe('CalendarConnectionService', () => {
  let service: CalendarConnectionService;
  const prisma = mockDeep<PrismaService>();
  const audit = mock<AuditService>();
  const adapter = mock<CalendarProviderClient>();
  const originalEnv = {
    key: process.env.ATS_CREDENTIAL_KEY,
    state: process.env.CALENDAR_STATE_SECRET,
    frontend: process.env.FRONTEND_URL,
  };

  beforeEach(async () => {
    process.env.ATS_CREDENTIAL_KEY = 'calendar-test-secret';
    process.env.CALENDAR_STATE_SECRET = 'calendar-state-secret';
    process.env.FRONTEND_URL = 'https://app.test';
    adapter.provider = CalendarProvider.GOOGLE;
    adapter.isConfigured.mockReturnValue(true);
    adapter.getAuthUrl.mockReturnValue('https://oauth.test/consent');
    adapter.exchangeCode.mockResolvedValue({
      tokens: { accessToken: 'access', refreshToken: 'refresh' },
      email: 'recruiter@example.com',
      calendarId: 'primary',
    });
    adapter.refreshIfNeeded.mockImplementation((tokens) =>
      Promise.resolve(tokens),
    );
    adapter.upsertEvent.mockResolvedValue({ eventId: 'event_1' });
    adapter.deleteEvent.mockResolvedValue(undefined);
    adapter.getFreeBusy.mockResolvedValue([
      { start: '2026-06-01T10:00:00Z', end: '2026-06-01T11:00:00Z' },
    ]);
    createCalendarAdapterMock.mockReturnValue(adapter);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CalendarConnectionService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: audit },
      ],
    }).compile();
    service = module.get(CalendarConnectionService);
    audit.record.mockResolvedValue(undefined);
  });

  afterEach(() => {
    process.env.ATS_CREDENTIAL_KEY = originalEnv.key;
    process.env.CALENDAR_STATE_SECRET = originalEnv.state;
    process.env.FRONTEND_URL = originalEnv.frontend;
    mockReset(prisma);
    mockReset(audit);
    mockReset(adapter);
    createCalendarAdapterMock.mockReset();
  });

  it('creates a signed OAuth consent URL', () => {
    const url = service.getConnectUrl({
      clerkOrgId: ORG,
      clerkUserId: USER,
      provider: CalendarProvider.GOOGLE,
    });

    expect(url).toBe('https://oauth.test/consent');
    expect(adapter.getAuthUrl).toHaveBeenCalledWith(
      expect.stringMatching(/^[^.]+\.[^.]+$/),
      expect.stringContaining('/recruiter/calendar/callback/GOOGLE'),
    );
  });

  it('handles OAuth callback and stores encrypted tokens', async () => {
    service.getConnectUrl({
      clerkOrgId: ORG,
      clerkUserId: USER,
      provider: CalendarProvider.GOOGLE,
    });
    const state = adapter.getAuthUrl.mock.calls[0][0];
    prisma.calendarConnection.upsert.mockResolvedValue({
      id: 'conn_1',
      clerkOrgId: ORG,
      clerkUserId: USER,
      provider: CalendarProvider.GOOGLE,
      encryptedTokens: 'encrypted',
      calendarId: 'primary',
      email: 'recruiter@example.com',
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const result = await service.handleCallback({
      provider: CalendarProvider.GOOGLE,
      code: 'code',
      state,
    });

    expect(result.redirectUrl).toBe(
      'https://app.test/recruiter/settings?calendar=connected',
    );
    expect(prisma.calendarConnection.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          clerkOrgId: ORG,
          clerkUserId: USER,
          provider: CalendarProvider.GOOGLE,
          email: 'recruiter@example.com',
        }),
      }),
    );
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'calendar.connection.upsert' }),
    );
  });

  it('returns provider status rows for the recruiter', async () => {
    prisma.calendarConnection.findMany.mockResolvedValue([
      {
        id: 'conn_1',
        clerkOrgId: ORG,
        clerkUserId: USER,
        provider: CalendarProvider.GOOGLE,
        encryptedTokens: 'encrypted',
        calendarId: 'primary',
        email: 'recruiter@example.com',
        createdAt: new Date('2026-05-31T00:00:00Z'),
        updatedAt: new Date('2026-05-31T00:00:00Z'),
      },
    ]);

    const result = await service.listConnections(ORG, USER);

    expect(result).toContainEqual(
      expect.objectContaining({
        provider: CalendarProvider.GOOGLE,
        connected: true,
        email: 'recruiter@example.com',
      }),
    );
    expect(result).toContainEqual(
      expect.objectContaining({
        provider: CalendarProvider.MICROSOFT,
        connected: false,
      }),
    );
  });

  it('mirrors a schedule to the connected provider', async () => {
    prisma.calendarConnection.findFirst.mockResolvedValue(makeConnection());

    const result = await service.mirrorSchedule({
      clerkOrgId: ORG,
      actorUserId: USER,
      schedule: makeSchedule(),
      action: 'upsert',
      summary: 'Karworks interview',
      description: 'Interview scheduled.',
    });

    expect(result).toEqual({
      provider: CalendarProvider.GOOGLE,
      eventId: 'event_1',
    });
    expect(adapter.upsertEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        existingEventId: null,
        event: expect.objectContaining({ summary: 'Karworks interview' }),
      }),
    );
  });

  it('reads free/busy through the connected provider', async () => {
    prisma.calendarConnection.findFirst.mockResolvedValue(makeConnection());

    const result = await service.getFreeBusy({
      clerkOrgId: ORG,
      clerkUserId: USER,
      provider: CalendarProvider.GOOGLE,
      from: new Date('2026-06-01T00:00:00Z'),
      to: new Date('2026-06-02T00:00:00Z'),
    });

    expect(result.provider).toBe(CalendarProvider.GOOGLE);
    expect(result.busy).toHaveLength(1);
  });
});

function makeConnection() {
  return {
    id: 'conn_1',
    clerkOrgId: ORG,
    clerkUserId: USER,
    provider: CalendarProvider.GOOGLE,
    encryptedTokens: encryptCredential(
      JSON.stringify({ accessToken: 'access', refreshToken: 'refresh' }),
    ),
    calendarId: 'primary',
    email: 'recruiter@example.com',
    createdAt: new Date('2026-05-31T00:00:00Z'),
    updatedAt: new Date('2026-05-31T00:00:00Z'),
  };
}

function makeSchedule() {
  return {
    id: SCHEDULE_ID,
    clerkOrgId: ORG,
    sequentialInterviewId: 'seq_1',
    jobId: 'job_1',
    candidateEmail: 'candidate@example.com',
    scheduledStart: new Date('2026-06-01T10:00:00Z'),
    scheduledEnd: new Date('2026-06-01T11:00:00Z'),
    durationMinutes: 60,
    timezone: 'Europe/Istanbul',
    status: InterviewScheduleStatus.SCHEDULED,
    sequence: 0,
    location: null,
    meetingUrl: null,
    calendarProvider: null,
    calendarEventId: null,
    createdByUserId: USER,
    updatedByUserId: null,
    createdAt: new Date('2026-05-31T00:00:00Z'),
    updatedAt: new Date('2026-05-31T00:00:00Z'),
  };
}
