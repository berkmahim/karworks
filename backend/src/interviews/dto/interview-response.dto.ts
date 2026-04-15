import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { InterviewStatus } from '@prisma/client';

/**
 * DTO for all outbound interview responses.
 * Exposes only the fields the client needs; never leaks internal join data.
 */
export class InterviewResponseDto {
  @ApiProperty({
    description: 'UUID of the interview session (used as the room ID for WebSocket streaming)',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  id: string;

  @ApiProperty({
    description: 'Clerk userId of the candidate',
    example: 'user_2abc123xyz',
  })
  candidateId: string;

  @ApiPropertyOptional({
    description: 'UUID of the linked JobPosting, if any',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  jobId?: string | null;

  @ApiProperty({
    description: 'Current status of the interview session',
    enum: InterviewStatus,
    example: InterviewStatus.PENDING,
  })
  status: InterviewStatus;

  @ApiProperty({
    description: 'ISO timestamp of session creation',
    example: '2026-04-15T10:00:00.000Z',
  })
  createdAt: Date;
}
