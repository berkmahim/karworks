import { ApiProperty } from '@nestjs/swagger';

export class SkillMatrixEntry {
  @ApiProperty({ example: 'C#' })
  skill: string;

  @ApiProperty({ example: 'Advanced' })
  claimedLevel: string;

  @ApiProperty({ example: 'Intermediate' })
  verifiedLevel: string;

  @ApiProperty({
    enum: ['VERIFIED', 'PARTIALLY_VERIFIED', 'NOT_VERIFIED', 'EXCEEDS_CLAIM'],
  })
  status: string;
}

export class GrowthGapEntry {
  @ApiProperty({ example: 'System Design' })
  area: string;

  @ApiProperty({ example: 'Strong' })
  selfAssessment: string;

  @ApiProperty({ example: 'Needs structured approach' })
  observed: string;

  @ApiProperty({ example: 'Practice designing systems under time constraints' })
  recommendation: string;
}

export class GlobalReportResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  userId: string;

  @ApiProperty({
    description: 'AI-generated technical identity label',
    example: 'Pragmatic .NET Expert with a focus on System Design',
  })
  technicalIdentity: string;

  @ApiProperty({ type: [SkillMatrixEntry] })
  skillMatrix: SkillMatrixEntry[];

  @ApiProperty({ type: [GrowthGapEntry] })
  growthGap: GrowthGapEntry[];

  @ApiProperty({
    type: [String],
    description: 'AI-generated action items for career growth',
  })
  roadmap: string[];

  @ApiProperty({ description: 'Narrative executive summary' })
  executiveSummary: string;

  @ApiProperty() averageCvScore: number;
  @ApiProperty() averageInterviewScore: number;
  @ApiProperty() averageOverallScore: number;
  @ApiProperty() interviewCount: number;

  @ApiProperty() createdAt: Date;
  @ApiProperty() updatedAt: Date;
}
