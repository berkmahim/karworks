import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  Discipline,
  InterviewCategory,
  InterviewDifficulty,
  Specialization,
} from '@prisma/client';

export class CalibrationDefaultsDto {
  @ApiProperty({ enum: InterviewCategory })
  category: InterviewCategory;

  @ApiPropertyOptional({ enum: Discipline, nullable: true })
  discipline: Discipline | null;

  @ApiPropertyOptional({ enum: Specialization, nullable: true })
  specialization: Specialization | null;

  @ApiProperty({ enum: InterviewDifficulty })
  difficulty: InterviewDifficulty;

  @ApiProperty({ example: 'Senior Frontend Engineer' })
  targetRole: string;

  @ApiProperty({ example: 'Mid' })
  seniority: string;

  @ApiProperty({ type: [String], example: ['React', 'TypeScript', 'Node.js'] })
  techStack: string[];

  @ApiProperty({ example: 'English' })
  language: string;
}

export class CalibrationOptionDto {
  @ApiProperty({ example: 'Technical Interview' })
  label: string;

  @ApiProperty({ example: 'TECHNICAL' })
  value: string;

  @ApiProperty({
    example:
      'Best for role-specific fundamentals, framework depth, and trade-off questions.',
  })
  description: string;
}

export class CalibrationResponseDto {
  @ApiProperty({ type: CalibrationDefaultsDto })
  defaults: CalibrationDefaultsDto;

  @ApiProperty({ type: [CalibrationOptionDto] })
  categories: CalibrationOptionDto[];

  @ApiProperty({ type: [CalibrationOptionDto] })
  difficulties: CalibrationOptionDto[];

  @ApiProperty({
    type: [String],
    example: [
      'Your last 3 interviews average 76, so MID remains the best calibration.',
    ],
  })
  rationale: string[];
}
