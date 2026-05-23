import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class PortfolioScoreDto {
  @ApiProperty({ example: 'Overall readiness' })
  label: string;

  @ApiProperty({ example: 79 })
  value: number;
}

export class PortfolioProjectDto {
  @ApiProperty({ example: 'Realtime interview platform' })
  name: string;

  @ApiPropertyOptional({ example: 'Lead developer', nullable: true })
  role: string | null;

  @ApiPropertyOptional({
    example: 'Built a voice-first interview workflow with scoring.',
    nullable: true,
  })
  description: string | null;

  @ApiPropertyOptional({
    example: 'https://github.com/example/project',
    nullable: true,
  })
  url: string | null;
}

export class PortfolioResponseDto {
  @ApiProperty({ example: 'user_2abc123' })
  candidateId: string;

  @ApiProperty({ example: 'Frontend Engineer' })
  headline: string;

  @ApiProperty({
    example: 'Product-minded frontend engineer focused on React.',
  })
  summary: string;

  @ApiProperty({ type: [String], example: ['React', 'TypeScript', 'Next.js'] })
  skills: string[];

  @ApiProperty({ type: [PortfolioScoreDto] })
  scores: PortfolioScoreDto[];

  @ApiProperty({ type: [String], example: ['Strong React fundamentals'] })
  strengths: string[];

  @ApiProperty({ type: [PortfolioProjectDto] })
  projects: PortfolioProjectDto[];

  @ApiProperty({ example: false })
  publishable: boolean;

  @ApiProperty({
    example:
      'This is an authenticated preview. Public sharing should require explicit publish consent.',
  })
  sharingNote: string;
}
