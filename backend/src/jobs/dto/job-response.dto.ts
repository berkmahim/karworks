import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  Discipline,
  InterviewCategory,
  InterviewDifficulty,
  Prisma,
  Specialization,
} from '@prisma/client';

/**
 * Full job posting shape returned to the recruiter who owns it. Includes
 * tenant + authorship fields the candidate-facing public DTO omits.
 */
export class JobResponseDto {
  @ApiProperty() id: string;
  @ApiProperty({ description: 'Owning Clerk Organization id (tenant key).' })
  clerkOrgId: string;
  @ApiProperty({ description: 'Clerk userId of the authoring recruiter.' })
  createdByUserId: string;
  @ApiProperty() title: string;
  @ApiProperty() description: string;
  @ApiProperty({ enum: InterviewDifficulty }) seniority: InterviewDifficulty;
  @ApiProperty({ enum: InterviewCategory, isArray: true })
  stages: InterviewCategory[];
  @ApiPropertyOptional({ enum: Discipline, nullable: true })
  discipline: Discipline | null;
  @ApiPropertyOptional({ enum: Specialization, nullable: true })
  specialization: Specialization | null;
  @ApiPropertyOptional({ nullable: true }) codingLanguage: string | null;
  @ApiPropertyOptional({ nullable: true }) language: string | null;
  @ApiProperty({ example: 'ACTIVE' }) status: string;
  @ApiPropertyOptional({ nullable: true }) expiresAt: Date | null;
  @ApiPropertyOptional({
    nullable: true,
    description:
      'Structured enterprise rubric JSON configured by the recruiter.',
  })
  scorecardTemplate: Prisma.JsonValue | null;
  @ApiProperty({
    description:
      'True when status is ACTIVE and the expiration time is future.',
  })
  open: boolean;
  @ApiProperty({
    description: 'True when expiresAt is set and is in the past.',
  })
  isExpired: boolean;
  @ApiProperty() createdAt: Date;
  @ApiProperty() updatedAt: Date;
}

/**
 * Candidate-facing projection returned by the public magic-link endpoint.
 * Deliberately omits org id, authoring recruiter, and any internal fields —
 * just enough to render the "you're applying for X" landing before sign-in.
 */
export class PublicJobResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() title: string;
  @ApiProperty() description: string;
  @ApiProperty({ enum: InterviewDifficulty }) seniority: InterviewDifficulty;
  @ApiProperty({ enum: InterviewCategory, isArray: true })
  stages: InterviewCategory[];
  @ApiPropertyOptional({ nullable: true }) language: string | null;
  @ApiPropertyOptional({ nullable: true }) codingLanguage: string | null;
  @ApiPropertyOptional({ nullable: true }) expiresAt: Date | null;
  @ApiProperty({
    description: 'Whether the posting is still accepting candidates.',
  })
  open: boolean;
  @ApiProperty({
    description: 'Whether the posting expiration time has passed.',
  })
  isExpired: boolean;
}
