import { Module } from '@nestjs/common';
import { InterviewsController } from './interviews.controller';
import { PublicInterviewsController } from './public-interviews.controller';
import { InterviewsService } from './interviews.service';
import { PlanGeneratorService } from './plan-generator.service';
import { EvaluationQueueService } from './evaluation-queue.service';
import { VisualSignalsService } from './visual-signals.service';
import { ElevenlabsModule } from '../elevenlabs/elevenlabs.module';
import { CodingInterviewModule } from '../coding-interview/coding-interview.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { CreditsModule } from '../credits/credits.module';
import { JobsModule } from '../jobs/jobs.module';

/**
 * InterviewsModule bundles the REST controller and service for interview
 * session lifecycle management, including the Deep Evaluation pipeline
 * and the per-session dynamic plan generator.
 *
 * PrismaModule is global so no explicit import is needed here.
 * ElevenlabsModule supplies transcript polling. CodingInterviewModule
 * supplies the CodingProblemSelectorService for the LIVE_CODING
 * auto-assign path.
 */
@Module({
  imports: [
    ElevenlabsModule,
    CodingInterviewModule,
    NotificationsModule,
    CreditsModule,
    JobsModule,
  ],
  controllers: [InterviewsController, PublicInterviewsController],
  providers: [
    InterviewsService,
    PlanGeneratorService,
    EvaluationQueueService,
    VisualSignalsService,
  ],
  // EvaluationQueueService is exported for the admin System page (queue
  // depth + requeue); the queue itself still lives and drains here.
  exports: [InterviewsService, EvaluationQueueService],
})
export class InterviewsModule {}
