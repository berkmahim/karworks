import { ApiProperty } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsUUID } from 'class-validator';

export class RecruiterRadarRequestDto {
  @ApiProperty({
    description: 'SequentialInterview ids to compare. Choose 2-3 candidates.',
    type: [String],
  })
  @IsArray()
  @ArrayMinSize(2)
  @ArrayMaxSize(3)
  @IsUUID('4', { each: true })
  sequentialInterviewIds: string[];
}

export class RecruiterRadarAxisDto {
  @ApiProperty({ example: 'Communication' })
  skill: string;

  @ApiProperty({ example: 78 })
  score: number;
}

export class RecruiterRadarCandidateDto {
  @ApiProperty()
  sequentialInterviewId: string;

  @ApiProperty()
  candidateId: string;

  @ApiProperty()
  candidateLabel: string;

  @ApiProperty({ type: [RecruiterRadarAxisDto] })
  axes: RecruiterRadarAxisDto[];
}

export class RecruiterRadarResponseDto {
  @ApiProperty({ type: [String] })
  skills: string[];

  @ApiProperty({ type: [RecruiterRadarCandidateDto] })
  candidates: RecruiterRadarCandidateDto[];
}
