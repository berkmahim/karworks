import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PlatformAdminRole } from '@prisma/client';
import {
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class AdminMeResponseDto {
  @ApiProperty({ example: 'user_2abc123' })
  clerkUserId: string;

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

  @ApiProperty({ example: 'user_2abc123' })
  clerkUserId: string;

  @ApiProperty({
    enum: ['db', 'env'],
    description:
      'db = managed in this roster; env = ADMIN_USER_IDS bootstrap (read-only here).',
  })
  source: 'db' | 'env';

  @ApiProperty({ enum: PlatformAdminRole })
  role: PlatformAdminRole;

  @ApiPropertyOptional({ example: 'operator@karworks.ai', nullable: true })
  email: string | null;

  @ApiPropertyOptional({ example: 'user_super_admin', nullable: true })
  createdBy: string | null;

  @ApiProperty({ nullable: true })
  createdAt: Date | null;

  @ApiProperty({ nullable: true })
  updatedAt: Date | null;
}

export class CreatePlatformAdminDto {
  @ApiProperty({
    description: 'Clerk user id to grant platform-admin access to.',
    example: 'user_2abc123',
    minLength: 6,
    maxLength: 120,
  })
  @IsString()
  @MinLength(6)
  @MaxLength(120)
  clerkUserId: string;

  @ApiProperty({
    enum: PlatformAdminRole,
    description: 'Admin role to grant.',
    example: PlatformAdminRole.SUPPORT,
  })
  @IsEnum(PlatformAdminRole)
  role: PlatformAdminRole;

  @ApiPropertyOptional({
    description: 'Optional operator email for the admin roster.',
    example: 'support@karworks.ai',
    maxLength: 255,
  })
  @IsOptional()
  @IsEmail()
  @MaxLength(255)
  email?: string;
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
    description: 'Optional operator email for the admin roster.',
    nullable: true,
    maxLength: 255,
  })
  @IsOptional()
  @IsEmail()
  @MaxLength(255)
  email?: string | null;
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
