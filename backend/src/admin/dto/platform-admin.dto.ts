import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  PlatformAdminRole,
  PlatformAdminStatus,
} from '@prisma/client';
import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class AdminMeResponseDto {
  @ApiProperty({
    nullable: true,
    description: 'PlatformAdmin row id. Null for env break-glass admins.',
  })
  adminId: string | null;

  @ApiPropertyOptional({
    nullable: true,
    description: 'Operator email from the admin roster when known.',
  })
  email: string | null;

  @ApiProperty({ enum: PlatformAdminRole, example: PlatformAdminRole.SUPPORT })
  role: PlatformAdminRole;

  @ApiProperty({
    enum: ['db', 'env'],
    description:
      'Source used to grant platform-admin access. env means ADMIN_USER_IDS.',
  })
  source: 'db' | 'env';
}

export class PlatformAdminResponseDto {
  @ApiProperty({
    example: '5f7f4d61-533f-42bc-9417-447981efc21b',
    nullable: true,
    description:
      'Roster row id. Null for env-bootstrap (ADMIN_USER_IDS) admins.',
  })
  id: string | null;

  @ApiPropertyOptional({
    example: 'user_2abc123',
    nullable: true,
    description:
      'Linked Clerk user id. Null until an invited admin signs in with the invited email.',
  })
  clerkUserId: string | null;

  @ApiProperty({
    enum: ['db', 'env'],
    description:
      'db = managed in this roster; env = ADMIN_USER_IDS bootstrap (read-only here).',
  })
  source: 'db' | 'env';

  @ApiProperty({ enum: PlatformAdminRole })
  role: PlatformAdminRole;

  @ApiProperty({ enum: PlatformAdminStatus })
  status: PlatformAdminStatus;

  @ApiPropertyOptional({ example: 'operator@karworks.ai', nullable: true })
  email: string | null;

  @ApiProperty({ example: true })
  authLinked: boolean;

  @ApiPropertyOptional({ nullable: true })
  invitationId: string | null;

  @ApiPropertyOptional({ nullable: true })
  invitationSentAt: Date | null;

  @ApiPropertyOptional({ nullable: true })
  invitationAcceptedAt: Date | null;

  @ApiPropertyOptional({ nullable: true })
  suspensionReason: string | null;

  @ApiPropertyOptional({ example: '5f7f4d61-533f-42bc-9417-447981efc21b', nullable: true })
  createdByAdminId: string | null;

  @ApiPropertyOptional({ example: '5f7f4d61-533f-42bc-9417-447981efc21b', nullable: true })
  updatedByAdminId: string | null;

  @ApiProperty({ nullable: true })
  createdAt: Date | null;

  @ApiProperty({ nullable: true })
  updatedAt: Date | null;
}

export class CreatePlatformAdminDto {
  @ApiProperty({
    description:
      'Operator email to invite. The admin row is linked to Clerk on first login with this verified email.',
    example: 'support@karworks.ai',
    maxLength: 255,
  })
  @IsEmail()
  @MaxLength(255)
  email: string;

  @ApiProperty({
    enum: PlatformAdminRole,
    description: 'Admin role to grant.',
    example: PlatformAdminRole.SUPPORT,
  })
  @IsEnum(PlatformAdminRole)
  role: PlatformAdminRole;

  @ApiPropertyOptional({
    description: 'Send a Clerk invitation email immediately. Defaults to true.',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  notify?: boolean;
}

export class UpdatePlatformAdminDto {
  @ApiPropertyOptional({
    enum: PlatformAdminRole,
    description: 'New admin role.',
  })
  @IsOptional()
  @IsEnum(PlatformAdminRole)
  role?: PlatformAdminRole;

  @ApiPropertyOptional({
    description: 'Operator email for the admin roster.',
    nullable: true,
    maxLength: 255,
  })
  @IsOptional()
  @IsEmail()
  @MaxLength(255)
  email?: string | null;

  @ApiPropertyOptional({
    enum: PlatformAdminStatus,
    description: 'Set to SUSPENDED to revoke access without deleting history.',
  })
  @IsOptional()
  @IsEnum(PlatformAdminStatus)
  status?: PlatformAdminStatus;

  @ApiPropertyOptional({
    description: 'Internal reason required when suspending an admin.',
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  suspensionReason?: string;
}

export class AdminOverviewResponseDto {
  @ApiProperty({ example: 1482 })
  totalUsers: number;

  @ApiProperty({ example: 1220 })
  candidateUsers: number;

  @ApiProperty({ example: 262 })
  recruiterUsers: number;

  @ApiProperty({ example: 84 })
  organizations: number;

  @ApiProperty({ example: 431 })
  jobPostings: number;

  @ApiProperty({ example: 6134 })
  interviews: number;

  @ApiProperty({ example: 4288 })
  completedInterviews: number;

  @ApiProperty({ example: 7 })
  flaggedInterviews: number;

  @ApiProperty({ example: 24 })
  activeCoupons: number;

  @ApiProperty({ example: 3 })
  platformAdmins: number;
}
