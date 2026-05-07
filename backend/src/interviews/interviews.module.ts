import { Module } from '@nestjs/common';
import { InterviewsController } from './interviews.controller';
import { PublicInterviewsController } from './public-interviews.controller';
import { InterviewsService } from './interviews.service';
import { PlanGeneratorService } from './plan-generator.service';
import { ElevenlabsModule } from '../elevenlabs/elevenlabs.module';

/**
 * InterviewsModule bundles the REST controller and service for interview
 * session lifecycle management, including the Deep Evaluation pipeline
 * and the per-session dynamic plan generator.
 *
 * PrismaModule is global so no explicit import is needed here.
 * ElevenlabsModule is imported so InterviewsService can fetch transcripts.
 */
@Module({
  imports: [ElevenlabsModule],
  controllers: [InterviewsController, PublicInterviewsController],
  providers: [InterviewsService, PlanGeneratorService],
  exports: [InterviewsService],
})
export class InterviewsModule {}
