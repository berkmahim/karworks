import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { CreditsService } from './credits.service';
import { CreditsController } from './credits.controller';

/**
 * Credit wallet module. Exports CreditsService so feature modules (interviews,
 * users, coding, recruiter copilot) can charge actions, and the coupons module
 * can grant credits on redemption.
 */
@Module({
  imports: [PrismaModule],
  controllers: [CreditsController],
  providers: [CreditsService],
  exports: [CreditsService],
})
export class CreditsModule {}
