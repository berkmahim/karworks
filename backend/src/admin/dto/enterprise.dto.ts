import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  EnterpriseAccountStatus,
  EnterpriseActivityType,
  EnterpriseApprovalStatus,
  EnterpriseTaskStatus,
  TranscriptVisibility,
} from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class EnterpriseAccountQueryDto {
  @ApiPropertyOptional({ enum: EnterpriseAccountStatus })
  @IsOptional()
  @IsEnum(EnterpriseAccountStatus)
  status?: EnterpriseAccountStatus;

  @ApiPropertyOptional({ maxLength: 120 })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;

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

export class EnterpriseAccountResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  companyName: string;

  @ApiProperty({ enum: EnterpriseAccountStatus })
  status: EnterpriseAccountStatus;

  @ApiPropertyOptional({ nullable: true })
  ownerAdminId: string | null;

  @ApiPropertyOptional({ nullable: true })
  clerkOrgId: string | null;

  @ApiPropertyOptional({ nullable: true })
  primaryContactEmail: string | null;

  @ApiPropertyOptional({ nullable: true })
  primaryContactName: string | null;

  @ApiPropertyOptional({ nullable: true })
  notes: string | null;

  @ApiPropertyOptional({ nullable: true })
  desiredSeatLimit: number | null;

  @ApiPropertyOptional({ nullable: true })
  desiredRetentionDays: number | null;

  @ApiPropertyOptional({ enum: TranscriptVisibility, nullable: true })
  desiredTranscriptVisibility: TranscriptVisibility | null;

  @ApiPropertyOptional({ nullable: true })
  desiredExportEnabled: boolean | null;

  @ApiPropertyOptional({ nullable: true })
  desiredRequireScorecard: boolean | null;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}

export class EnterpriseAccountListResponseDto {
  @ApiProperty({ type: [EnterpriseAccountResponseDto] })
  rows: EnterpriseAccountResponseDto[];

  @ApiProperty()
  total: number;

  @ApiProperty()
  page: number;

  @ApiProperty()
  pageSize: number;
}

export class EnterpriseTaskResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  title: string;

  @ApiPropertyOptional({ nullable: true })
  description: string | null;

  @ApiProperty({ enum: EnterpriseTaskStatus })
  status: EnterpriseTaskStatus;

  @ApiPropertyOptional({ nullable: true })
  assignedToAdminId: string | null;

  @ApiPropertyOptional({ nullable: true })
  dueAt: Date | null;

  @ApiPropertyOptional({ nullable: true })
  completedAt: Date | null;
}

export class EnterpriseApprovalResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  title: string;

  @ApiPropertyOptional({ nullable: true })
  description: string | null;

  @ApiProperty({ enum: EnterpriseApprovalStatus })
  status: EnterpriseApprovalStatus;

  @ApiPropertyOptional({ nullable: true })
  requestedByAdminId: string | null;

  @ApiPropertyOptional({ nullable: true })
  decidedByAdminId: string | null;

  @ApiPropertyOptional({ nullable: true })
  decisionNote: string | null;

  @ApiPropertyOptional({ nullable: true })
  decidedAt: Date | null;
}

export class EnterpriseActivityResponseDto {
  @ApiProperty()
  id: string;

  @ApiPropertyOptional({ nullable: true })
  actorAdminId: string | null;

  @ApiPropertyOptional({ nullable: true })
  actorEmail: string | null;

  @ApiProperty({ enum: EnterpriseActivityType })
  type: EnterpriseActivityType;

  @ApiProperty()
  message: string;

  @ApiPropertyOptional({ nullable: true })
  metadata: unknown;

  @ApiProperty()
  createdAt: Date;
}

export class EnterpriseAccountDetailDto extends EnterpriseAccountResponseDto {
  @ApiProperty({ type: [EnterpriseTaskResponseDto] })
  tasks: EnterpriseTaskResponseDto[];

  @ApiProperty({ type: [EnterpriseApprovalResponseDto] })
  approvals: EnterpriseApprovalResponseDto[];

  @ApiProperty({ type: [EnterpriseActivityResponseDto] })
  activities: EnterpriseActivityResponseDto[];
}

export class CreateEnterpriseAccountDto {
  @ApiProperty({ maxLength: 160 })
  @IsString()
  @MaxLength(160)
  companyName: string;

  @ApiPropertyOptional({ enum: EnterpriseAccountStatus })
  @IsOptional()
  @IsEnum(EnterpriseAccountStatus)
  status?: EnterpriseAccountStatus;

  @ApiPropertyOptional({ nullable: true, maxLength: 120 })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  ownerAdminId?: string | null;

  @ApiPropertyOptional({ nullable: true, maxLength: 120 })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  clerkOrgId?: string | null;

  @ApiPropertyOptional({ nullable: true, maxLength: 255 })
  @IsOptional()
  @IsEmail()
  @MaxLength(255)
  primaryContactEmail?: string | null;

  @ApiPropertyOptional({ nullable: true, maxLength: 160 })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  primaryContactName?: string | null;

  @ApiPropertyOptional({ nullable: true, maxLength: 4000 })
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  notes?: string | null;

  @ApiPropertyOptional({ nullable: true, minimum: 1, maximum: 10000 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10000)
  desiredSeatLimit?: number | null;

  @ApiPropertyOptional({ nullable: true, minimum: 30, maximum: 2555 })
  @IsOptional()
  @IsInt()
  @Min(30)
  @Max(2555)
  desiredRetentionDays?: number | null;

  @ApiPropertyOptional({ enum: TranscriptVisibility, nullable: true })
  @IsOptional()
  @IsEnum(TranscriptVisibility)
  desiredTranscriptVisibility?: TranscriptVisibility | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsBoolean()
  desiredExportEnabled?: boolean | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsBoolean()
  desiredRequireScorecard?: boolean | null;
}

export class UpdateEnterpriseAccountDto {
  @ApiPropertyOptional({ maxLength: 160 })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  companyName?: string;

  @ApiPropertyOptional({ enum: EnterpriseAccountStatus })
  @IsOptional()
  @IsEnum(EnterpriseAccountStatus)
  status?: EnterpriseAccountStatus;

  @ApiPropertyOptional({ nullable: true, maxLength: 120 })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  ownerAdminId?: string | null;

  @ApiPropertyOptional({ nullable: true, maxLength: 120 })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  clerkOrgId?: string | null;

  @ApiPropertyOptional({ nullable: true, maxLength: 255 })
  @IsOptional()
  @IsEmail()
  @MaxLength(255)
  primaryContactEmail?: string | null;

  @ApiPropertyOptional({ nullable: true, maxLength: 160 })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  primaryContactName?: string | null;

  @ApiPropertyOptional({ nullable: true, maxLength: 4000 })
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  notes?: string | null;

  @ApiPropertyOptional({ nullable: true, minimum: 1, maximum: 10000 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10000)
  desiredSeatLimit?: number | null;

  @ApiPropertyOptional({ nullable: true, minimum: 30, maximum: 2555 })
  @IsOptional()
  @IsInt()
  @Min(30)
  @Max(2555)
  desiredRetentionDays?: number | null;

  @ApiPropertyOptional({ enum: TranscriptVisibility, nullable: true })
  @IsOptional()
  @IsEnum(TranscriptVisibility)
  desiredTranscriptVisibility?: TranscriptVisibility | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsBoolean()
  desiredExportEnabled?: boolean | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsBoolean()
  desiredRequireScorecard?: boolean | null;
}

export class CreateEnterpriseTaskDto {
  @ApiProperty({ maxLength: 160 })
  @IsString()
  @MaxLength(160)
  title: string;

  @ApiPropertyOptional({ nullable: true, maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsISO8601()
  dueAt?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  assignedToAdminId?: string | null;
}

export class UpdateEnterpriseTaskDto {
  @ApiPropertyOptional({ maxLength: 160 })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  title?: string;

  @ApiPropertyOptional({ nullable: true, maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string | null;

  @ApiPropertyOptional({ enum: EnterpriseTaskStatus })
  @IsOptional()
  @IsEnum(EnterpriseTaskStatus)
  status?: EnterpriseTaskStatus;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsISO8601()
  dueAt?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  assignedToAdminId?: string | null;
}

export class CreateEnterpriseApprovalDto {
  @ApiProperty({ maxLength: 160 })
  @IsString()
  @MaxLength(160)
  title: string;

  @ApiPropertyOptional({ nullable: true, maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string | null;
}

export class DecideEnterpriseApprovalDto {
  @ApiProperty({ enum: EnterpriseApprovalStatus })
  @IsEnum(EnterpriseApprovalStatus)
  status: EnterpriseApprovalStatus;

  @ApiPropertyOptional({ nullable: true, maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  decisionNote?: string | null;
}

export class LinkEnterpriseOrgDto {
  @ApiProperty({ example: 'org_2abc123', maxLength: 120 })
  @IsString()
  @MaxLength(120)
  clerkOrgId: string;
}

export class CreateEnterpriseActivityDto {
  @ApiProperty({ maxLength: 2000 })
  @IsString()
  @MaxLength(2000)
  message: string;
}
