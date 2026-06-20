import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { SentryGlobalFilter, SentryModule } from '@sentry/nestjs/setup';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { UsersModule } from './users/users.module';
import { InterviewsModule } from './interviews/interviews.module';
import { ElevenlabsModule } from './elevenlabs/elevenlabs.module';
import { ReportsModule } from './reports/reports.module';
import { StorageModule } from './storage/storage.module';
import { DailyChallengeModule } from './daily-challenge/daily-challenge.module';
import { WebhooksModule } from './webhooks/webhooks.module';
import { CodingInterviewModule } from './coding-interview/coding-interview.module';
import { SequentialInterviewModule } from './sequential-interview/sequential-interview.module';
import { CandidateInsightsModule } from './candidate-insights/candidate-insights.module';
import { JobsModule } from './jobs/jobs.module';
import { EmailModule } from './email/email.module';
import { OrgModule } from './org/org.module';
import { RetentionModule } from './retention/retention.module';
import { AtsModule } from './ats/ats.module';
import { NotificationsModule } from './notifications/notifications.module';
import { CandidateJobPostsModule } from './candidate-job-posts/candidate-job-posts.module';
import { CalendarModule } from './calendar/calendar.module';
import { CreditsModule } from './credits/credits.module';
import { CouponsModule } from './coupons/coupons.module';
import { AdminModule } from './admin/admin.module';
import { HealthModule } from './health/health.module';
import { ApplicationsModule } from './applications/applications.module';

@Module({
  imports: [
    // Sentry must be the first import so its global hooks wrap everything
    // downstream. No-op at runtime unless SENTRY_DSN is set (see instrument.ts).
    SentryModule.forRoot(),
    // Default policy: 60 req/min per IP across the whole API. Tighter
    // per-route caps live next to the routes themselves (see UsersController
    // resume upload + analysis regenerate).
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 60 }]),
    ScheduleModule.forRoot(),
    PrismaModule,
    StorageModule,
    UsersModule,
    InterviewsModule,
    ElevenlabsModule,
    ReportsModule,
    DailyChallengeModule,
    WebhooksModule,
    CodingInterviewModule,
    SequentialInterviewModule,
    CandidateInsightsModule,
    JobsModule,
    EmailModule,
    OrgModule,
    RetentionModule,
    AtsModule,
    NotificationsModule,
    CandidateJobPostsModule,
    CalendarModule,
    CreditsModule,
    CouponsModule,
    AdminModule,
    HealthModule,
    ApplicationsModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    // Reports unhandled exceptions to Sentry, then delegates to Nest's
    // default exception handling (so HTTP responses are unchanged).
    { provide: APP_FILTER, useClass: SentryGlobalFilter },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}
