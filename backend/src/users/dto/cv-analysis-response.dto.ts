import { ApiProperty } from '@nestjs/swagger';

/**
 * Outbound DTO for the CV analysis endpoint.
 *
 * Mirrors the `CvAnalysis` Prisma model exactly — surface contract consumed
 * by the interactive "/resume-analysis" web report on the frontend.
 */
export class CvAnalysisResponseDto {
  @ApiProperty({ description: 'UUID of the analysis row', example: 'ana_2abc…' })
  id: string;

  @ApiProperty({ description: 'Clerk userId the analysis belongs to' })
  userId: string;

  @ApiProperty({ description: 'Market-fit score from 0 to 100', example: 78 })
  overallScore: number;

  @ApiProperty({
    type: [String],
    description: 'Technical strengths spotted in the CV',
    example: ['Full-stack polyglot footprint', 'Cloud-native deployment experience'],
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
    description: 'Narrative describing how well the CV matches the declared target role',
  })
  marketFit: string;

  @ApiProperty({ example: '2026-04-23T10:00:00.000Z' })
  createdAt: Date;
}
