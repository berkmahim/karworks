import { Prisma } from '@prisma/client';

/**
 * Re-runs a Prisma write once if it fails with P2002 (unique-constraint
 * violation).
 *
 * Why: Prisma's `upsert` is implemented as SELECT-then-INSERT/UPDATE and is
 * NOT atomic. Two concurrent first-time upserts on the same unique key race —
 * both SELECT (find nothing), both attempt the INSERT, and the loser throws
 * P2002. This is common for "lazy create on first access" rows (settings,
 * reports, membership) under parallel requests or duplicate webhook deliveries.
 *
 * On the retry the conflicting row now exists, so the upsert takes its UPDATE
 * branch and succeeds. A single retry is sufficient (the row can only be
 * created once). Any non-P2002 error propagates unchanged.
 */
export async function retryOnUniqueConflict<T>(
  op: () => Promise<T>,
): Promise<T> {
  try {
    return await op();
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      return op();
    }
    throw error;
  }
}
