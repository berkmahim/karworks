import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  CreditTxnReason,
  OrganizationAccountStatus,
  TranscriptVisibility,
  UserAccountStatus,
  UserRole,
} from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  NotEquals,
} from 'class-validator';

export class AdminListUsersQueryDto {
  @ApiPropertyOptional({
    description: 'Case-insensitive search across Clerk user id and email.',
    example: 'berk',
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;

  @ApiPropertyOptional({ enum: UserRole })
  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole;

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

export class AdminUserRowDto {
  @ApiProperty({ example: 'user_2abc123' })
  id: string;

  @ApiProperty({ example: 'candidate@example.com' })
  email: string;

  @ApiProperty({ enum: UserRole })
  role: UserRole;

  @ApiProperty({ enum: UserAccountStatus })
  status: UserAccountStatus;

  @ApiPropertyOptional({ nullable: true })
  suspensionReason: string | null;

  @ApiPropertyOptional({ nullable: true })
  anonymizedAt: Date | null;

  @ApiProperty({ example: 50 })
  creditBalance: number;

  @ApiProperty({ example: 8 })
  interviewCount: number;

  @ApiProperty({ example: 2 })
  jobPostingCount: number;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}

export class AdminUserListResponseDto {
  @ApiProperty({ type: [AdminUserRowDto] })
  rows: AdminUserRowDto[];

  @ApiProperty({ example: 120 })
  total: number;

  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 25 })
  pageSize: number;
}

export class AdminCreditTransactionDto {
  @ApiProperty()
  id: string;

  @ApiProperty({ example: 25 })
  amount: number;

  @ApiProperty({ enum: CreditTxnReason })
  reason: CreditTxnReason;

  @ApiProperty({ example: 75 })
  balanceAfter: number;

  @ApiPropertyOptional({ nullable: true })
  referenceType: string | null;

  @ApiPropertyOptional({ nullable: true })
  referenceId: string | null;

  @ApiProperty()
  createdAt: Date;
}

export class AdminUserDetailDto extends AdminUserRowDto {
  @ApiPropertyOptional({ nullable: true })
  targetRole: string | null;

  @ApiProperty({ type: [String] })
  techStack: string[];

  @ApiPropertyOptional({ nullable: true })
  experienceLevel: string | null;

  @ApiPropertyOptional({ nullable: true })
  githubUrl: string | null;

  @ApiPropertyOptional({ nullable: true })
  resumeUrl: string | null;

  @ApiProperty({ example: 4 })
  completedInterviewCount: number;

  @ApiProperty({ example: 1 })
  sequentialInterviewCount: number;

  @ApiProperty({ type: [AdminCreditTransactionDto] })
  recentCreditTransactions: AdminCreditTransactionDto[];
}

export class AdminAdjustCreditsDto {
  @ApiProperty({
    description:
      'Signed credit delta. Positive grants credits; negative spends credits. Zero is rejected.',
    example: 25,
    minimum: -100000,
    maximum: 100000,
  })
  @IsInt()
  @Min(-100000)
  @Max(100000)
  @NotEquals(0)
  amount: number;

  @ApiPropertyOptional({
    description: 'Internal operator note recorded in the credit ledger/audit.',
    example: 'Beta compensation after failed evaluation job.',
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

export class AdminAdjustCreditsResponseDto {
  @ApiProperty({ example: 'user_2abc123' })
  userId: string;

  @ApiProperty({ example: 75 })
  balance: number;
}

export class AdminUpdateUserStatusDto {
  @ApiProperty({
    enum: UserAccountStatus,
    description:
      'ACTIVE restores access. SUSPENDED blocks user-facing authenticated APIs.',
  })
  @IsEnum(UserAccountStatus)
  status: UserAccountStatus;

  @ApiPropertyOptional({
    description: 'Internal reason stored when suspending the product user.',
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

export class AdminOrgRowDto {
  @ApiProperty({ example: 'org_2abc123' })
  clerkOrgId: string;

  @ApiProperty({ example: 14 })
  memberCount: number;

  @ApiProperty({ example: 2 })
  orgAdminCount: number;

  @ApiProperty({ example: 6 })
  jobPostingCount: number;

  @ApiPropertyOptional({ nullable: true, example: 25 })
  seatLimit: number | null;

  @ApiPropertyOptional({ nullable: true, example: 365 })
  retentionDays: number | null;

  @ApiProperty({ enum: TranscriptVisibility })
  transcriptVisibility: TranscriptVisibility;

  @ApiProperty()
  exportEnabled: boolean;

  @ApiProperty()
  requireScorecard: boolean;

  @ApiProperty({ enum: OrganizationAccountStatus })
  status: OrganizationAccountStatus;

  @ApiPropertyOptional({ nullable: true })
  suspensionReason: string | null;
}

export class AdminOrgMemberDto {
  @ApiProperty({ example: 'user_2abc123' })
  clerkUserId: string;

  @ApiProperty({ example: 'org:admin' })
  role: string;

  @ApiPropertyOptional({ nullable: true, example: 'recruiter@example.com' })
  email: string | null;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}

export class AdminOrgDetailDto extends AdminOrgRowDto {
  @ApiProperty({ type: [AdminOrgMemberDto] })
  members: AdminOrgMemberDto[];
}
