import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TranscriptVisibility } from '@prisma/client';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  Max,
  Min,
} from 'class-validator';

export class RecruiterOrgSettingsResponseDto {
  @ApiProperty() clerkOrgId: string;
  @ApiProperty({ example: 365 }) retentionDays: number;
  @ApiProperty({ enum: TranscriptVisibility })
  transcriptVisibility: TranscriptVisibility;
  @ApiProperty() exportEnabled: boolean;
  @ApiProperty() requireScorecard: boolean;
  @ApiPropertyOptional({ nullable: true }) updatedByUserId: string | null;
  @ApiProperty() updatedAt: Date;
  @ApiProperty() createdAt: Date;
}

export class UpdateRecruiterOrgSettingsDto {
  @ApiPropertyOptional({
    description: 'How long candidate evidence should be retained.',
    example: 365,
    minimum: 30,
    maximum: 2555,
  })
  @IsOptional()
  @IsInt()
  @Min(30)
  @Max(2555)
  retentionDays?: number;

  @ApiPropertyOptional({ enum: TranscriptVisibility })
  @IsOptional()
  @IsEnum(TranscriptVisibility)
  transcriptVisibility?: TranscriptVisibility;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  exportEnabled?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  requireScorecard?: boolean;
}
