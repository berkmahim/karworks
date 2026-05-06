import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Nested DTOs describing the extended analysis shapes. They are declared as
 * plain classes (not interfaces) so `@nestjs/swagger` can render them in the
 * OpenAPI schema and so `class-transformer` can attach them by reference.
 */
export class RedFlagDto {
  @ApiProperty({
    description: 'The concerning pattern a senior HR screener will notice.',
    example: '12-month employment gap in 2024',
  })
  flag: string;

  @ApiProperty({
    description: 'Severity tier so the UI can colour-code the card.',
    enum: ['low', 'medium', 'high'],
    example: 'high',
  })
  severity: 'low' | 'medium' | 'high';

  @ApiProperty({
    description: 'Scripted, first-person defence the candidate can rehearse.',
  })
  defense: string;
}

export class StarStoryDto {
  @ApiProperty({ description: 'Project or experience the story draws from.' })
  project: string;

  @ApiProperty()
  situation: string;

  @ApiProperty()
  task: string;

  @ApiProperty()
  action: string;

  @ApiProperty()
  result: string;
}

export class PortfolioIdeaDto {
  @ApiProperty({ example: 'Queue-backed invoice reconciliation service' })
  title: string;

  @ApiProperty()
  description: string;

  @ApiProperty({ enum: ['easy', 'medium', 'hard'] })
  difficulty: 'easy' | 'medium' | 'hard';

  @ApiProperty({ type: [String] })
  skillsPracticed: string[];

  @ApiProperty({
    description:
      'Explicit link back to the weakness or growth area this idea attacks.',
  })
  whyItHelps: string;
}

export class LinkedInOptimizationDto {
  @ApiProperty({
    description: 'Copy-ready LinkedIn headline (~220 chars).',
  })
  headline: string;

  @ApiProperty({
    description:
      'Copy-ready LinkedIn About section, 1-3 first-person paragraphs.',
  })
  aboutSection: string;

  @ApiProperty({
    type: [String],
    description:
      'Copy-ready achievement-led bullets for the Experience section.',
  })
  experienceBullets: string[];
}

/**
 * Outbound DTO for the CV analysis endpoint.
 *
 * Mirrors the `CvAnalysis` Prisma model exactly — surface contract consumed
 * by the interactive "/resume-analysis" web report on the frontend.
 *
 * The extended "action & value" fields (ATS, red flags, STAR, portfolio,
 * LinkedIn) are all optional so historical rows without them keep rendering.
 */
export class CvAnalysisResponseDto {
  @ApiProperty({
    description: 'UUID of the analysis row',
    example: 'ana_2abc…',
  })
  id: string;

  @ApiProperty({ description: 'Clerk userId the analysis belongs to' })
  userId: string;

  @ApiProperty({ description: 'Market-fit score from 0 to 100', example: 78 })
  overallScore: number;

  @ApiProperty({
    type: [String],
    description: 'Technical strengths spotted in the CV',
    example: [
      'Full-stack polyglot footprint',
      'Cloud-native deployment experience',
    ],
  })
  strengths: string[];

  @ApiProperty({
    type: [String],
    description: 'Brutally honest weaknesses surfaced by the AI',
    example: ['Thin system-design signal', 'Testing culture underclaimed'],
  })
  weaknesses: string[];

  @ApiProperty({
    type: [String],
    description: 'Concrete growth areas the candidate should invest in',
    example: ['Distributed systems fundamentals', 'Production observability'],
  })
  growthAreas: string[];

  @ApiProperty({
    description: 'Deep architectural review of the projects listed on the CV',
  })
  projectFeedback: string;

  @ApiProperty({
    description:
      'Narrative describing how well the CV matches the declared target role',
  })
  marketFit: string;

  @ApiPropertyOptional({
    description:
      'ATS pass probability (0-100) against the target role. Independent from overallScore.',
    example: 64,
  })
  atsScore?: number;

  @ApiPropertyOptional({
    type: [String],
    description:
      'Critical keywords expected by the target role but missing from the CV.',
  })
  atsMissingKeywords?: string[];

  @ApiPropertyOptional({
    type: [RedFlagDto],
    description: 'Senior-HR red flags paired with scripted defensive answers.',
  })
  redFlags?: RedFlagDto[];

  @ApiPropertyOptional({
    type: [StarStoryDto],
    description: 'STAR-format interview stories drawn from the CV.',
  })
  starStories?: StarStoryDto[];

  @ApiPropertyOptional({
    type: [PortfolioIdeaDto],
    description:
      "Personalised portfolio project ideas targeting the candidate's growth areas.",
  })
  portfolioIdeas?: PortfolioIdeaDto[];

  @ApiPropertyOptional({
    type: LinkedInOptimizationDto,
    description: 'Copy-ready LinkedIn optimisation package.',
  })
  linkedinOptimization?: LinkedInOptimizationDto;

  @ApiProperty({
    enum: ['gemini', 'mock'],
    description:
      "Which engine produced this analysis. 'gemini' = real LLM output. " +
      "'mock' = deterministic fallback used when GOOGLE_GEMINI_API_KEY is " +
      'absent or Gemini errored. The frontend surfaces a banner when source ' +
      "is 'mock' so the candidate knows to re-run once the engine is back.",
    example: 'gemini',
  })
  source: 'gemini' | 'mock';

  @ApiProperty({ example: '2026-04-23T10:00:00.000Z' })
  createdAt: Date;
}
