import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';

// ---------------------------------------------------------------------------
// Nested response DTOs
// ---------------------------------------------------------------------------

export class EducationResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() school: string;
  @ApiPropertyOptional() degree?: string | null;
  @ApiPropertyOptional() fieldOfStudy?: string | null;
  @ApiPropertyOptional() startDate?: string | null;
  @ApiPropertyOptional() endDate?: string | null;
  @ApiPropertyOptional() activities?: string | null;
}

export class ExperienceResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() company: string;
  @ApiProperty() role: string;
  @ApiPropertyOptional() startDate?: string | null;
  @ApiPropertyOptional() endDate?: string | null;
  @ApiPropertyOptional() description?: string | null;
}

export class ProjectResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
  @ApiPropertyOptional() role?: string | null;
  @ApiPropertyOptional() description?: string | null;
  @ApiPropertyOptional() url?: string | null;
}

// ---------------------------------------------------------------------------
// Top-level response DTO
// ---------------------------------------------------------------------------

/**
 * DTO for all outbound user responses. Never exposes internal implementation
 * details — acts as the stable API contract for user data.
 */
export class UserResponseDto {
  @ApiProperty({
    description: 'Clerk userId (platform primary key)',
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

  // ── Scalar profile fields ─────────────────────────────────────────────────

  @ApiPropertyOptional({ description: 'Short professional bio' })
  bio?: string | null;

  @ApiPropertyOptional({
    description: 'Target job role',
    example: 'Senior Backend Engineer',
  })
  targetRole?: string | null;

  @ApiPropertyOptional({ type: [String], example: ['C#', '.NET 8', 'Next.js'] })
  techStack?: string[];

  @ApiPropertyOptional({
    enum: ['Junior', 'Mid', 'Senior', 'Staff', 'Principal'],
  })
  experienceLevel?: string | null;

  @ApiPropertyOptional() githubUrl?: string | null;
  @ApiPropertyOptional() resumeUrl?: string | null;

  @ApiProperty({
    description: 'Whether a parsed resume is on file (drives UI status)',
    example: true,
  })
  hasResume: boolean;

  // ── Interview preferences ─────────────────────────────────────────────────

  @ApiProperty({ example: 'English' })
  interviewLanguage: string;

  @ApiProperty({ example: 'Technical' })
  interviewType: string;

  // ── Relational sections ───────────────────────────────────────────────────

  @ApiProperty({ type: [EducationResponseDto] })
  education: EducationResponseDto[];

  @ApiProperty({ type: [ExperienceResponseDto] })
  experiences: ExperienceResponseDto[];

  @ApiProperty({ type: [ProjectResponseDto] })
  projects: ProjectResponseDto[];

  // ── Timestamps ────────────────────────────────────────────────────────────

  @ApiProperty({ example: '2026-04-13T10:00:00.000Z' })
  createdAt: Date;

  @ApiProperty({ example: '2026-04-13T10:00:00.000Z' })
  updatedAt: Date;
}
