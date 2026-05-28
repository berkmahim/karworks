import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class AuditLogRowDto {
  @ApiProperty({ example: '7c9a9b1a-2dfb-4b0a-9f3d-9b8e9b8e9b8e' })
  id: string;

  @ApiProperty({
    description: 'Clerk user id of the actor (raw — useful for re-querying).',
    example: 'user_2abc123',
  })
  actorUserId: string;

  @ApiPropertyOptional({
    description:
      'Resolved actor email (from local OrgMember snapshot) when known. ' +
      'Falls back to `null` if the actor is not in this org snapshot — ' +
      'common for the synthetic "system" actor (scheduled jobs, expiry ' +
      'digests, etc.).',
    example: 'alex@acme.com',
    nullable: true,
  })
  actorEmail: string | null;

  @ApiProperty({
    description: 'Audit action string (e.g. "candidate.status.update").',
    example: 'candidate.status.update',
  })
  action: string;

  @ApiProperty({ example: 'SequentialInterview' })
  targetType: string;

  @ApiProperty({ example: '11111111-2222-3333-4444-555555555555' })
  targetId: string;

  @ApiPropertyOptional({
    description: 'Free-form JSON payload captured at write time.',
    nullable: true,
  })
  metadata: unknown;

  @ApiProperty({
    description: 'When the event was recorded (ISO-8601, UTC).',
    example: '2025-09-01T12:34:56.000Z',
  })
  createdAt: Date;
}

export class AuditLogListResponseDto {
  @ApiProperty({ type: [AuditLogRowDto] })
  rows: AuditLogRowDto[];

  @ApiProperty({
    description: 'Total rows matching the active filter (across all pages).',
    example: 142,
  })
  total: number;

  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 50 })
  pageSize: number;
}
