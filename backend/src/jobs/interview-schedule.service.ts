import {
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import {
  InterviewSchedule,
  InterviewScheduleStatus,
  Prisma,
} from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { CalendarConnectionService } from '../calendar/calendar-connection.service';
import { EmailService } from '../email/email.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateInterviewScheduleDto,
  InterviewScheduleQueryDto,
  InterviewScheduleResponseDto,
  RescheduleInterviewScheduleDto,
} from './dto/interview-schedule.dto';

interface CalendarInviteInput {
  schedule: InterviewSchedule;
  method: 'REQUEST' | 'CANCEL';
  summary: string;
  description: string;
}

/**
 * Org-scoped recruiter scheduling workflow. Creates, reschedules, and cancels
 * candidate appointments and sends an RFC-5545 calendar attachment through the
 * existing EmailService transport.
 */
@Injectable()
export class InterviewScheduleService {
  private readonly logger = new Logger(InterviewScheduleService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly email: EmailService,
    @Optional() private readonly calendars?: CalendarConnectionService,
  ) {}

  async create(
    clerkOrgId: string,
    actorUserId: string,
    dto: CreateInterviewScheduleDto,
  ): Promise<InterviewScheduleResponseDto> {
    await this.assertReferencesBelongToOrg(clerkOrgId, {
      jobId: dto.jobId,
      sequentialInterviewId: dto.sequentialInterviewId,
    });
    const scheduledStart = new Date(dto.scheduledStart);
    const durationMinutes = dto.durationMinutes;
    const scheduledEnd = this.addMinutes(scheduledStart, durationMinutes);
    let row = await this.prisma.interviewSchedule.create({
      data: {
        clerkOrgId,
        sequentialInterviewId: dto.sequentialInterviewId ?? null,
        jobId: dto.jobId ?? null,
        candidateEmail: dto.candidateEmail.toLowerCase(),
        scheduledStart,
        scheduledEnd,
        durationMinutes,
        timezone: dto.timezone.trim(),
        location: dto.location?.trim() || null,
        meetingUrl: dto.meetingUrl?.trim() || null,
        createdByUserId: actorUserId,
      },
    });

    row = await this.mirrorCalendar(row, actorUserId, 'scheduled');
    await this.sendCalendarEmail(row, 'scheduled');
    void this.audit.record({
      clerkOrgId,
      actorUserId,
      action: 'interview.schedule.create',
      targetType: 'InterviewSchedule',
      targetId: row.id,
      metadata: { candidateEmail: row.candidateEmail, jobId: row.jobId },
    });
    this.logger.log(
      `Interview schedule ${row.id} created in org ${clerkOrgId}`,
    );
    return this.toResponse(row);
  }

  async listForOrg(
    clerkOrgId: string,
    query: InterviewScheduleQueryDto,
  ): Promise<InterviewScheduleResponseDto[]> {
    const where: Prisma.InterviewScheduleWhereInput = { clerkOrgId };
    if (query.jobId) where.jobId = query.jobId;
    if (query.sequentialInterviewId)
      where.sequentialInterviewId = query.sequentialInterviewId;
    if (query.candidateEmail)
      where.candidateEmail = query.candidateEmail.toLowerCase();
    if (query.status) where.status = query.status;

    const rows = await this.prisma.interviewSchedule.findMany({
      where,
      orderBy: { scheduledStart: 'asc' },
    });
    return rows.map((row) => this.toResponse(row));
  }

  async findOneForOrg(
    id: string,
    clerkOrgId: string,
  ): Promise<InterviewScheduleResponseDto> {
    return this.toResponse(await this.getOwnedOrThrow(id, clerkOrgId));
  }

  async reschedule(
    id: string,
    clerkOrgId: string,
    actorUserId: string,
    dto: RescheduleInterviewScheduleDto,
  ): Promise<InterviewScheduleResponseDto> {
    const existing = await this.getOwnedOrThrow(id, clerkOrgId);
    const durationMinutes = dto.durationMinutes ?? existing.durationMinutes;
    const scheduledStart = new Date(dto.scheduledStart);
    const data: Prisma.InterviewScheduleUpdateInput = {
      scheduledStart,
      scheduledEnd: this.addMinutes(scheduledStart, durationMinutes),
      durationMinutes,
      timezone: dto.timezone?.trim() ?? existing.timezone,
      location:
        dto.location !== undefined ? dto.location.trim() || null : undefined,
      meetingUrl:
        dto.meetingUrl !== undefined
          ? dto.meetingUrl.trim() || null
          : undefined,
      status: InterviewScheduleStatus.RESCHEDULED,
      sequence: { increment: 1 },
      updatedByUserId: actorUserId,
    };
    let row = await this.prisma.interviewSchedule.update({
      where: { id },
      data,
    });

    row = await this.mirrorCalendar(row, actorUserId, 'rescheduled');
    await this.sendCalendarEmail(row, 'rescheduled');
    void this.audit.record({
      clerkOrgId,
      actorUserId,
      action: 'interview.schedule.reschedule',
      targetType: 'InterviewSchedule',
      targetId: row.id,
      metadata: { sequence: row.sequence },
    });
    return this.toResponse(row);
  }

  async cancel(
    id: string,
    clerkOrgId: string,
    actorUserId: string,
  ): Promise<InterviewScheduleResponseDto> {
    await this.getOwnedOrThrow(id, clerkOrgId);
    const row = await this.prisma.interviewSchedule.update({
      where: { id },
      data: {
        status: InterviewScheduleStatus.CANCELLED,
        sequence: { increment: 1 },
        updatedByUserId: actorUserId,
      },
    });

    await this.mirrorCalendar(row, actorUserId, 'cancelled');
    await this.sendCalendarEmail(row, 'cancelled');
    void this.audit.record({
      clerkOrgId,
      actorUserId,
      action: 'interview.schedule.cancel',
      targetType: 'InterviewSchedule',
      targetId: row.id,
      metadata: { sequence: row.sequence },
    });
    return this.toResponse(row);
  }

  buildIcs(input: CalendarInviteInput): string {
    const { schedule, method, summary, description } = input;
    const status =
      schedule.status === InterviewScheduleStatus.CANCELLED
        ? 'CANCELLED'
        : 'CONFIRMED';
    return [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Karworks//Interview Scheduling//EN',
      `METHOD:${method}`,
      'BEGIN:VEVENT',
      `UID:${schedule.id}@karworks.ai`,
      `DTSTAMP:${this.toIcsDate(new Date())}`,
      `DTSTART:${this.toIcsDate(schedule.scheduledStart)}`,
      `DTEND:${this.toIcsDate(schedule.scheduledEnd)}`,
      `SUMMARY:${this.escapeIcs(summary)}`,
      `DESCRIPTION:${this.escapeIcs(description)}`,
      `ORGANIZER;CN=Karworks:MAILTO:${this.organizerEmail()}`,
      `ATTENDEE;ROLE=REQ-PARTICIPANT;PARTSTAT=NEEDS-ACTION;RSVP=TRUE:MAILTO:${schedule.candidateEmail}`,
      `STATUS:${status}`,
      `SEQUENCE:${schedule.sequence}`,
      schedule.location ? `LOCATION:${this.escapeIcs(schedule.location)}` : '',
      'END:VEVENT',
      'END:VCALENDAR',
    ]
      .filter(Boolean)
      .join('\r\n');
  }

  private async assertReferencesBelongToOrg(
    clerkOrgId: string,
    refs: { jobId?: string; sequentialInterviewId?: string },
  ): Promise<void> {
    if (refs.jobId) {
      const job = await this.prisma.jobPosting.findFirst({
        where: { id: refs.jobId, clerkOrgId },
        select: { id: true },
      });
      if (!job) throw new NotFoundException('Job posting not found');
    }
    if (refs.sequentialInterviewId) {
      const flow = await this.prisma.sequentialInterview.findFirst({
        where: { id: refs.sequentialInterviewId, clerkOrgId },
        select: { id: true },
      });
      if (!flow) throw new NotFoundException('Candidate flow not found');
    }
  }

  private async getOwnedOrThrow(
    id: string,
    clerkOrgId: string,
  ): Promise<InterviewSchedule> {
    const row = await this.prisma.interviewSchedule.findFirst({
      where: { id, clerkOrgId },
    });
    if (!row) {
      throw new NotFoundException('Interview schedule not found');
    }
    return row;
  }

  private async sendCalendarEmail(
    schedule: InterviewSchedule,
    event: 'scheduled' | 'rescheduled' | 'cancelled',
  ): Promise<void> {
    const { subject, text, isCancel } = this.calendarCopy(schedule, event);
    const ics = this.buildIcs({
      schedule,
      method: isCancel ? 'CANCEL' : 'REQUEST',
      summary: 'Karworks interview',
      description: text,
    });
    await this.email.send({
      to: schedule.candidateEmail,
      subject,
      text,
      attachments: [
        {
          filename: 'karworks-interview.ics',
          content: ics,
          contentType: `text/calendar; charset=utf-8; method=${isCancel ? 'CANCEL' : 'REQUEST'}`,
        },
      ],
    });
  }

  private async mirrorCalendar(
    schedule: InterviewSchedule,
    actorUserId: string,
    event: 'scheduled' | 'rescheduled' | 'cancelled',
  ): Promise<InterviewSchedule> {
    if (!this.calendars) return schedule;
    const { text, isCancel } = this.calendarCopy(schedule, event);
    const mirrored = await this.calendars.mirrorSchedule({
      clerkOrgId: schedule.clerkOrgId,
      actorUserId,
      schedule,
      action: isCancel ? 'delete' : 'upsert',
      summary: 'Karworks interview',
      description: text,
    });
    if (!mirrored || isCancel) return schedule;
    return this.prisma.interviewSchedule.update({
      where: { id: schedule.id },
      data: {
        calendarProvider: mirrored.provider,
        calendarEventId: mirrored.eventId,
      },
    });
  }

  private calendarCopy(
    schedule: InterviewSchedule,
    event: 'scheduled' | 'rescheduled' | 'cancelled',
  ): { subject: string; text: string; isCancel: boolean } {
    const isCancel = event === 'cancelled';
    const subject = isCancel
      ? 'Interview cancelled'
      : event === 'rescheduled'
        ? 'Interview rescheduled'
        : 'Interview scheduled';
    const when = this.formatDisplayDate(schedule);
    const location = schedule.meetingUrl || schedule.location;
    const text = [
      `${subject}.`,
      '',
      `Time: ${when}`,
      location ? `Location: ${location}` : null,
      '',
      isCancel
        ? 'This interview appointment has been cancelled.'
        : 'A calendar invite is attached to this email.',
    ]
      .filter((line): line is string => line !== null)
      .join('\n');
    return { subject, text, isCancel };
  }

  private addMinutes(date: Date, minutes: number): Date {
    return new Date(date.getTime() + minutes * 60_000);
  }

  private toIcsDate(date: Date): string {
    return date
      .toISOString()
      .replace(/[-:]/g, '')
      .replace(/\.\d{3}Z$/, 'Z');
  }

  private escapeIcs(value: string): string {
    return value
      .replace(/\\/g, '\\\\')
      .replace(/\n/g, '\\n')
      .replace(/,/g, '\\,')
      .replace(/;/g, '\\;');
  }

  private organizerEmail(): string {
    const from =
      process.env.EMAIL_FROM ?? 'Karworks <notifications@karworks.ai>';
    const match = from.match(/<([^>]+)>/);
    return match?.[1] ?? from;
  }

  private formatDisplayDate(schedule: InterviewSchedule): string {
    return new Intl.DateTimeFormat('en', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: schedule.timezone,
    }).format(schedule.scheduledStart);
  }

  private toResponse(
    schedule: InterviewSchedule,
  ): InterviewScheduleResponseDto {
    return {
      id: schedule.id,
      clerkOrgId: schedule.clerkOrgId,
      sequentialInterviewId: schedule.sequentialInterviewId,
      jobId: schedule.jobId,
      candidateEmail: schedule.candidateEmail,
      scheduledStart: schedule.scheduledStart,
      scheduledEnd: schedule.scheduledEnd,
      durationMinutes: schedule.durationMinutes,
      timezone: schedule.timezone,
      status: schedule.status,
      sequence: schedule.sequence,
      location: schedule.location,
      meetingUrl: schedule.meetingUrl,
      calendarProvider: schedule.calendarProvider,
      calendarEventId: schedule.calendarEventId,
      createdByUserId: schedule.createdByUserId,
      updatedByUserId: schedule.updatedByUserId,
      createdAt: schedule.createdAt,
      updatedAt: schedule.updatedAt,
    };
  }
}
