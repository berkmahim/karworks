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
      'PlatformAdmin row id when the actor is an internal platform operator.',
    example: '5f7f4d61-533f-42bc-9417-447981efc21b',
    nullable: true,
  })
  actorAdminId: string | null;

  @ApiPropertyOptional({
    description:
      'Resolved actor email when known. For platform operators this comes ' +
      'from the admin roster; for org users it falls back to the OrgMember ' +
      'snapshot. Null for system actors or unknown historical rows.',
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
