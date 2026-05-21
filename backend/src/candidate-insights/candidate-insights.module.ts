import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { CandidateInsightsController } from './candidate-insights.controller';
import { CandidateInsightsService } from './candidate-insights.service';

@Module({
  imports: [PrismaModule],
  controllers: [CandidateInsightsController],
  providers: [CandidateInsightsService],
})
export class CandidateInsightsModule {}
