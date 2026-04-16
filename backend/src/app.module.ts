import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { UsersModule } from './users/users.module';
import { InterviewsModule } from './interviews/interviews.module';
import { ElevenlabsModule } from './elevenlabs/elevenlabs.module';

@Module({
  imports: [PrismaModule, UsersModule, InterviewsModule, ElevenlabsModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
