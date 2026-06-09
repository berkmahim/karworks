import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { AuditModule } from '../audit/audit.module';
import { CreditsModule } from '../credits/credits.module';
import { CouponsService } from './coupons.service';
import { CouponsController } from './coupons.controller';
import { AdminCouponsController } from './admin-coupons.controller';

@Module({
  imports: [PrismaModule, CreditsModule, AuditModule],
  controllers: [CouponsController, AdminCouponsController],
  providers: [CouponsService],
})
export class CouponsModule {}
