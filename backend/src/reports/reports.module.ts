import { Module } from '@nestjs/common';
import { ReportsController } from './reports.controller';
import { CompositeService } from './composite.service';
import { SkillRadarHistoryService } from './skill-radar-history.service';
import { CodingInterviewModule } from '../coding-interview/coding-interview.module';
import { NotificationsModule } from '../notifications/notifications.module';

/**
 * Reports module. Imports CodingInterviewModule so the composite-report
 * service can pull live-coding scores into the global-overall average
 * alongside voice-interview evaluations. NotificationsModule lets the
 * composite service fan out a "career report ready" notification.
 */
@Module({
  imports: [CodingInterviewModule, NotificationsModule],
  controllers: [ReportsController],
  providers: [CompositeService, SkillRadarHistoryService],
})
export class ReportsModule {}
