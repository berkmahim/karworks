import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';

/**
 * DTO for all outbound user responses. Never exposes internal implementation
 * details — acts as the stable API contract for user data.
 */
export class UserResponseDto {
  @ApiProperty({
    description: "Clerk userId (platform primary key)",
    example: 'user_2abc123xyz',
  })
  id: string;

  @ApiProperty({
    description: 'Verified email address',
    example: 'candidate@example.com',
  })
  email: string;

  @ApiProperty({
    description: 'Platform role',
    enum: UserRole,
    example: UserRole.CANDIDATE,
  })
  role: UserRole;

  // ── Candidate profile fields ──────────────────────────────────────────────

  @ApiPropertyOptional({ description: 'Short professional bio' })
  bio?: string | null;

  @ApiPropertyOptional({ description: 'Target job role', example: 'Senior Backend Engineer' })
  targetRole?: string | null;

  @ApiPropertyOptional({ description: 'Tech stack tags', example: ['TypeScript', 'Node.js'] })
  techStack?: string[];

  @ApiPropertyOptional({
    description: 'Self-assessed seniority',
    enum: ['Junior', 'Mid', 'Senior', 'Staff', 'Principal'],
  })
  experienceLevel?: string | null;

  @ApiPropertyOptional({ description: 'GitHub profile URL' })
  githubUrl?: string | null;

  @ApiPropertyOptional({ description: 'Resume URL' })
  resumeUrl?: string | null;

  // ── Timestamps ────────────────────────────────────────────────────────────

  @ApiProperty({
    description: 'ISO timestamp of account creation',
    example: '2026-04-13T10:00:00.000Z',
  })
  createdAt: Date;

  @ApiProperty({
    description: 'ISO timestamp of last update',
    example: '2026-04-13T10:00:00.000Z',
  })
  updatedAt: Date;
}
