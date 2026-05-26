import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from './email.service';

/**
 * Daily recruiter notification sweep for postings that are about to expire or
 * have just expired. Expiration itself is enforced lazily by JobsService and
 * SequentialInterviewService; this scheduler is only the communication layer.
 */
@Injectable()
export class JobExpirationEmailService {
  private readonly logger = new Logger(JobExpirationEmailService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_8AM)
  async sendDailyExpirationDigest(): Promise<void> {
    const now = new Date();
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    const jobs = await this.prisma.jobPosting.findMany({
      where: {
        status: 'ACTIVE',
        expiresAt: {
          gte: yesterday,
          lte: tomorrow,
        },
      },
      include: {
        recruiter: {
          select: { email: true },
        },
      },
      orderBy: { expiresAt: 'asc' },
    });

    for (const job of jobs) {
      if (!job.expiresAt) continue;
      const expired = job.expiresAt <= now;
      await this.email.send({
        to: job.recruiter.email,
        subject: expired
          ? `Job expired: ${job.title}`
          : `Job expires soon: ${job.title}`,
        text: [
          `Your Karworks posting "${job.title}" ${
            expired ? 'has expired' : 'expires within the next 24 hours'
          }.`,
          '',
          expired
            ? 'Candidates can no longer start interviews from its shared link unless you extend it.'
            : 'Open the recruiter panel if you want to extend the posting before the shared link closes.',
        ].join('\n'),
      });
    }

    if (jobs.length > 0) {
      this.logger.log(`Sent ${jobs.length} job-expiration email checks`);
    }
  }
}
