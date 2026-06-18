import type { JobPosting } from '@prisma/client';

export type JobWithExpiration = Pick<
  JobPosting,
  'status' | 'expiresAt' | 'adminLocked'
>;

/**
 * Returns whether a posting can accept new candidates at this instant.
 * Expiration is lazy: the row status remains ACTIVE, but public reads and
 * candidate start gates treat expired postings as closed.
 */
export function isJobOpen(
  job: JobWithExpiration,
  now: Date = new Date(),
): boolean {
  return (
    !job.adminLocked &&
    job.status === 'ACTIVE' &&
    (job.expiresAt == null || job.expiresAt > now)
  );
}

export function isJobExpired(
  job: Pick<JobPosting, 'expiresAt'>,
  now: Date = new Date(),
): boolean {
  return job.expiresAt != null && job.expiresAt <= now;
}

export function expirationFromPreset(
  preset: '14d' | '30d' | '60d' | '90d',
  now: Date = new Date(),
): Date {
  const daysByPreset = {
    '14d': 14,
    '30d': 30,
    '60d': 60,
    '90d': 90,
  } satisfies Record<typeof preset, number>;

  return new Date(now.getTime() + daysByPreset[preset] * 24 * 60 * 60 * 1000);
}
