import { Module } from '@nestjs/common';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { GeminiAnalysisService } from './gemini-analysis.service';

@Module({
  controllers: [UsersController],
  providers: [UsersService, GeminiAnalysisService],
})
export class UsersModule {}
