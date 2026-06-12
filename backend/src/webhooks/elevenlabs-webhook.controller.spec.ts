import { UnauthorizedException } from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request as ExpressRequest } from 'express';
import { createHmac } from 'node:crypto';
import { ElevenlabsWebhookController } from './elevenlabs-webhook.controller';
import { InterviewsService } from '../interviews/interviews.service';

const SECRET = 'unit-test-webhook-secret';

function signedRequest(payload: object, options: { ageSeconds?: number } = {}) {
  const raw = Buffer.from(JSON.stringify(payload), 'utf8');
  const timestamp =
    Math.floor(Date.now() / 1000) - Math.floor(options.ageSeconds ?? 0);
  const digest = createHmac('sha256', SECRET)
    .update(`${timestamp}.${raw.toString('utf8')}`)
    .digest('hex');
  return {
    header: `t=${timestamp},v0=${digest}`,
    req: { rawBody: raw } as RawBodyRequest<ExpressRequest>,
    payload,
  };
}

const completedPayload = {
  type: 'conversation.completed',
  data: {
    conversation_id: 'conv_1',
    agent_id: 'agent_1',
    dynamic_variables: { interview_id: 'iv_1', candidate_id: 'user_1' },
  },
};

describe('ElevenlabsWebhookController', () => {
  let controller: ElevenlabsWebhookController;
  const interviews = {
    enqueueEvaluation: jest.fn().mockResolvedValue(undefined),
  };
  const ORIGINAL_ENV = { ...process.env };

  beforeEach(() => {
    process.env.ELEVENLABS_WEBHOOK_SECRET = SECRET;
    delete process.env.ELEVENLABS_WEBHOOK_TOLERANCE_SECONDS;
    controller = new ElevenlabsWebhookController(
      interviews as unknown as InterviewsService,
    );
    interviews.enqueueEvaluation.mockClear();
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  it('accepts a correctly signed t=,v0= delivery and enqueues evaluation', () => {
    const { header, req, payload } = signedRequest(completedPayload);

    const result = controller.handleCompletion(header, req, payload as never);

    expect(result).toEqual({ ok: true });
    expect(interviews.enqueueEvaluation).toHaveBeenCalledWith(
      'iv_1',
      'conv_1',
      'user_1',
    );
  });

  it('rejects a tampered body', () => {
    const { header, payload } = signedRequest(completedPayload);
    const tampered = {
      rawBody: Buffer.from(
        JSON.stringify({ ...completedPayload, type: 'evil' }),
        'utf8',
      ),
    } as RawBodyRequest<ExpressRequest>;

    expect(() =>
      controller.handleCompletion(header, tampered, payload as never),
    ).toThrow(UnauthorizedException);
    expect(interviews.enqueueEvaluation).not.toHaveBeenCalled();
  });

  it('rejects a replayed delivery outside the timestamp tolerance', () => {
    const { header, req, payload } = signedRequest(completedPayload, {
      ageSeconds: 31 * 60,
    });

    expect(() =>
      controller.handleCompletion(header, req, payload as never),
    ).toThrow(UnauthorizedException);
  });

  it('rejects when the header is missing or malformed', () => {
    const { req, payload } = signedRequest(completedPayload);

    expect(() =>
      controller.handleCompletion(undefined, req, payload as never),
    ).toThrow(UnauthorizedException);
    expect(() =>
      controller.handleCompletion('not-a-signature', req, payload as never),
    ).toThrow(UnauthorizedException);
  });

  it('rejects when the secret is not configured', () => {
    delete process.env.ELEVENLABS_WEBHOOK_SECRET;
    const { header, req, payload } = signedRequest(completedPayload);

    expect(() =>
      controller.handleCompletion(header, req, payload as never),
    ).toThrow(UnauthorizedException);
  });

  it('accepts but ignores other event types', () => {
    const other = { type: 'conversation.started', data: {} };
    const { header, req, payload } = signedRequest(other);

    const result = controller.handleCompletion(header, req, payload as never);

    expect(result).toEqual({ ok: true });
    expect(interviews.enqueueEvaluation).not.toHaveBeenCalled();
  });

  it('returns 200 without enqueueing when dynamic variables are missing', () => {
    const incomplete = {
      type: 'conversation.completed',
      data: { conversation_id: 'conv_1', dynamic_variables: {} },
    };
    const { header, req, payload } = signedRequest(incomplete);

    const result = controller.handleCompletion(header, req, payload as never);

    expect(result).toEqual({ ok: true });
    expect(interviews.enqueueEvaluation).not.toHaveBeenCalled();
  });

  describe('fireTestWebhook (dev only)', () => {
    it('signs and routes through the real verification path', () => {
      const result = controller.fireTestWebhook({
        interviewId: 'iv_9',
        candidateId: 'user_9',
        conversationId: 'conv_9',
      });

      expect(result).toEqual({ ok: true, processed: true });
      expect(interviews.enqueueEvaluation).toHaveBeenCalledWith(
        'iv_9',
        'conv_9',
        'user_9',
      );
    });

    it('is unavailable in production', () => {
      process.env.NODE_ENV = 'production';
      expect(() =>
        controller.fireTestWebhook({
          interviewId: 'iv_9',
          candidateId: 'user_9',
          conversationId: 'conv_9',
        }),
      ).toThrow(UnauthorizedException);
    });
  });
});
