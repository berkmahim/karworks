import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  CandidatePipelineStatus,
  InterviewCategory,
  InterviewStatus,
  JobVisibility,
  JobWorkMode,
  OrganizationAccountStatus,
  SequentialInterviewStatus,
  TranscriptVisibility,
  UserAccountStatus,
} from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class AdminCandidateQueryDto {
  @ApiPropertyOptional({ maxLength: 120 })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;

  @ApiPropertyOptional({ example: 'org_2abc123' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  clerkOrgId?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  jobId?: string;

  @ApiPropertyOptional({ enum: CandidatePipelineStatus })
  @IsOptional()
  @IsEnum(CandidatePipelineStatus)
  pipelineStatus?: CandidatePipelineStatus;

  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ default: 25, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number;
}

export class AdminCandidateStageDto {
  @ApiProperty({ enum: InterviewCategory })
  category: InterviewCategory;

  @ApiProperty({ enum: InterviewStatus })
  status: InterviewStatus;

  @ApiPropertyOptional({ nullable: true, example: 82 })
  score: number | null;

  @ApiPropertyOptional({ nullable: true })
  interviewId: string | null;
}

export class AdminCandidateRowDto {
  @ApiProperty()
  sequentialInterviewId: string;

  @ApiProperty()
  candidateId: string;

  @ApiProperty()
  candidateEmail: string;

  @ApiPropertyOptional({ nullable: true })
  clerkOrgId: string | null;

  @ApiPropertyOptional({ nullable: true })
  jobId: string | null;

  @ApiPropertyOptional({ nullable: true })
  jobTitle: string | null;

  @ApiProperty({ enum: SequentialInterviewStatus })
  status: SequentialInterviewStatus;

  @ApiPropertyOptional({ nullable: true, example: 79 })
  overallScore: number | null;

  @ApiProperty({ enum: CandidatePipelineStatus })
  pipelineStatus: CandidatePipelineStatus;

  @ApiPropertyOptional({ nullable: true })
  note: string | null;

  @ApiProperty({ type: [AdminCandidateStageDto] })
  stages: AdminCandidateStageDto[];

  @ApiProperty()
  startedAt: Date;

  @ApiPropertyOptional({ nullable: true })
  completedAt: Date | null;
}

export class AdminCandidateListResponseDto {
  @ApiProperty({ type: [AdminCandidateRowDto] })
  rows: AdminCandidateRowDto[];

  @ApiProperty()
  total: number;

  @ApiProperty()
  page: number;

  @ApiProperty()
  pageSize: number;
}

export class AdminCandidateDetailDto extends AdminCandidateRowDto {
  @ApiPropertyOptional({ nullable: true })
  targetRole: string | null;
}

export class AdminUpdateCandidateReviewDto {
  @ApiPropertyOptional({ enum: CandidatePipelineStatus })
  @IsOptional()
  @IsEnum(CandidatePipelineStatus)
  pipelineStatus?: CandidatePipelineStatus;

  @ApiPropertyOptional({ nullable: true, maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string | null;
}

export class AdminRecruiterQueryDto {
  @ApiPropertyOptional({ maxLength: 120 })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;

  @ApiPropertyOptional({ example: 'org_2abc123' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  clerkOrgId?: string;

  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ default: 25, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number;
}

export class AdminRecruiterRowDto {
  @ApiProperty()
  userId: string;

  @ApiProperty()
  email: string;

  @ApiProperty({ enum: UserAccountStatus })
  status: UserAccountStatus;

  @ApiProperty({ type: [String] })
  orgIds: string[];

  @ApiProperty()
  jobPostingCount: number;

  @ApiProperty()
  createdAt: Date;
}

export class AdminRecruiterListResponseDto {
  @ApiProperty({ type: [AdminRecruiterRowDto] })
  rows: AdminRecruiterRowDto[];

  @ApiProperty()
  total: number;

  @ApiProperty()
  page: number;

  @ApiProperty()
  pageSize: number;
}

export class AdminUpdateOrgSettingsDto {
  @ApiPropertyOptional({ enum: OrganizationAccountStatus })
  @IsOptional()
  @IsEnum(OrganizationAccountStatus)
  status?: OrganizationAccountStatus;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  suspensionReason?: string;

  @ApiPropertyOptional({ minimum: 30, maximum: 2555 })
  @IsOptional()
  @IsInt()
  @Min(30)
  @Max(2555)
  retentionDays?: number;

  @ApiPropertyOptional({ enum: TranscriptVisibility })
  @IsOptional()
  @IsEnum(TranscriptVisibility)
  transcriptVisibility?: TranscriptVisibility;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  exportEnabled?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  requireScorecard?: boolean;

  @ApiPropertyOptional({ nullable: true, minimum: 1, maximum: 10000 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10000)
  seatLimit?: number | null;
}

export class AdminOrgSettingsResponseDto {
  @ApiProperty()
  clerkOrgId: string;

  @ApiProperty({ enum: OrganizationAccountStatus })
  status: OrganizationAccountStatus;

  @ApiPropertyOptional({ nullable: true })
  suspensionReason: string | null;

  @ApiProperty()
  retentionDays: number;

  @ApiProperty({ enum: TranscriptVisibility })
  transcriptVisibility: TranscriptVisibility;

  @ApiProperty()
  exportEnabled: boolean;

  @ApiProperty()
  requireScorecard: boolean;

  @ApiPropertyOptional({ nullable: true })
  seatLimit: number | null;

  @ApiProperty()
  seatsUsed: number;
}

export class AdminUpdateJobStatusDto {
  @ApiPropertyOptional({ enum: ['ACTIVE', 'CLOSED', 'DRAFT'] })
  @IsOptional()
  @IsIn(['ACTIVE', 'CLOSED', 'DRAFT'])
  status?: 'ACTIVE' | 'CLOSED' | 'DRAFT';

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  adminLocked?: boolean;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

export class AdminJobStatusResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  status: string;

  @ApiProperty()
  adminLocked: boolean;

  @ApiPropertyOptional({ nullable: true })
  adminLockReason: string | null;

  @ApiProperty({ enum: JobVisibility })
  visibility: JobVisibility;

  @ApiPropertyOptional({ enum: JobWorkMode, nullable: true })
  workMode: JobWorkMode | null;
}
