import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CandidateCollaborationType } from '@prisma/client';
import {
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateCandidateCollaborationItemDto {
  @ApiProperty({ enum: CandidateCollaborationType })
  @IsEnum(CandidateCollaborationType)
  type: CandidateCollaborationType;

  @ApiProperty({ maxLength: 2000 })
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  body: string;

  @ApiPropertyOptional({
    description: 'Clerk user id for the teammate assigned to this task.',
    maxLength: 120,
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  assignedToUserId?: string;
}

export class UpdateCandidateCollaborationItemDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  resolved?: boolean;
}

export class CandidateCollaborationItemResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() sequentialInterviewId: string;
  @ApiProperty() clerkOrgId: string;
  @ApiProperty({ enum: CandidateCollaborationType })
  type: CandidateCollaborationType;
  @ApiProperty() body: string;
  @ApiPropertyOptional({ nullable: true }) assignedToUserId: string | null;
  @ApiProperty() resolved: boolean;
  @ApiProperty() createdByUserId: string;
  @ApiProperty() createdAt: Date;
  @ApiProperty() updatedAt: Date;
}
