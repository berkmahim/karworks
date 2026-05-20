import { Module } from '@nestjs/common';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { GeminiAnalysisService } from './gemini-analysis.service';

@Module({
  controllers: [UsersController],
  providers: [UsersService, GeminiAnalysisService],
  // Exported so the Clerk webhook controller (WebhooksModule) can sync
  // the User table on user.created / user.updated / user.deleted.
  exports: [UsersService],
})
export class UsersModule {}
