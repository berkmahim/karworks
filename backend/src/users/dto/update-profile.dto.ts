import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
} from 'class-validator';

/**
 * DTO for updating a candidate's progressive profile.
 * All fields are optional so the client can perform partial updates.
 * The `id` is sourced from the authenticated JWT — never the request body.
 */
export class UpdateProfileDto {
  @ApiPropertyOptional({
    description: 'Short professional bio',
    example: 'Full-stack engineer with 4 years of experience in fintech.',
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  bio?: string;

  @ApiPropertyOptional({
    description: 'The role the candidate is actively targeting',
    example: 'Senior Backend Engineer',
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  targetRole?: string;

  @ApiPropertyOptional({
    description: 'List of technologies / languages in the candidate\'s stack',
    example: ['TypeScript', 'Node.js', 'PostgreSQL', 'React'],
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  techStack?: string[];

  @ApiPropertyOptional({
    description: 'Self-assessed seniority level',
    example: 'Senior',
    enum: ['Junior', 'Mid', 'Senior', 'Staff', 'Principal'],
  })
  @IsOptional()
  @IsString()
  experienceLevel?: string;

  @ApiPropertyOptional({
    description: 'Public GitHub profile URL',
    example: 'https://github.com/johndoe',
  })
  @IsOptional()
  @IsUrl()
  githubUrl?: string;

  @ApiPropertyOptional({
    description: 'URL of the candidate\'s uploaded resume (Cloudflare R2 in production)',
    example: 'https://cdn.example.com/resumes/johndoe.pdf',
  })
  @IsOptional()
  @IsUrl()
  resumeUrl?: string;
}
