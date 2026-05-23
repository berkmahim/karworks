import { ApiProperty } from '@nestjs/swagger';

export class ReplayMomentDto {
  @ApiProperty({ example: 'Weak answer' })
  label: string;

  @ApiProperty({ example: 'How would you structure a large React app?' })
  question: string;

  @ApiProperty({
    example:
      'The answer described implementation details but missed trade-offs.',
  })
  observation: string;

  @ApiProperty({ example: 'weak' })
  severity: 'strong' | 'neutral' | 'weak';

  @ApiProperty({
    example: 'Explain the trade-off and cite one production example.',
  })
  recommendation: string;
}

export class ReplayInsightsResponseDto {
  @ApiProperty({ example: '3f3b4e87-4d1b-4ef9-a9e7-43e157c74441' })
  interviewId: string;

  @ApiProperty({ example: '6 answers reviewed — 2 strong, 1 to rework.' })
  summary: string;

  @ApiProperty({ type: [ReplayMomentDto] })
  moments: ReplayMomentDto[];

  @ApiProperty({
    type: [String],
    example: ['Filler-word density was low.', 'Pacing was slightly fast.'],
  })
  deliveryNotes: string[];

  @ApiProperty({
    type: [String],
    example: ['Re-answer the weakest question in under 90 seconds.'],
  })
  practicePrompts: string[];
}
