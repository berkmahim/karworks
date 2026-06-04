import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { InterviewDifficulty } from '@prisma/client';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { SequentialInterviewResponseDto } from '../../sequential-interview/dto/sequential-interview-response.dto';

export class CreateCandidateJobPostDto {
  @ApiProperty({
    description: 'Full external job posting text pasted by the candidate.',
    minLength: 80,
    maxLength: 20000,
  })
  @IsString()
  @MinLength(80)
  @MaxLength(20000)
  sourceText: string;

  @ApiPropertyOptional({
    description: 'Candidate-facing saved name. Defaults to title/company.',
    maxLength: 120,
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  name?: string;
}

export class UpdateCandidateJobPostDto {
  @ApiProperty({ maxLength: 120 })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name: string;
}

export class CandidateJobPostResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  candidateId: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  sourceText: string;

  @ApiPropertyOptional({ nullable: true })
  jobTitle: string | null;

  @ApiPropertyOptional({ nullable: true })
  companyName: string | null;

  @ApiProperty({ enum: InterviewDifficulty })
  seniority: InterviewDifficulty;

  @ApiProperty({ type: [String] })
  requiredSkills: string[];

  @ApiProperty({ type: [String] })
  niceToHaveSkills: string[];

  @ApiProperty({ type: [String] })
  responsibilities: string[];

  @ApiProperty({ type: [String] })
  technologies: string[];

  @ApiProperty({ type: [String] })
  languageRequirements: string[];

  @ApiProperty({ type: [String] })
  softSkills: string[];

  @ApiProperty()
  matchScore: number;

  @ApiProperty({
    description:
      'Short explanation of the match score and strongest/weakest fit signals.',
  })
  fitSummary: string;

  @ApiProperty({
    type: [String],
    description:
      'Topics the tailored interview should emphasize for this saved post.',
  })
  interviewFocusAreas: string[];

  @ApiProperty({ type: [String] })
  skillGaps: string[];

  @ApiProperty({ type: [String] })
  preparationRoadmap: string[];

  @ApiPropertyOptional({ nullable: true })
  lastSequentialInterviewId: string | null;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}

export class StartCandidateJobPostInterviewResponseDto {
  @ApiProperty({ type: CandidateJobPostResponseDto })
  jobPost: CandidateJobPostResponseDto;

  @ApiProperty({ type: SequentialInterviewResponseDto })
  interview: SequentialInterviewResponseDto;
}
