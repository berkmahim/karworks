import { Module } from '@nestjs/common';
import { InterviewsModule } from '../interviews/interviews.module';
import { ElevenlabsWebhookController } from './elevenlabs-webhook.controller';

/**
 * Inbound webhooks module — currently only ElevenLabs. Public (no Clerk
 * guard) because callers are external services; per-route signature
 * verification handles authentication.
 */
@Module({
  imports: [InterviewsModule],
  controllers: [ElevenlabsWebhookController],
})
export class WebhooksModule {}
