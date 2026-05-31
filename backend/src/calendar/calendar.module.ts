import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { PrismaModule } from '../prisma/prisma.module';
import {
  CalendarCallbackController,
  CalendarController,
} from './calendar.controller';
import { CalendarConnectionService } from './calendar-connection.service';

/** Calendar OAuth connections and recruiter schedule mirroring. */
@Module({
  imports: [PrismaModule, AuditModule],
  controllers: [CalendarController, CalendarCallbackController],
  providers: [CalendarConnectionService],
  exports: [CalendarConnectionService],
})
export class CalendarModule {}
