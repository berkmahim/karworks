import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { UsersModule } from './users/users.module';
import { InterviewsModule } from './interviews/interviews.module';
import { ElevenlabsModule } from './elevenlabs/elevenlabs.module';
import { ReportsModule } from './reports/reports.module';

@Module({
  imports: [PrismaModule, UsersModule, InterviewsModule, ElevenlabsModule, ReportsModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
