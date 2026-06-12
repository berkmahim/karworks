import {
  BadRequestException,
  Body,
  Controller,
  Headers,
  HttpCode,
  InternalServerErrorException,
  Logger,
  Post,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { Request as ExpressRequest } from 'express';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { InterviewsService } from '../interviews/interviews.service';

/** Reject signatures whose timestamp is further than this from now. */
const DEFAULT_TOLERANCE_SECONDS = 30 * 60;

/**
 * Inbound webhook from ElevenLabs Conversational AI.
 *
 * **Why a webhook in addition to polling?**
 * The polling path in `ElevenlabsService.waitForFinalTranscript` works, but
 * it ties the candidate's "evaluating..." spinner to ElevenLabs's STT
 * processing time. The webhook lets ElevenLabs push us the moment the
 * transcript is final. Polling remains the fallback for dropped deliveries.
 *
 * **Signature scheme** — ElevenLabs signs with the Standard-Webhooks-style
 * header `ElevenLabs-Signature: t=<unix-seconds>,v0=<hex>` where
 * `v0 = HMAC-SHA256(secret, "<t>.<raw body>")`. We verify against the RAW
 * request bytes (never a re-serialisation), compare in constant time, and
 * reject timestamps outside ±`ELEVENLABS_WEBHOOK_TOLERANCE_SECONDS`
 * (default 30 min) so a captured delivery cannot be replayed later.
 *
 * **Configuration**
 *  - `ELEVENLABS_WEBHOOK_SECRET` — HMAC secret from the ElevenLabs dashboard
 *    (Conversational AI → Webhooks). When unset, the endpoint returns 401 so
 *    we never accept unauthenticated traffic.
 *  - Requires `NestFactory.create(AppModule, { rawBody: true })` (main.ts).
 *  - The frontend MUST pass `interview_id` as a dynamic_variable when it
 *    starts the session — that's how we map ElevenLabs's `conversation_id`
 *    back to our Interview row.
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
      'Verifies the t=,v0= HMAC signature over the raw body (with replay ' +
      'tolerance), extracts our `interview_id` from the payload’s ' +
      'dynamic_variables, and enqueues evaluation. Idempotent — a duplicate ' +
      'delivery for an already-queued/completed interview is a no-op.',
  })
  @ApiResponse({
    status: 200,
    description: 'Event accepted (whether or not we acted on it)',
  })
  @ApiResponse({ status: 401, description: 'Bad or missing HMAC signature' })
  @ApiResponse({ status: 400, description: 'Malformed event payload' })
  handleCompletion(
    @Headers('elevenlabs-signature') signature: string | undefined,
    @Req() req: RawBodyRequest<ExpressRequest>,
    @Body() body: ElevenlabsWebhookPayload,
  ): { ok: true } {
    this.verifySignature(signature, req.rawBody);

    if (body.type !== 'conversation.completed') {
      // Other event types are silently accepted so we don't 500 on
      // unrelated events ElevenLabs might add later.
      this.logger.debug(`Ignoring webhook event type ${body.type}`);
      return { ok: true };
    }

    const conversationId = body.data?.conversation_id;
    const dynVars = body.data?.dynamic_variables ?? {};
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
    // conversationId + marks the row QUEUED; the slow work happens on the
    // background worker, well within ElevenLabs' delivery timeout.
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
   * Dev-only "fire a synthetic webhook" endpoint. Signs the payload with the
   * configured secret in the same t=,v0= format the real delivery uses, then
   * routes it through `handleCompletion` — so a successful test here proves
   * the exact production receive path. Hard-gated outside production.
   */
  @Post('test')
  @HttpCode(200)
  @ApiOperation({
    summary:
      '[DEV ONLY] Fire a synthetic conversation.completed event for E2E testing',
    description:
      'Unavailable in production. Constructs a payload, signs it t=,v0= with ' +
      'the configured secret, and routes it through the real handler.',
  })
  @ApiResponse({ status: 200, description: 'Synthetic event processed' })
  @ApiResponse({ status: 401, description: 'Not available in production' })
  fireTestWebhook(
    @Body()
    seed: {
      interviewId: string;
      candidateId: string;
      conversationId: string;
    },
  ): { ok: true; processed: boolean } {
    if (process.env.NODE_ENV === 'production') {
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

    const secret = process.env.ELEVENLABS_WEBHOOK_SECRET;
    if (!secret) {
      throw new InternalServerErrorException(
        'ELEVENLABS_WEBHOOK_SECRET is not configured (required even for dev test)',
      );
    }

    const raw = Buffer.from(JSON.stringify(payload), 'utf8');
    const timestamp = Math.floor(Date.now() / 1000);
    const digest = createHmac('sha256', secret)
      .update(`${timestamp}.${raw.toString('utf8')}`)
      .digest('hex');

    this.handleCompletion(
      `t=${timestamp},v0=${digest}`,
      { rawBody: raw } as RawBodyRequest<ExpressRequest>,
      payload,
    );
    return { ok: true, processed: true };
  }

  /**
   * Verify an ElevenLabs `t=<ts>,v0=<hex>` signature over the raw bytes.
   * Throws 401 on any failure; never logs the signature or secret.
   */
  private verifySignature(
    signature: string | undefined,
    rawBody: Buffer | undefined,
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
    if (!rawBody || rawBody.length === 0) {
      // rawBody requires NestFactory.create(AppModule, { rawBody: true }).
      throw new UnauthorizedException('Raw request body unavailable');
    }

    let timestamp: string | null = null;
    let provided: string | null = null;
    for (const part of signature.split(',')) {
      const eq = part.indexOf('=');
      if (eq === -1) continue;
      const key = part.slice(0, eq).trim();
      const value = part.slice(eq + 1).trim();
      if (key === 't') timestamp = value;
      if (key === 'v0') provided = value;
    }
    if (!timestamp || !provided) {
      throw new UnauthorizedException(
        'Malformed signature header (expected t=<ts>,v0=<hex>)',
      );
    }

    const ts = Number(timestamp);
    if (!Number.isFinite(ts)) {
      throw new UnauthorizedException('Malformed signature timestamp');
    }
    const toleranceSeconds = Number(
      process.env.ELEVENLABS_WEBHOOK_TOLERANCE_SECONDS ??
        DEFAULT_TOLERANCE_SECONDS,
    );
    const ageSeconds = Math.abs(Date.now() / 1000 - ts);
    if (ageSeconds > toleranceSeconds) {
      // Replay protection: a captured delivery cannot be re-sent later.
      throw new UnauthorizedException('Signature timestamp outside tolerance');
    }

    const expected = createHmac('sha256', secret)
      .update(`${timestamp}.${rawBody.toString('utf8')}`)
      .digest('hex');

    const expectedBuf = Buffer.from(expected, 'hex');
    let providedBuf: Buffer;
    try {
      providedBuf = Buffer.from(provided, 'hex');
    } catch {
      throw new UnauthorizedException('Bad webhook signature');
    }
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
