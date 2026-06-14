import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  InterviewCategory,
  InterviewDifficulty,
  JobInvitationStatus,
  JobWorkMode,
} from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsEmail,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class InviteJobCandidatesDto {
  @ApiProperty({
    type: [String],
    description:
      'Candidate email allowlist. Existing revoked invitations are reopened.',
    example: ['candidate@example.com'],
    minItems: 1,
    maxItems: 100,
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsEmail({}, { each: true })
  emails: string[];
}

export class PublicJobListQueryDto {
  @ApiPropertyOptional({
    description:
      'Flexible token search across title, company, location, description, skills, technical hints, and work mode.',
    example: 'react remote istanbul',
    maxLength: 120,
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;

  @ApiPropertyOptional({
    description: 'Case-insensitive location filter.',
    example: 'Istanbul',
    maxLength: 120,
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  location?: string;

  @ApiPropertyOptional({
    enum: JobWorkMode,
    description: 'Filter by remote, hybrid, or on-site roles.',
    example: JobWorkMode.REMOTE,
  })
  @IsOptional()
  @IsEnum(JobWorkMode)
  workMode?: JobWorkMode;

  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  pageSize?: number;
}

export class JobInvitationResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() jobId: string;
  @ApiProperty() clerkOrgId: string;
  @ApiProperty({ example: 'candidate@example.com' }) email: string;
  @ApiProperty({ example: 'user_recruiter_123' }) invitedByUserId: string;
  @ApiPropertyOptional({ nullable: true }) candidateId: string | null;
  @ApiPropertyOptional({ nullable: true })
  sequentialInterviewId: string | null;
  @ApiProperty({ enum: JobInvitationStatus }) status: JobInvitationStatus;
  @ApiProperty() createdAt: Date;
  @ApiProperty() updatedAt: Date;
}

export class CandidateInvitationDto {
  @ApiProperty() id: string;
  @ApiProperty() jobId: string;
  @ApiProperty() title: string;
  @ApiPropertyOptional({ nullable: true }) companyName: string | null;
  @ApiPropertyOptional({ nullable: true }) location: string | null;
  @ApiPropertyOptional({ enum: JobWorkMode, nullable: true })
  workMode: JobWorkMode | null;
  @ApiProperty({ type: [String] }) skills: string[];
  @ApiProperty({ enum: InterviewDifficulty }) seniority: InterviewDifficulty;
  @ApiProperty({ enum: InterviewCategory, isArray: true })
  stages: InterviewCategory[];
  @ApiProperty({ enum: JobInvitationStatus }) status: JobInvitationStatus;
  @ApiPropertyOptional({ nullable: true }) expiresAt: Date | null;
  @ApiProperty({
    description: 'Whether the posting is still accepting candidates.',
  })
  open: boolean;
  @ApiProperty() invitedAt: Date;
}
