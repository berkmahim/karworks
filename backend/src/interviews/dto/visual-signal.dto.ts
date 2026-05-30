import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsInt,
  IsNumber,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { VisualSignalPhase } from '@prisma/client';

export class VisualSignalWindowDto {
  @ApiProperty({ enum: VisualSignalPhase })
  @IsEnum(VisualSignalPhase)
  phase: VisualSignalPhase;

  @ApiProperty({ example: 12_000 })
  @IsInt()
  @Min(0)
  startedAtMs: number;

  @ApiProperty({ example: 17_000 })
  @IsInt()
  @Min(0)
  endedAtMs: number;

  @ApiProperty({
    description:
      'Client-side analyzer identifier. No raw images/video are sent.',
    example: 'browser-face-detector-v1',
  })
  @IsString()
  @MaxLength(80)
  source: string;

  @ApiProperty({ minimum: 0, maximum: 1, example: 0.95 })
  @IsNumber()
  @Min(0)
  @Max(1)
  facePresentRatio: number;

  @ApiProperty({ minimum: 0, maximum: 100 })
  @IsInt()
  @Min(0)
  @Max(100)
  attentionScore: number;

  @ApiProperty({ minimum: 0, maximum: 100 })
  @IsInt()
  @Min(0)
  @Max(100)
  confidenceScore: number;

  @ApiProperty({ minimum: 0, maximum: 100 })
  @IsInt()
  @Min(0)
  @Max(100)
  nervousnessScore: number;

  @ApiProperty({ minimum: 0, maximum: 100 })
  @IsInt()
  @Min(0)
  @Max(100)
  uncertaintyScore: number;

  @ApiProperty({ minimum: 0, maximum: 100 })
  @IsInt()
  @Min(0)
  @Max(100)
  lightingQuality: number;

  @ApiProperty({ minimum: 0, maximum: 100 })
  @IsInt()
  @Min(0)
  @Max(100)
  motionScore: number;
}

export class SubmitVisualSignalsDto {
  @ApiProperty({
    type: [VisualSignalWindowDto],
    description:
      'Compact camera-analysis windows. Values are model-derived telemetry, not video frames.',
  })
  @IsArray()
  @ArrayMaxSize(120)
  @ValidateNested({ each: true })
  @Type(() => VisualSignalWindowDto)
  windows: VisualSignalWindowDto[];
}

export class VisualSignalsAcceptedDto {
  @ApiProperty({ example: 8 })
  accepted: number;
}
