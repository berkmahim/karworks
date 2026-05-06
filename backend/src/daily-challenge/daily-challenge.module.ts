import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { InterviewsModule } from '../interviews/interviews.module';
import { DailyChallengeService } from './daily-challenge.service';
import { DailyChallengeController } from './daily-challenge.controller';

/**
 * Wires the Daily Challenge feature. Depends on `InterviewsModule` only for
 * the canonical `toResponseDto` mapper — no circular dependency because we
 * never import this module back into Interviews.
 */
@Module({
  imports: [PrismaModule, InterviewsModule],
  providers: [DailyChallengeService],
  controllers: [DailyChallengeController],
})
export class DailyChallengeModule {}
