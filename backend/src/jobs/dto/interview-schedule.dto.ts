import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CalendarProvider, InterviewScheduleStatus } from '@prisma/client';
import {
  IsDateString,
  IsEmail,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

/**
 * Body for scheduling a candidate interview. The recruiter org and actor are
 * read from the session; `candidateEmail` is used because a candidate may not
 * have accepted the invite or created an account yet.
 */
export class CreateInterviewScheduleDto {
  @ApiPropertyOptional({
    description: 'Existing candidate pipeline / SequentialInterview UUID.',
  })
  @IsOptional()
  @IsUUID()
  sequentialInterviewId?: string;

  @ApiPropertyOptional({
    description: 'Optional job posting UUID this appointment belongs to.',
  })
  @IsOptional()
  @IsUUID()
  jobId?: string;

  @ApiProperty({ example: 'candidate@example.com' })
  @IsEmail()
  candidateEmail: string;

  @ApiProperty({
    description: 'Scheduled start time as an ISO-8601 timestamp.',
    example: '2026-06-01T10:00:00.000Z',
  })
  @IsDateString()
  scheduledStart: string;

  @ApiProperty({
    description: 'Interview duration in minutes.',
    minimum: 15,
    maximum: 480,
    default: 60,
  })
  @IsInt()
  @Min(15)
  @Max(480)
  durationMinutes: number;

  @ApiProperty({
    description: 'IANA timezone used for display copy.',
    example: 'Europe/Istanbul',
  })
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  timezone: string;

  @ApiPropertyOptional({ example: 'Google Meet' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  location?: string;

  @ApiPropertyOptional({ example: 'https://meet.google.com/abc-defg-hij' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  meetingUrl?: string;
}

/** Body for rescheduling an existing appointment. */
export class RescheduleInterviewScheduleDto {
  @ApiProperty({
    description: 'New scheduled start time as an ISO-8601 timestamp.',
    example: '2026-06-02T10:00:00.000Z',
  })
  @IsDateString()
  scheduledStart: string;

  @ApiPropertyOptional({ minimum: 15, maximum: 480 })
  @IsOptional()
  @IsInt()
  @Min(15)
  @Max(480)
  durationMinutes?: number;

  @ApiPropertyOptional({ example: 'Europe/Istanbul' })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  timezone?: string;

  @ApiPropertyOptional({ example: 'Google Meet' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  location?: string;

  @ApiPropertyOptional({ example: 'https://meet.google.com/abc-defg-hij' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  meetingUrl?: string;
}

export class InterviewScheduleQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  jobId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  sequentialInterviewId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsEmail()
  candidateEmail?: string;

  @ApiPropertyOptional({ enum: InterviewScheduleStatus })
  @IsOptional()
  @IsEnum(InterviewScheduleStatus)
  status?: InterviewScheduleStatus;
}

export class InterviewScheduleResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  clerkOrgId: string;

  @ApiPropertyOptional({ nullable: true })
  sequentialInterviewId: string | null;

  @ApiPropertyOptional({ nullable: true })
  jobId: string | null;

  @ApiProperty()
  candidateEmail: string;

  @ApiProperty()
  scheduledStart: Date;

  @ApiProperty()
  scheduledEnd: Date;

  @ApiProperty()
  durationMinutes: number;

  @ApiProperty()
  timezone: string;

  @ApiProperty({ enum: InterviewScheduleStatus })
  status: InterviewScheduleStatus;

  @ApiProperty()
  sequence: number;

  @ApiPropertyOptional({ nullable: true })
  location: string | null;

  @ApiPropertyOptional({ nullable: true })
  meetingUrl: string | null;

  @ApiPropertyOptional({ enum: CalendarProvider, nullable: true })
  calendarProvider: CalendarProvider | null;

  @ApiPropertyOptional({ nullable: true })
  calendarEventId: string | null;

  @ApiProperty()
  createdByUserId: string;

  @ApiPropertyOptional({ nullable: true })
  updatedByUserId: string | null;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}
