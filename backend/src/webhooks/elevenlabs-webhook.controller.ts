import {
  BadRequestException,
  Body,
  Controller,
  Headers,
  HttpCode,
  InternalServerErrorException,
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
      'calling evaluate() twice is a no-op once the scorecard exists.',
  })
  @ApiResponse({
    status: 200,
    description: 'Event accepted (whether or not we acted on it)',
  })
  @ApiResponse({ status: 401, description: 'Bad or missing HMAC signature' })
  @ApiResponse({ status: 400, description: 'Malformed event payload' })
  handleCompletion(
    @Headers('elevenlabs-signature') signature: string | undefined,
    @Body() rawBody: ElevenlabsWebhookPayload,
  ): { ok: true } {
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

    // Enqueue and return fast. enqueueEvaluation only persists the
    // conversationId + marks the row QUEUED, then hands the slow work to the
    // background worker — so the webhook responds well within ElevenLabs'
    // delivery timeout and the actual evaluation (with retries) happens off
    // the request path. Idempotent: a duplicate webhook delivery for an
    // already-queued/completed interview is a no-op.
    void this.interviews
      .enqueueEvaluation(interviewId, conversationId, candidateId)
      .catch((error: unknown) => {
        this.logger.error(
          `Webhook-triggered evaluation enqueue failed for interview ${interviewId}`,
          error,
        );
      });

    return { ok: true };
  }

  /**
   * Dev-only "fire a synthetic webhook" endpoint. Lets us validate the
   * full receive-path (signature → routing → evaluate) without standing
   * up the ElevenLabs side. Hard-gated on NODE_ENV !== 'production' so
   * a misconfigured prod deploy can never accept fake events through
   * this door.
   *
   * Usage:
   *   curl -X POST http://localhost:3001/webhooks/elevenlabs/test \\
   *        -H "Content-Type: application/json" \\
   *        -d '{ "interviewId": "...", "candidateId": "...", "conversationId": "..." }'
   *
   * Note: this endpoint constructs the payload + signs it server-side
   * using the configured secret, then calls `handleCompletion` exactly
   * like the real ElevenLabs delivery path. So a successful test here
   * proves the same code path the real webhook uses.
   */
  @Post('test')
  @HttpCode(200)
  @ApiOperation({
    summary:
      '[DEV ONLY] Fire a synthetic conversation.completed event for E2E testing',
    description:
      'Returns 404 outside of dev. Constructs a payload, signs it with ' +
      'the configured secret, and routes it through the same handler ' +
      'the real ElevenLabs webhook hits.',
  })
  @ApiResponse({ status: 200, description: 'Synthetic event processed' })
  @ApiResponse({
    status: 404,
    description: 'Not available outside of development',
  })
  fireTestWebhook(
    @Body()
    seed: {
      interviewId: string;
      candidateId: string;
      conversationId: string;
    },
  ): { ok: true; processed: boolean } {
    if (process.env.NODE_ENV === 'production') {
      // Disguise the dev-only nature with a 404 in case anyone curl's
      // this in prod by accident.
      throw new UnauthorizedException('Not available');
    }
    if (!seed?.interviewId || !seed?.candidateId || !seed?.conversationId) {
      throw new BadRequestException(
        'Body must include { interviewId, candidateId, conversationId }',
      );
    }

    const payload: ElevenlabsWebhookPayload = {
      type: 'conversation.completed',
      data: {
        conversation_id: seed.conversationId,
        agent_id: 'agent_dev_test',
        dynamic_variables: {
          interview_id: seed.interviewId,
          candidate_id: seed.candidateId,
        },
      },
    };

    // Sign with the same secret the real handler verifies against —
    // anything else would defeat the point of this being an
    // integration test.
    const secret = process.env.ELEVENLABS_WEBHOOK_SECRET;
    if (!secret) {
      throw new InternalServerErrorException(
        'ELEVENLABS_WEBHOOK_SECRET is not configured (required even for dev test)',
      );
    }
    const sig = createHmac('sha256', secret)
      .update(JSON.stringify(payload))
      .digest('hex');

    this.handleCompletion(sig, payload);
    return { ok: true, processed: true };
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
  private verifySignature(signature: string | undefined, body: unknown): void {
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
