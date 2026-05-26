import { Module } from '@nestjs/common';
import { EmailService } from './email.service';
import { JobExpirationEmailService } from './job-expiration-email.service';

@Module({
  providers: [EmailService, JobExpirationEmailService],
  exports: [EmailService],
})
export class EmailModule {}
