import { ApiProperty } from '@nestjs/swagger';

/**
 * Full machine-readable dump of everything the platform stores about the
 * authenticated user — the GDPR Article 15 / 20 "right of access &
 * portability" payload. Streamed as a downloadable JSON file by
 * `GET /users/me/export`.
 *
 * Nested sections are typed loosely (`Record<string, unknown>`) on purpose:
 * the export is a faithful, evolving snapshot of the underlying tables, and
 * pinning a rigid DTO per relation would mean a doc change on every schema
 * tweak. Swagger still documents the top-level envelope so the contract is
 * discoverable.
 */
export class DataExportResponseDto {
  @ApiProperty({
    description: 'ISO-8601 timestamp the export was generated.',
    example: '2026-05-29T12:00:00.000Z',
  })
  exportedAt: string;

  @ApiProperty({
    description: 'Schema version of this export envelope.',
    example: 1,
  })
  schemaVersion: number;

  @ApiProperty({
    description: 'Core user/profile record (scalar fields).',
    type: Object,
  })
  user: Record<string, unknown>;

  @ApiProperty({ description: 'Education entries.', type: [Object] })
  education: Record<string, unknown>[];

  @ApiProperty({ description: 'Work experience entries.', type: [Object] })
  experiences: Record<string, unknown>[];

  @ApiProperty({ description: 'Portfolio project entries.', type: [Object] })
  projects: Record<string, unknown>[];

  @ApiProperty({
    description: 'Every CV analysis ever produced for the user.',
    type: [Object],
  })
  cvAnalyses: Record<string, unknown>[];

  @ApiProperty({
    description:
      'Every interview, with its scorecard, deep evaluation, coding ' +
      'submissions and hints inlined.',
    type: [Object],
  })
  interviews: Record<string, unknown>[];

  @ApiProperty({
    description: 'Sequential interview flows the user has started.',
    type: [Object],
  })
  sequentialInterviews: Record<string, unknown>[];

  @ApiProperty({
    description: 'The fused "career DNA" global report, if one exists.',
    type: Object,
    nullable: true,
  })
  globalReport: Record<string, unknown> | null;

  @ApiProperty({
    description: 'Credit wallet with its full transaction ledger, if any.',
    type: Object,
    nullable: true,
  })
  creditAccount: Record<string, unknown> | null;

  @ApiProperty({
    description: 'Coupon redemptions made by the user.',
    type: [Object],
  })
  couponRedemptions: Record<string, unknown>[];
}

/**
 * Result of the self-service "delete my account" flow. We soft-delete
 * (anonymize PII in place) rather than hard-deleting rows, so aggregate
 * analytics and audit history survive while the personal data is scrubbed.
 */
export class AnonymizeAccountResponseDto {
  @ApiProperty({
    description: 'Always "ANONYMIZED" on success.',
    example: 'ANONYMIZED',
  })
  status: 'ANONYMIZED';

  @ApiProperty({
    description: 'ISO-8601 timestamp the account was anonymized.',
    example: '2026-05-29T12:00:00.000Z',
  })
  anonymizedAt: string;

  @ApiProperty({
    description: 'Per-table count of rows whose PII was scrubbed.',
    type: Object,
    example: {
      education: 2,
      experiences: 3,
      projects: 1,
      cvAnalyses: 4,
      interviews: 6,
      globalReport: 1,
    },
  })
  scrubbed: Record<string, number>;
}
