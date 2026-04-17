import { Module } from '@nestjs/common';
import { ReportsController } from './reports.controller';
import { CompositeService } from './composite.service';

@Module({
  controllers: [ReportsController],
  providers: [CompositeService],
})
export class ReportsModule {}
