import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

// ---------------------------------------------------------------------------
// Nested item DTOs
// ---------------------------------------------------------------------------

/**
 * Optional row id shared by every relational profile item. Present when
 * the client is editing a row that already exists in the database;
 * omitted for a brand-new row. The server reconciles by id — it keeps
 * and updates rows whose id it recognises, creates rows with no id, and
 * deletes rows the client no longer sends. This preserves row ids across
 * saves instead of churning them with a delete-all + recreate.
 */
export class EducationItemDto {
  @ApiPropertyOptional({
    description: 'Existing row id; omit for a new entry.',
  })
  @IsOptional()
  @IsUUID()
  id?: string;

  @ApiProperty({ example: 'Kocaeli University' })
  @IsString()
  @MaxLength(200)
  school: string;

  @ApiPropertyOptional({ example: "Bachelor's" })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  degree?: string;

  @ApiPropertyOptional({ example: 'Computer Engineering' })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  fieldOfStudy?: string;

  @ApiPropertyOptional({
    description: 'Start month — YYYY-MM',
    example: '2019-09',
  })
  @IsOptional()
  @IsString()
  startDate?: string;

  @ApiPropertyOptional({
    description: 'End month — YYYY-MM, omit if still enrolled',
    example: '2023-06',
  })
  @IsOptional()
  @IsString()
  endDate?: string;

  @ApiPropertyOptional({
    description: 'Clubs, projects, honours',
    example: 'ACM Student Chapter, graduation project award',
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  activities?: string;
}

export class ExperienceItemDto {
  @ApiPropertyOptional({
    description: 'Existing row id; omit for a new entry.',
  })
  @IsOptional()
  @IsUUID()
  id?: string;

  @ApiProperty({ example: 'Acme Corp' })
  @IsString()
  @MaxLength(200)
  company: string;

  @ApiProperty({ example: 'Software Engineer' })
  @IsString()
  @MaxLength(150)
  role: string;

  @ApiPropertyOptional({
    description: 'Start month — YYYY-MM',
    example: '2022-03',
  })
  @IsOptional()
  @IsString()
  startDate?: string;

  @ApiPropertyOptional({
    description: 'End month — YYYY-MM, omit if current',
    example: '2024-01',
  })
  @IsOptional()
  @IsString()
  endDate?: string;

  @ApiPropertyOptional({
    example: 'Built microservices with .NET 8 and deployed on Azure.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;
}

export class ProjectItemDto {
  @ApiPropertyOptional({
    description: 'Existing row id; omit for a new entry.',
  })
  @IsOptional()
  @IsUUID()
  id?: string;

  @ApiProperty({ example: 'Karworks' })
  @IsString()
  @MaxLength(200)
  name: string;

  @ApiPropertyOptional({ example: 'Full-stack Developer' })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  role?: string;

  @ApiPropertyOptional({
    example: 'AI-powered interview platform built with Next.js and NestJS.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @ApiPropertyOptional({ example: 'https://github.com/user/karworks' })
  @IsOptional()
  @IsUrl()
  url?: string;
}

// ---------------------------------------------------------------------------
// Top-level DTO
// ---------------------------------------------------------------------------

/**
 * DTO for updating a candidate's progressive profile.
 * All fields are optional — the client can submit any subset.
 * Providing `education`, `experiences`, or `projects` reconciles that
 * section by row id: items with a known id are updated in place, items
 * with no id are created, and previously-stored rows the client no
 * longer sends are deleted. The user id is sourced from the
 * authenticated JWT — never the request body.
 */
export class UpdateProfileDto {
  // ── Scalar fields ─────────────────────────────────────────────────────────

  @ApiPropertyOptional({
    description: 'Short professional bio',
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  bio?: string;

  @ApiPropertyOptional({
    description: 'Target job role',
    example: 'Senior Backend Engineer',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  targetRole?: string;

  @ApiPropertyOptional({ type: [String], example: ['C#', '.NET 8', 'Next.js'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  techStack?: string[];

  @ApiPropertyOptional({
    enum: ['Junior', 'Mid', 'Senior', 'Staff', 'Principal'],
  })
  @IsOptional()
  @IsString()
  experienceLevel?: string;

  @ApiPropertyOptional({ example: 'https://github.com/johndoe' })
  @IsOptional()
  @IsUrl()
  githubUrl?: string;

  @ApiPropertyOptional({ example: 'https://cdn.example.com/resume.pdf' })
  @IsOptional()
  @IsUrl()
  resumeUrl?: string;

  // ── Interview preferences ─────────────────────────────────────────────────

  @ApiPropertyOptional({
    description: 'Preferred interview language',
    example: 'English',
  })
  @IsOptional()
  @IsString()
  interviewLanguage?: string;

  @ApiPropertyOptional({
    description: 'Preferred interview type',
    example: 'Technical',
    enum: ['Technical', 'Behavioral', 'System Design', 'Mixed'],
  })
  @IsOptional()
  @IsString()
  interviewType?: string;

  // ── Relational sections (replace-all when provided) ───────────────────────

  @ApiPropertyOptional({ type: [EducationItemDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => EducationItemDto)
  education?: EducationItemDto[];

  @ApiPropertyOptional({ type: [ExperienceItemDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ExperienceItemDto)
  experiences?: ExperienceItemDto[];

  @ApiPropertyOptional({ type: [ProjectItemDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProjectItemDto)
  projects?: ProjectItemDto[];
}
