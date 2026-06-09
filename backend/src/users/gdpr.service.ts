import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  AnonymizeAccountResponseDto,
  DataExportResponseDto,
} from './dto/data-export.dto';

/** Bumped whenever the export envelope shape changes. */
const EXPORT_SCHEMA_VERSION = 1;

/** Placeholder written into free-text PII fields during anonymization. */
const REDACTED = '[redacted]';

/**
 * GdprService implements the candidate's self-service data rights:
 *
 *  - **Export** (Articles 15 + 20): a complete, machine-readable JSON dump of
 *    everything the platform stores about the authenticated user.
 *
 *  - **Erasure** (Article 17): a *soft* delete. We keep the rows so aggregate
 *    analytics, recruiter pipelines and audit trails stay intact, but scrub
 *    every personal-data field in place inside a single transaction and stamp
 *    `User.anonymizedAt`. We deliberately do NOT hard-delete rows or the Clerk
 *    identity — that scope decision keeps downstream foreign keys and reporting
 *    valid while still removing the PII.
 *
 * Both operations are strictly self-scoped (the caller's own `userId`, sourced
 * from the Clerk JWT — never a request body) and are written to the audit log
 * under the user's own id as the tenant key, so a candidate's GDPR actions are
 * traceable without polluting any recruiter org's audit feed.
 */
@Injectable()
export class GdprService {
  private readonly logger = new Logger(GdprService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /**
   * Assemble the full data-export envelope for `userId`. Throws
   * NotFoundException when no user row exists.
   */
  async exportUserData(userId: string): Promise<DataExportResponseDto> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        education: { orderBy: { createdAt: 'asc' } },
        experiences: { orderBy: { createdAt: 'asc' } },
        projects: { orderBy: { createdAt: 'asc' } },
        cvAnalyses: { orderBy: { createdAt: 'desc' } },
        globalReport: true,
        sequentialInterviews: { orderBy: { createdAt: 'desc' } },
        interviews: {
          orderBy: { createdAt: 'desc' },
          include: {
            scorecard: true,
            evaluation: true,
            codingSubmissions: { orderBy: { createdAt: 'asc' } },
            codingHints: { orderBy: { createdAt: 'asc' } },
            visualSignals: { orderBy: { startedAtMs: 'asc' } },
          },
        },
        creditAccount: {
          include: { transactions: { orderBy: { createdAt: 'desc' } } },
        },
      },
    });

    if (!user) {
      throw new NotFoundException(`User with id ${userId} not found`);
    }

    // CouponRedemption has no relation field on User, so query it by userId.
    const couponRedemptions = await this.prisma.couponRedemption.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });

    const {
      education,
      experiences,
      projects,
      cvAnalyses,
      globalReport,
      interviews,
      sequentialInterviews,
      creditAccount,
      ...scalar
    } = user;

    void this.audit.record({
      clerkOrgId: userId,
      actorUserId: userId,
      action: 'gdpr.data.export',
      targetType: 'User',
      targetId: userId,
      metadata: {
        interviews: interviews.length,
        cvAnalyses: cvAnalyses.length,
      },
    });
    this.logger.log(`GDPR data export generated for user ${userId}`);

    return {
      exportedAt: new Date().toISOString(),
      schemaVersion: EXPORT_SCHEMA_VERSION,
      user: scalar as unknown as Record<string, unknown>,
      education: education as unknown as Record<string, unknown>[],
      experiences: experiences as unknown as Record<string, unknown>[],
      projects: projects as unknown as Record<string, unknown>[],
      cvAnalyses: cvAnalyses as unknown as Record<string, unknown>[],
      interviews: interviews as unknown as Record<string, unknown>[],
      sequentialInterviews: sequentialInterviews as unknown as Record<
        string,
        unknown
      >[],
      globalReport: (globalReport ?? null) as unknown as Record<
        string,
        unknown
      > | null,
      creditAccount: (creditAccount ?? null) as unknown as Record<
        string,
        unknown
      > | null,
      couponRedemptions: couponRedemptions as unknown as Record<
        string,
        unknown
      >[],
    };
  }

  /**
   * Soft-delete (anonymize) the authenticated user. Scrubs every personal-data
   * field across the user's graph in one transaction and stamps
   * `anonymizedAt`. Idempotent: re-running on an already-anonymized account is
   * a cheap no-op that returns the original timestamp.
   */
  async anonymizeAccount(userId: string): Promise<AnonymizeAccountResponseDto> {
    const existing = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, anonymizedAt: true },
    });
    if (!existing) {
      throw new NotFoundException(`User with id ${userId} not found`);
    }

    // Already anonymized — return the original timestamp without re-scrubbing.
    if (existing.anonymizedAt) {
      return {
        status: 'ANONYMIZED',
        anonymizedAt: existing.anonymizedAt.toISOString(),
        scrubbed: {},
      };
    }

    const anonymizedAt = new Date();
    // A tombstone that satisfies the unique-email constraint while carrying no
    // recoverable PII. The Clerk userId is itself opaque + unique.
    const emailTombstone = `anonymized+${userId}@deleted.invalid`;

    const scrubbed = await this.prisma.$transaction(async (tx) => {
      const interviews = await tx.interview.findMany({
        where: { candidateId: userId },
        select: { id: true },
      });
      const interviewIds = interviews.map((i) => i.id);

      // ── User scalars ──────────────────────────────────────────────────
      await tx.user.update({
        where: { id: userId },
        data: {
          email: emailTombstone,
          bio: null,
          cvText: null,
          githubUrl: null,
          resumeUrl: null,
          anonymizedAt,
        },
      });

      // ── Relational profile sections ───────────────────────────────────
      const education = await tx.education.updateMany({
        where: { userId },
        data: { school: REDACTED, activities: null },
      });
      const experiences = await tx.experience.updateMany({
        where: { userId },
        data: { company: REDACTED, description: null },
      });
      const projects = await tx.project.updateMany({
        where: { userId },
        data: { name: REDACTED, description: null, url: null },
      });

      // ── CV analyses (free-text + structured JSON are CV-derived PII) ───
      const cvAnalyses = await tx.cvAnalysis.updateMany({
        where: { userId },
        data: {
          projectFeedback: REDACTED,
          marketFit: REDACTED,
          strengths: [],
          weaknesses: [],
          growthAreas: [],
          atsMissingKeywords: [],
          redFlags: Prisma.JsonNull,
          starStories: Prisma.JsonNull,
          portfolioIdeas: Prisma.JsonNull,
          linkedinOptimization: Prisma.JsonNull,
        },
      });

      // ── Global report (narrative career-DNA text) ─────────────────────
      // skillMatrix / growthGap are required Json columns — scrub to empty
      // arrays (not DB null) so the reports reader keeps working.
      const globalReport = await tx.globalReport.updateMany({
        where: { userId },
        data: {
          technicalIdentity: REDACTED,
          executiveSummary: REDACTED,
          roadmap: [],
          skillMatrix: [],
          growthGap: [],
        },
      });

      // ── Interview-scoped PII (transcripts, code, feedback) ────────────
      let visualSignals = 0;
      if (interviewIds.length > 0) {
        await tx.interview.updateMany({
          where: { id: { in: interviewIds } },
          data: {
            transcript: null,
            videoUrl: null,
            conversationId: null,
            practiceQuestion: null,
          },
        });
        await tx.interviewEvaluation.updateMany({
          where: { interviewId: { in: interviewIds } },
          data: {
            detailedFeedback: REDACTED,
            pros: [],
            cons: [],
            cvDiscrepancies: [],
            hiddenStrengths: [],
            questionFeedback: Prisma.JsonNull,
            // Camera-derived affect summary is personal behavioural data.
            visualAnalysis: Prisma.JsonNull,
            visualConfidenceScore: null,
          },
        });
        // feedbackJson is a required Json column → scrub to empty object.
        await tx.scorecard.updateMany({
          where: { interviewId: { in: interviewIds } },
          data: { feedbackJson: {} },
        });
        await tx.codingSubmission.updateMany({
          where: { interviewId: { in: interviewIds } },
          data: {
            code: REDACTED,
            behaviorEvents: Prisma.JsonNull,
            codeReview: Prisma.JsonNull,
          },
        });
        await tx.codingHint.updateMany({
          where: { interviewId: { in: interviewIds } },
          data: { codeSnapshot: null },
        });
        // Raw per-window camera affect telemetry carries no aggregate value
        // once the owner is anonymized — hard-delete it rather than retain
        // behavioural data linked to the user.
        const deletedSignals = await tx.interviewVisualSignal.deleteMany({
          where: { interviewId: { in: interviewIds } },
        });
        visualSignals = deletedSignals.count;
      }

      return {
        education: education.count,
        experiences: experiences.count,
        projects: projects.count,
        cvAnalyses: cvAnalyses.count,
        globalReport: globalReport.count,
        interviews: interviewIds.length,
        visualSignals,
      };
    });

    void this.audit.record({
      clerkOrgId: userId,
      actorUserId: userId,
      action: 'gdpr.account.anonymize',
      targetType: 'User',
      targetId: userId,
      metadata: scrubbed,
    });
    this.logger.log(
      `GDPR anonymization complete for user ${userId} ` +
        `(interviews=${scrubbed.interviews}, cvAnalyses=${scrubbed.cvAnalyses})`,
    );

    return {
      status: 'ANONYMIZED',
      anonymizedAt: anonymizedAt.toISOString(),
      scrubbed,
    };
  }
}
