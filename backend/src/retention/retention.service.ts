import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

/**
 * Result of a single retention sweep. Returned by `runOnce()` so specs
 * (and the optional admin trigger) can assert what was actually purged.
 */
export interface RetentionSweepResult {
  orgsProcessed: number;
  flowsDeleted: number;
  interviewsDeleted: number;
}

/** Soft hard-cap per org per night to keep one bad setting from
 * locking the worker. A normal org never approaches this. */
const MAX_DELETES_PER_ORG_PER_RUN = 5000;

/**
 * Enforces the recruiter org-level retention policy
 * (`RecruiterOrgSettings.retentionDays`).
 *
 * Scope: only **recruiter-flow** SequentialInterview rows (i.e. those
 * with `clerkOrgId` set). Candidate self-serve flows have no per-tenant
 * setting and are left alone for v1 — candidate-initiated deletion will
 * be handled by a separate "delete my data" flow.
 *
 * What gets deleted on a sweep, for each org:
 *   1. Every `SequentialInterview` whose `completedAt` (or `createdAt`,
 *      if never completed) is older than the cutoff.
 *   2. The 3 child `Interview` rows referenced by those flows. They're
 *      not declared as a relation on the parent (the parent only has FK
 *      columns), so cascade does NOT fire — we delete them explicitly.
 *      Their own downstream rows (CodingSubmission, evaluation, hints,
 *      audio, etc.) DO have `onDelete: Cascade` so they drop with the
 *      Interview row.
 *
 * Every batch is recorded in the audit log under
 * `retention.delete.batch` so the customer-visible compliance trail is
 * preserved even after the source rows are gone.
 *
 * Schedule: daily at 03:00 (off-peak for both US and EU traffic).
 */
@Injectable()
export class RetentionService {
  private readonly logger = new Logger(RetentionService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_3AM)
  async scheduledSweep(): Promise<void> {
    try {
      const result = await this.runOnce(new Date());
      if (result.flowsDeleted > 0) {
        this.logger.log(
          `Retention sweep deleted ${result.flowsDeleted} flow(s) ` +
            `and ${result.interviewsDeleted} interview(s) across ` +
            `${result.orgsProcessed} org(s)`,
        );
      }
    } catch (error) {
      // Never throw out of @Cron — Nest's scheduler will swallow it but
      // we want explicit telemetry too. Skipping a night is fine; the
      // next run picks up everything still over the cutoff.
      this.logger.error(
        `Retention sweep failed: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  /**
   * The actual sweep. Pulled out of the cron decorator so specs and
   * admin tooling can invoke it deterministically.
   *
   * `now` is injected for test determinism — production passes
   * `new Date()`.
   */
  async runOnce(now: Date): Promise<RetentionSweepResult> {
    const settings = await this.prisma.recruiterOrgSettings.findMany({
      // retentionDays is non-nullable in the schema (default 365). We
      // still read it explicitly so a zero or insanely-low value can be
      // guarded if a future migration ever loosens that constraint.
      select: { clerkOrgId: true, retentionDays: true },
    });

    let totalFlows = 0;
    let totalInterviews = 0;
    let orgsTouched = 0;

    for (const setting of settings) {
      // Defensive: an explicit 0 would mean "delete everything,
      // immediately" — almost certainly a misconfiguration, never what
      // the recruiter intended. Skip and warn.
      if (
        !Number.isFinite(setting.retentionDays) ||
        setting.retentionDays <= 0
      ) {
        this.logger.warn(
          `Skipping org ${setting.clerkOrgId} — invalid retentionDays=${setting.retentionDays}`,
        );
        continue;
      }

      const cutoff = new Date(
        now.getTime() - setting.retentionDays * 24 * 60 * 60 * 1000,
      );

      // Only completed flows are subject to retention. An IN_PROGRESS
      // flow that's been sitting around for a year may still represent
      // an open candidacy (rare but real — recruiters do leave links
      // open), so we don't auto-delete those. The
      // candidate-initiated-delete path will handle them.
      const flows = await this.prisma.sequentialInterview.findMany({
        where: {
          clerkOrgId: setting.clerkOrgId,
          completedAt: { lt: cutoff, not: null },
        },
        select: {
          id: true,
          hrInterviewId: true,
          technicalInterviewId: true,
          codingInterviewId: true,
        },
        take: MAX_DELETES_PER_ORG_PER_RUN,
      });

      if (flows.length === 0) continue;
      orgsTouched += 1;

      const interviewIds = flows.flatMap((flow) =>
        [
          flow.hrInterviewId,
          flow.technicalInterviewId,
          flow.codingInterviewId,
        ].filter((id): id is string => id !== null),
      );
      const flowIds = flows.map((f) => f.id);

      // Order matters. `SequentialInterview` references `Interview` via
      // three FK columns *without* a declared back-relation, so:
      //  - Deleting the parent first leaves the Interview rows in
      //    place (no cascade fires — that's actually a feature here
      //    because it lets us pick them up next).
      //  - Deleting the children first would fail those FKs if Prisma
      //    enforced them, but they're nullable FKs with no on-delete
      //    rule, so a stray reference becomes a dangling null after
      //    the parent goes. We delete the parents first to keep the
      //    audit trail tidy (no orphans visible mid-flight) then drop
      //    the children. The two operations are wrapped in a
      //    transaction so a crash mid-batch can't leave half the data.
      await this.prisma.$transaction([
        this.prisma.sequentialInterview.deleteMany({
          where: { id: { in: flowIds } },
        }),
        ...(interviewIds.length > 0
          ? [
              this.prisma.interview.deleteMany({
                where: { id: { in: interviewIds } },
              }),
            ]
          : []),
      ]);

      totalFlows += flows.length;
      totalInterviews += interviewIds.length;

      void this.audit.record({
        clerkOrgId: setting.clerkOrgId,
        actorUserId: 'system',
        action: 'retention.delete.batch',
        targetType: 'RetentionSweep',
        targetId: setting.clerkOrgId,
        metadata: {
          retentionDays: setting.retentionDays,
          cutoff: cutoff.toISOString(),
          flowsDeleted: flows.length,
          interviewsDeleted: interviewIds.length,
        },
      });
    }

    return {
      orgsProcessed: orgsTouched,
      flowsDeleted: totalFlows,
      interviewsDeleted: totalInterviews,
    };
  }
}
