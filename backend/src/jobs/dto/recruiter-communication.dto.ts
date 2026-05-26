import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { RecruiterCommunicationType } from '@prisma/client';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class SendCandidateCommunicationDto {
  @ApiPropertyOptional({
    description: 'Candidate pipeline id when messaging an existing candidate.',
  })
  @IsOptional()
  @IsUUID()
  sequentialInterviewId?: string;

  @ApiPropertyOptional({
    description: 'Job id when sending an invite/reminder for a posting.',
  })
  @IsOptional()
  @IsUUID()
  jobId?: string;

  @ApiProperty({ example: 'candidate@example.com' })
  @IsEmail()
  candidateEmail: string;

  @ApiProperty({ enum: RecruiterCommunicationType })
  @IsEnum(RecruiterCommunicationType)
  type: RecruiterCommunicationType;

  @ApiProperty({ example: 'Your Karworks interview link', maxLength: 160 })
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  subject: string;

  @ApiProperty({ maxLength: 4000 })
  @IsString()
  @MinLength(1)
  @MaxLength(4000)
  body: string;
}

export class BulkInviteCandidateDto {
  @ApiProperty({ example: 'candidate@example.com' })
  @IsEmail()
  email: string;
}

export class BulkInviteCandidatesDto {
  @ApiProperty({ description: 'Job posting id to invite candidates into.' })
  @IsUUID()
  jobId: string;

  @ApiProperty({ type: [BulkInviteCandidateDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => BulkInviteCandidateDto)
  candidates: BulkInviteCandidateDto[];

  @ApiPropertyOptional({
    example: 'Invitation: Senior Frontend Engineer interview',
    maxLength: 160,
  })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  subject?: string;

  @ApiPropertyOptional({
    description:
      'Optional custom intro. The backend appends the job title and shared link.',
    maxLength: 2000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  message?: string;
}

export class RecruiterCommunicationResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() clerkOrgId: string;
  @ApiPropertyOptional({ nullable: true }) jobId: string | null;
  @ApiPropertyOptional({ nullable: true }) sequentialInterviewId: string | null;
  @ApiProperty() candidateEmail: string;
  @ApiProperty({ enum: RecruiterCommunicationType })
  type: RecruiterCommunicationType;
  @ApiProperty() subject: string;
  @ApiProperty() body: string;
  @ApiProperty() sentByUserId: string;
  @ApiProperty() sentAt: Date;
}
