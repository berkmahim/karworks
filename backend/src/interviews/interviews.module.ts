import { Module } from '@nestjs/common';
import { InterviewsController } from './interviews.controller';
import { InterviewsService } from './interviews.service';

/**
 * InterviewsModule bundles the REST controller and service for interview
 * session lifecycle management.
 *
 * PrismaModule is global so no explicit import is needed here.
 */
@Module({
  controllers: [InterviewsController],
  providers: [InterviewsService],
  exports: [InterviewsService],
})
export class InterviewsModule {}
