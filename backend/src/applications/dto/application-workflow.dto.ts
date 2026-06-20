import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ApplicationSource,
  ApplicationStageKind,
  ApplicationStageStatus,
  ApplicationStatus,
  AssignmentReviewDecision,
  AssignmentSubmissionMode,
  AssignmentSubmissionStatus,
  MalwareScanStatus,
  StageProgressionTrigger,
  StageUnlockMode,
} from '@prisma/client';
import { Type, Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEmail,
  IsEnum,
  IsIn,
  IsInt,
  IsISO8601,
  IsObject,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export const APPLICATION_DEADLINE_STATES = [
  'OPEN',
  'DUE_SOON',
  'OVERDUE',
  'CLOSED',
  'EXTENDED',
  'SUBMITTED',
] as const;

export type ApplicationDeadlineState =
  (typeof APPLICATION_DEADLINE_STATES)[number];

export const APPLICATION_SORT_FIELDS = [
  'createdAt',
  'updatedAt',
  'candidateEmail',
  'status',
] as const;

export type ApplicationSortField = (typeof APPLICATION_SORT_FIELDS)[number];

export const SORT_DIRECTIONS = ['asc', 'desc'] as const;

export type SortDirection = (typeof SORT_DIRECTIONS)[number];

export class StageAssignmentTemplateDto {
  @ApiProperty({
    description: 'Default assignment title shown to the candidate.',
    maxLength: 160,
  })
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  title: string;

  @ApiProperty({
    description: 'Assignment instructions and expected deliverables.',
    maxLength: 8000,
  })
  @IsString()
  @MinLength(10)
  @MaxLength(8000)
  description: string;

  @ApiPropertyOptional({
    description: 'Extra requirements, constraints, or evaluation criteria.',
    maxLength: 8000,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(8000)
  requirements?: string | null;

  @ApiPropertyOptional({
    description:
      'How many days after application creation the assignment is due.',
    minimum: 1,
    maximum: 90,
    default: 7,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(90)
  deadlineOffsetDays?: number;

  @ApiPropertyOptional({
    enum: AssignmentSubmissionMode,
    description: 'Allowed candidate submission channel.',
    default: AssignmentSubmissionMode.FILE_OR_LINK,
  })
  @IsOptional()
  @IsEnum(AssignmentSubmissionMode)
  submissionMode?: AssignmentSubmissionMode;

  @ApiPropertyOptional({
    description: 'Allowed filename extensions without dots.',
    example: ['pdf', 'zip', 'md'],
    default: ['pdf', 'zip'],
  })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(12)
  @IsString({ each: true })
  @MaxLength(12, { each: true })
  allowedExtensions?: string[];

  @ApiPropertyOptional({
    description: 'Maximum file size in bytes.',
    minimum: 1,
    maximum: 52428800,
    default: 10485760,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50 * 1024 * 1024)
  maxFileSizeBytes?: number;

  @ApiPropertyOptional({
    description: 'Whether the recruiter may request a revised submission.',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  revisionsAllowed?: boolean;

  @ApiPropertyOptional({
    description: 'Maximum revision count when revisions are enabled.',
    minimum: 1,
    maximum: 10,
    nullable: true,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10)
  maxRevisions?: number | null;
}

export class ApplicationStageDefinitionInputDto {
  @ApiProperty({
    enum: ApplicationStageKind,
    description: 'Workflow stage type.',
  })
  @IsEnum(ApplicationStageKind)
  kind: ApplicationStageKind;

  @ApiProperty({
    description: 'Recruiter/candidate-visible stage name.',
    maxLength: 120,
  })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name: string;

  @ApiPropertyOptional({
    description: 'Stage instructions or expectations.',
    maxLength: 4000,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  description?: string | null;

  @ApiPropertyOptional({
    enum: StageUnlockMode,
    description:
      'Whether the stage unlocks automatically, manually, or immediately.',
    default: StageUnlockMode.AUTOMATIC,
  })
  @IsOptional()
  @IsEnum(StageUnlockMode)
  unlockMode?: StageUnlockMode;

  @ApiPropertyOptional({
    enum: StageProgressionTrigger,
    description: 'What event may progress the candidate beyond this stage.',
    default: StageProgressionTrigger.ON_COMPLETION,
  })
  @IsOptional()
  @IsEnum(StageProgressionTrigger)
  progressionTrigger?: StageProgressionTrigger;

  @ApiPropertyOptional({
    description: 'Clerk user id of the reviewer assigned to this stage.',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  reviewerUserId?: string | null;

  @ApiPropertyOptional({
    type: StageAssignmentTemplateDto,
    nullable: true,
    description:
      'Optional default assignment payload. Used when this stage is materialized.',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => StageAssignmentTemplateDto)
  assignmentTemplate?: StageAssignmentTemplateDto | null;

  @ApiPropertyOptional({
    description:
      'Optional structured scorecard template. Stored verbatim for reviewer forms.',
    nullable: true,
    type: Object,
  })
  @IsOptional()
  @IsObject()
  scorecardTemplate?: Record<string, unknown> | null;
}

export class CreateWorkflowVersionDto {
  @ApiProperty({
    description:
      'Ordered stage definitions. Active applications keep the previous version.',
    type: [ApplicationStageDefinitionInputDto],
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => ApplicationStageDefinitionInputDto)
  stages: ApplicationStageDefinitionInputDto[];

  @ApiPropertyOptional({
    description: 'Human-readable reason for the version change.',
    maxLength: 1000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  changeSummary?: string;
}

export class CandidateApplyToJobDto {
  @ApiPropertyOptional({
    description:
      'Idempotency key generated by the client for retry-safe application creation.',
    maxLength: 120,
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  idempotencyKey?: string;
}

export class RecruiterCreateApplicationDto {
  @ApiProperty({ description: 'Job posting UUID.' })
  @IsUUID()
  jobId: string;

  @ApiProperty({ description: 'Candidate email address.' })
  @IsEmail()
  @MaxLength(320)
  candidateEmail: string;

  @ApiPropertyOptional({
    description: 'Candidate name as known by the recruiter.',
    maxLength: 160,
  })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  candidateName?: string;

  @ApiPropertyOptional({
    enum: ApplicationSource,
    description: 'How this application entered the pipeline.',
    default: ApplicationSource.RECRUITER_CREATED,
  })
  @IsOptional()
  @IsEnum(ApplicationSource)
  source?: ApplicationSource;

  @ApiPropertyOptional({
    description: 'Free-form source label, e.g. employee referral name.',
    maxLength: 200,
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  sourceLabel?: string;

  @ApiPropertyOptional({
    description:
      'Idempotency key generated by the client for retry-safe application creation.',
    maxLength: 120,
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  idempotencyKey?: string;
}

export class ListApplicationsQueryDto {
  @ApiPropertyOptional({ description: 'Filter by job posting UUID.' })
  @IsOptional()
  @IsUUID()
  jobId?: string;

  @ApiPropertyOptional({ enum: ApplicationStatus })
  @IsOptional()
  @IsEnum(ApplicationStatus)
  status?: ApplicationStatus;

  @ApiPropertyOptional({ enum: ApplicationSource })
  @IsOptional()
  @IsEnum(ApplicationSource)
  source?: ApplicationSource;

  @ApiPropertyOptional({
    description:
      'Flexible search over candidate email/name, job title/company/location, and source label.',
    maxLength: 120,
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;

  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number;

  @ApiPropertyOptional({ enum: APPLICATION_SORT_FIELDS, default: 'updatedAt' })
  @IsOptional()
  @IsIn(APPLICATION_SORT_FIELDS)
  sortBy?: ApplicationSortField;

  @ApiPropertyOptional({ enum: SORT_DIRECTIONS, default: 'desc' })
  @IsOptional()
  @IsIn(SORT_DIRECTIONS)
  sortDirection?: SortDirection;
}

export class UpdateApplicationStatusDto {
  @ApiProperty({ enum: ApplicationStatus })
  @IsEnum(ApplicationStatus)
  status: ApplicationStatus;

  @ApiPropertyOptional({
    description:
      'Internal recruiter note or candidate-visible reason depending on workflow.',
    maxLength: 2000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  reason?: string;

  @ApiPropertyOptional({
    description: 'Idempotency key for retry-safe status changes.',
    maxLength: 120,
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  idempotencyKey?: string;
}

export class CreateAssignmentDto {
  @ApiProperty({ description: 'Assignment title.', maxLength: 160 })
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  title: string;

  @ApiProperty({ description: 'Assignment instructions.', maxLength: 8000 })
  @IsString()
  @MinLength(10)
  @MaxLength(8000)
  description: string;

  @ApiPropertyOptional({
    description: 'Submission requirements or evaluation criteria.',
    maxLength: 8000,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(8000)
  requirements?: string | null;

  @ApiProperty({ description: 'Deadline as an ISO timestamp in UTC.' })
  @IsISO8601()
  deadlineAt: string;

  @ApiProperty({ enum: AssignmentSubmissionMode })
  @IsEnum(AssignmentSubmissionMode)
  submissionMode: AssignmentSubmissionMode;

  @ApiPropertyOptional({
    description: 'Allowed filename extensions without dots.',
    default: ['pdf', 'zip'],
  })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(12)
  @IsString({ each: true })
  @MaxLength(12, { each: true })
  allowedExtensions?: string[];

  @ApiPropertyOptional({
    minimum: 1,
    maximum: 52428800,
    default: 10485760,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50 * 1024 * 1024)
  maxFileSizeBytes?: number;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  revisionsAllowed?: boolean;

  @ApiPropertyOptional({ minimum: 1, maximum: 10, nullable: true })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10)
  maxRevisions?: number | null;

  @ApiPropertyOptional({
    description: 'Reviewer Clerk user id.',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  reviewerUserId?: string | null;

  @ApiPropertyOptional({
    description: 'Idempotency key for retry-safe assignment creation.',
    maxLength: 120,
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  idempotencyKey?: string;
}

export class SubmitAssignmentDto {
  @ApiPropertyOptional({
    description: 'Candidate-provided URL when links are allowed.',
    maxLength: 2048,
  })
  @IsOptional()
  @IsUrl({ require_protocol: true })
  @MaxLength(2048)
  linkUrl?: string;

  @ApiPropertyOptional({
    description: 'Idempotency key for retry-safe submission.',
    maxLength: 120,
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  idempotencyKey?: string;
}

export class ReviewAssignmentSubmissionDto {
  @ApiProperty({ enum: AssignmentReviewDecision })
  @IsEnum(AssignmentReviewDecision)
  decision: AssignmentReviewDecision;

  @ApiPropertyOptional({ minimum: 0, maximum: 100, nullable: true })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100)
  score?: number | null;

  @ApiPropertyOptional({
    description:
      'Structured reviewer rubric result. Internal unless candidate feedback is explicitly visible.',
    type: Object,
    nullable: true,
  })
  @IsOptional()
  @IsObject()
  structuredScorecard?: Record<string, unknown> | null;

  @ApiPropertyOptional({ maxLength: 4000, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  internalNotes?: string | null;

  @ApiPropertyOptional({ maxLength: 4000, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  candidateFeedback?: string | null;

  @ApiPropertyOptional({
    description: 'Whether candidateFeedback is visible to the candidate.',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  candidateFeedbackVisible?: boolean;

  @ApiPropertyOptional({
    description: 'Idempotency key for retry-safe review decisions.',
    maxLength: 120,
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  idempotencyKey?: string;
}

export class ExtendAssignmentDeadlineDto {
  @ApiProperty({ description: 'New deadline as an ISO timestamp in UTC.' })
  @IsISO8601()
  newDeadlineAt: string;

  @ApiProperty({ description: 'Reason for the extension.', maxLength: 2000 })
  @IsString()
  @MinLength(3)
  @MaxLength(2000)
  reason: string;

  @ApiPropertyOptional({
    description: 'Idempotency key for retry-safe deadline extension.',
    maxLength: 120,
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  idempotencyKey?: string;
}

export class CreateStageNoteDto {
  @ApiProperty({ description: 'Internal note body.', maxLength: 8000 })
  @IsString()
  @MinLength(1)
  @MaxLength(8000)
  body: string;

  @ApiPropertyOptional({
    description: 'Optional structured scorecard/evaluation payload.',
    type: Object,
    nullable: true,
  })
  @IsOptional()
  @IsObject()
  structuredScorecard?: Record<string, unknown> | null;
}

export class ApplicationActivityResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() type: string;
  @ApiProperty() title: string;
  @ApiPropertyOptional({ nullable: true }) body: string | null;
  @ApiPropertyOptional({ nullable: true, type: Object })
  metadata: Record<string, unknown> | null;
  @ApiProperty() visibleToCandidate: boolean;
  @ApiProperty() createdAt: Date;
}

export class AssignmentSubmissionResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() assignmentId: string;
  @ApiProperty() attempt: number;
  @ApiPropertyOptional({ nullable: true }) linkUrl: string | null;
  @ApiPropertyOptional({ nullable: true }) fileName: string | null;
  @ApiPropertyOptional({ nullable: true }) fileMimeType: string | null;
  @ApiPropertyOptional({ nullable: true }) fileSizeBytes: number | null;
  @ApiProperty({ enum: MalwareScanStatus })
  malwareScanStatus: MalwareScanStatus;
  @ApiProperty({ enum: AssignmentSubmissionStatus })
  status: AssignmentSubmissionStatus;
  @ApiProperty() submittedAt: Date;
}

export class AssignmentReviewResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() submissionId: string;
  @ApiProperty() reviewerUserId: string;
  @ApiProperty({ enum: AssignmentReviewDecision })
  decision: AssignmentReviewDecision;
  @ApiPropertyOptional({ nullable: true }) score: number | null;
  @ApiPropertyOptional({ nullable: true, type: Object })
  structuredScorecard: Record<string, unknown> | null;
  @ApiPropertyOptional({ nullable: true }) candidateFeedback: string | null;
  @ApiProperty() candidateFeedbackVisible: boolean;
  @ApiProperty() createdAt: Date;
}

export class ApplicationAssignmentResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() stageInstanceId: string;
  @ApiProperty() title: string;
  @ApiProperty() description: string;
  @ApiPropertyOptional({ nullable: true }) requirements: string | null;
  @ApiProperty() deadlineAt: Date;
  @ApiProperty({ enum: APPLICATION_DEADLINE_STATES })
  deadlineState: ApplicationDeadlineState;
  @ApiProperty({ enum: AssignmentSubmissionMode })
  submissionMode: AssignmentSubmissionMode;
  @ApiProperty({ type: [String] }) allowedExtensions: string[];
  @ApiProperty() maxFileSizeBytes: number;
  @ApiProperty() revisionsAllowed: boolean;
  @ApiPropertyOptional({ nullable: true }) maxRevisions: number | null;
  @ApiPropertyOptional({ nullable: true }) reviewerUserId: string | null;
  @ApiProperty({ type: [AssignmentSubmissionResponseDto] })
  submissions: AssignmentSubmissionResponseDto[];
  @ApiProperty({ type: [AssignmentReviewResponseDto] })
  reviews: AssignmentReviewResponseDto[];
}

export class ApplicationStageResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() order: number;
  @ApiProperty({ enum: ApplicationStageKind })
  kind: ApplicationStageKind;
  @ApiProperty() name: string;
  @ApiPropertyOptional({ nullable: true }) description: string | null;
  @ApiProperty({ enum: ApplicationStageStatus })
  status: ApplicationStageStatus;
  @ApiProperty({ enum: StageUnlockMode })
  unlockMode: StageUnlockMode;
  @ApiProperty({ enum: StageProgressionTrigger })
  progressionTrigger: StageProgressionTrigger;
  @ApiPropertyOptional({ nullable: true }) reviewerUserId: string | null;
  @ApiPropertyOptional({ nullable: true }) availableAt: Date | null;
  @ApiPropertyOptional({ nullable: true }) startedAt: Date | null;
  @ApiPropertyOptional({ nullable: true }) submittedAt: Date | null;
  @ApiPropertyOptional({ nullable: true }) completedAt: Date | null;
  @ApiProperty({ type: [ApplicationAssignmentResponseDto] })
  assignments: ApplicationAssignmentResponseDto[];

  @ApiPropertyOptional({
    type: StageAssignmentTemplateDto,
    nullable: true,
    description:
      'Present only when returning job workflow definitions for recruiter editing.',
  })
  assignmentTemplate?: StageAssignmentTemplateDto | null;

  @ApiPropertyOptional({
    nullable: true,
    type: Object,
    description:
      'Present only when returning job workflow definitions for recruiter editing.',
  })
  scorecardTemplate?: Record<string, unknown> | null;
}

export class ApplicationResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() jobId: string;
  @ApiProperty() workflowVersionId: string;
  @ApiPropertyOptional({ nullable: true }) candidateId: string | null;
  @ApiProperty() candidateEmail: string;
  @ApiPropertyOptional({ nullable: true }) candidateName: string | null;
  @ApiProperty({ enum: ApplicationSource })
  source: ApplicationSource;
  @ApiPropertyOptional({ nullable: true }) sourceLabel: string | null;
  @ApiProperty({ enum: ApplicationStatus })
  status: ApplicationStatus;
  @ApiProperty() active: boolean;
  @ApiPropertyOptional({ nullable: true, type: Object })
  candidateProfileSnapshot: Record<string, unknown> | null;
  @ApiPropertyOptional({ nullable: true }) withdrawnAt: Date | null;
  @ApiProperty() createdAt: Date;
  @ApiProperty() updatedAt: Date;
  @ApiProperty({ type: [ApplicationStageResponseDto] })
  stages: ApplicationStageResponseDto[];
  @ApiProperty({ type: [ApplicationActivityResponseDto] })
  activities: ApplicationActivityResponseDto[];
}

export class ApplicationListItemDto {
  @ApiProperty() id: string;
  @ApiProperty() jobId: string;
  @ApiProperty() jobTitle: string;
  @ApiPropertyOptional({ nullable: true }) companyName: string | null;
  @ApiPropertyOptional({ nullable: true }) location: string | null;
  @ApiProperty() candidateEmail: string;
  @ApiPropertyOptional({ nullable: true }) candidateName: string | null;
  @ApiProperty({ enum: ApplicationStatus })
  status: ApplicationStatus;
  @ApiProperty({ enum: ApplicationSource })
  source: ApplicationSource;
  @ApiProperty() active: boolean;
  @ApiProperty() currentStageName: string;
  @ApiProperty({ enum: ApplicationStageStatus })
  currentStageStatus: ApplicationStageStatus;
  @ApiProperty() createdAt: Date;
  @ApiProperty() updatedAt: Date;
}

export class ApplicationListResponseDto {
  @ApiProperty({ type: [ApplicationListItemDto] })
  rows: ApplicationListItemDto[];
  @ApiProperty() total: number;
  @ApiProperty() page: number;
  @ApiProperty() pageSize: number;
}

export class DownloadAssignmentFileResponseDto {
  @ApiProperty({
    description:
      'Signed or otherwise auth-gated URL returned by the storage provider.',
  })
  url: string;
}

export function normalizeOptionalString(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function queryBoolean(value: unknown): boolean | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  return value === true || value === 'true' || value === '1';
}

export class CandidateApplicationListQueryDto {
  @ApiPropertyOptional({
    description: 'When true, include withdrawn/archived applications.',
    default: false,
  })
  @IsOptional()
  @Transform(({ value }) => queryBoolean(value))
  @IsBoolean()
  includeInactive?: boolean;
}
