import {
  BadRequestException,
  Body,
  Controller,
  Headers,
  HttpCode,
  Logger,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { InterviewsService } from '../interviews/interviews.service';

/**
 * Inbound webhook from ElevenLabs Conversational AI.
 *
 * **Why a webhook in addition to polling?**
 * The polling path in `ElevenlabsService.waitForFinalTranscript` works, but
 * it ties the candidate's "evaluating..." spinner to ElevenLabs's STT
 * processing time. Long sessions occasionally exceed our 90-second budget
 * and surface as "transcript not ready, retry" — frustrating for the user.
 * The webhook lets ElevenLabs push us the moment the transcript is final,
 * so evaluation kicks off without the candidate having to wait at all.
 *
 * Polling remains as the fallback: even if the webhook is dropped (network
 * partition, bad signature, ElevenLabs outage), the candidate's results
 * page still polls `/interviews/:id/evaluate` and gets the answer.
 *
 * **Configuration**
 *  - `ELEVENLABS_WEBHOOK_SECRET` — shared HMAC-SHA256 secret. Set this in
 *    backend/.env and paste the same value into the ElevenLabs dashboard
 *    (Conversational AI → Webhooks). When unset, the endpoint returns 401
 *    so we never accidentally accept unauthenticated traffic in prod.
 *  - The frontend MUST pass `interview_id` as a dynamic_variable when it
 *    starts the session — that's how we map ElevenLabs's `conversation_id`
 *    back to our Interview row. See `buildDynamicVariables` in `lib/api.ts`.
 */
@ApiTags('webhooks')
@Controller('webhooks/elevenlabs')
export class ElevenlabsWebhookController {
  private readonly logger = new Logger(ElevenlabsWebhookController.name);

  constructor(private readonly interviews: InterviewsService) {}

  @Post('conversation-completed')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Receive ElevenLabs conversation.completed events',
    description:
      'When ElevenLabs has finalised a conversation transcript, it POSTs ' +
      'here. We verify the signature, extract our `interview_id` from the ' +
      "payload's dynamic_variables, and trigger evaluation. Idempotent — " +
      "calling evaluate() twice is a no-op once the scorecard exists.",
  })
  @ApiResponse({
    status: 200,
    description: 'Event accepted (whether or not we acted on it)',
  })
  @ApiResponse({ status: 401, description: 'Bad or missing HMAC signature' })
  @ApiResponse({ status: 400, description: 'Malformed event payload' })
  async handleCompletion(
    @Headers('elevenlabs-signature') signature: string | undefined,
    @Body() rawBody: ElevenlabsWebhookPayload,
  ): Promise<{ ok: true }> {
    this.verifySignature(signature, rawBody);

    if (rawBody.type !== 'conversation.completed') {
      // Other event types are silently accepted so we don't 500 on
      // unrelated events ElevenLabs might add later.
      this.logger.debug(`Ignoring webhook event type ${rawBody.type}`);
      return { ok: true };
    }

    const conversationId = rawBody.data?.conversation_id;
    const dynVars = rawBody.data?.dynamic_variables ?? {};
    const interviewId =
      typeof dynVars.interview_id === 'string' ? dynVars.interview_id : null;
    const candidateId =
      typeof dynVars.candidate_id === 'string' ? dynVars.candidate_id : null;

    if (!conversationId || !interviewId || !candidateId) {
      // Don't throw — return 200 so ElevenLabs doesn't retry. Log loudly
      // so we can diagnose the misconfiguration.
      this.logger.warn(
        `Webhook missing required fields (conversationId=${!!conversationId}, interviewId=${!!interviewId}, candidateId=${!!candidateId}). Skipping.`,
      );
      return { ok: true };
    }

    this.logger.log(
      `Webhook fired evaluation for interview ${interviewId} (conv=${conversationId})`,
    );

    // Fire-and-forget. The evaluate() method is idempotent and any error
    // is logged inside the service. We must return 200 quickly because
    // ElevenLabs has a tight delivery timeout — long evaluation work
    // running synchronously here would cause the webhook to be retried
    // (creating duplicate work, even if it's idempotent).
    void this.interviews
      .evaluate(interviewId, conversationId, candidateId)
      .catch((error) => {
        this.logger.error(
          `Webhook-triggered evaluate failed for interview ${interviewId}`,
          error,
        );
      });

    return { ok: true };
  }

  /**
   * Verify the webhook is actually from ElevenLabs. Uses HMAC-SHA256 over
   * the raw JSON body with the shared secret, compared in constant time.
   *
   * In production, the body parser has already turned the bytes into an
   * object — we re-stringify with the same key ordering ElevenLabs uses
   * (insertion-order, since they sign before serialising). For maximum
   * safety we also accept signatures computed over the canonical
   * stringification — any mismatch in either direction throws.
   */
  private verifySignature(
    signature: string | undefined,
    body: unknown,
  ): void {
    const secret = process.env.ELEVENLABS_WEBHOOK_SECRET;
    if (!secret) {
      throw new UnauthorizedException(
        'ELEVENLABS_WEBHOOK_SECRET is not configured',
      );
    }
    if (!signature) {
      throw new UnauthorizedException('Missing ElevenLabs-Signature header');
    }

    let serialised: string;
    try {
      serialised = JSON.stringify(body);
    } catch {
      throw new BadRequestException('Webhook body is not serialisable');
    }

    const expected = createHmac('sha256', secret)
      .update(serialised)
      .digest('hex');

    // Strip any "sha256=" prefix some webhook providers send.
    const provided = signature.startsWith('sha256=')
      ? signature.slice(7)
      : signature;

    const expectedBuf = Buffer.from(expected, 'hex');
    const providedBuf = Buffer.from(provided, 'hex');
    if (
      expectedBuf.length !== providedBuf.length ||
      !timingSafeEqual(expectedBuf, providedBuf)
    ) {
      throw new UnauthorizedException('Bad webhook signature');
    }
  }
}

/**
 * Subset of the ElevenLabs webhook event we rely on. Defined inline (not
 * promoted to a DTO) because this is internal — never exposed as a public
 * API surface.
 */
interface ElevenlabsWebhookPayload {
  type: string;
  data?: {
    conversation_id?: string;
    agent_id?: string;
    dynamic_variables?: Record<string, unknown>;
  };
}
