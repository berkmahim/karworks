import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { RecruiterCommunicationType } from '@prisma/client';
import {
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export const EMAIL_TEMPLATE_TOKENS = [
  'jobTitle',
  'candidateEmail',
  'link',
] as const;

/**
 * Body for `POST /recruiter/email-templates`. Templates are org-scoped reusable
 * candidate-email copy. `subject` and `body` support documented token
 * substitution, e.g. `{{jobTitle}}`, `{{candidateEmail}}`, and `{{link}}`.
 * `clerkOrgId` and `createdByUserId` always come from the authenticated
 * session, never from the request body.
 */
export class CreateEmailTemplateDto {
  @ApiProperty({
    enum: RecruiterCommunicationType,
    description: 'Communication purpose this template is designed for.',
    example: RecruiterCommunicationType.INVITE,
  })
  @IsEnum(RecruiterCommunicationType)
  type: RecruiterCommunicationType;

  @ApiProperty({
    description: 'Recruiter-facing template name.',
    example: 'Default technical invite',
    maxLength: 120,
  })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name: string;

  @ApiProperty({
    description:
      'Email subject. Supports {{jobTitle}}, {{candidateEmail}}, and {{link}}.',
    example: 'Interview invitation: {{jobTitle}}',
    maxLength: 200,
  })
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  subject: string;

  @ApiProperty({
    description:
      'Plain-text email body. Supports {{jobTitle}}, {{candidateEmail}}, and {{link}}.',
    example:
      'Hi {{candidateEmail}},\n\nPlease complete the interview for {{jobTitle}} here: {{link}}',
    maxLength: 8000,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(8000)
  body: string;

  @ApiPropertyOptional({
    description:
      'When true, this becomes the org default for its communication type.',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}

/**
 * Body for `PATCH /recruiter/email-templates/:id`. The communication `type` is
 * immutable after creation so historical templates cannot silently switch
 * purpose. Set `isDefault=true` to make this the only default for its type.
 */
export class UpdateEmailTemplateDto {
  @ApiPropertyOptional({ maxLength: 120 })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name?: string;

  @ApiPropertyOptional({
    description:
      'Email subject. Supports {{jobTitle}}, {{candidateEmail}}, and {{link}}.',
    maxLength: 200,
  })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  subject?: string;

  @ApiPropertyOptional({
    description:
      'Plain-text email body. Supports {{jobTitle}}, {{candidateEmail}}, and {{link}}.',
    maxLength: 8000,
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(8000)
  body?: string;

  @ApiPropertyOptional({
    description:
      'When true, this becomes the org default for its communication type.',
  })
  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}

export class EmailTemplateResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() clerkOrgId: string;
  @ApiProperty({ enum: RecruiterCommunicationType })
  type: RecruiterCommunicationType;
  @ApiProperty() name: string;
  @ApiProperty() subject: string;
  @ApiProperty() body: string;
  @ApiProperty() isDefault: boolean;
  @ApiProperty() createdByUserId: string;
  @ApiProperty() createdAt: Date;
  @ApiProperty() updatedAt: Date;
}

export class RenderedEmailTemplateDto {
  @ApiProperty() subject: string;
  @ApiProperty() body: string;
}
