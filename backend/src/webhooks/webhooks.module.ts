import { Module } from '@nestjs/common';
import { InterviewsModule } from '../interviews/interviews.module';
import { UsersModule } from '../users/users.module';
import { OrgModule } from '../org/org.module';
import { ElevenlabsWebhookController } from './elevenlabs-webhook.controller';
import { ClerkWebhookController } from './clerk-webhook.controller';

/**
 * Inbound webhooks module — ElevenLabs (conversation transcripts) and
 * Clerk (user lifecycle sync). Public (no Clerk guard) because callers
 * are external services; per-route signature verification handles
 * authentication.
 */
@Module({
  imports: [InterviewsModule, UsersModule, OrgModule],
  controllers: [ElevenlabsWebhookController, ClerkWebhookController],
})
export class WebhooksModule {}
