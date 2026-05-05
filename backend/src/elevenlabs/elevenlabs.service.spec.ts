import { Test, TestingModule } from '@nestjs/testing';
import {
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { ElevenlabsService } from './elevenlabs.service';

// ---------------------------------------------------------------------------
// Mock global fetch
// ---------------------------------------------------------------------------

const mockFetch = jest.fn();
global.fetch = mockFetch as typeof global.fetch;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function mockOk(body: unknown) {
  return {
    ok: true,
    status: 200,
    json: jest.fn().mockResolvedValue(body),
    text: jest.fn().mockResolvedValue(JSON.stringify(body)),
  };
}

function mockError(status: number, body = 'error') {
  return {
    ok: false,
    status,
    json: jest.fn().mockResolvedValue({ error: body }),
    text: jest.fn().mockResolvedValue(body),
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('ElevenlabsService', () => {
  let service: ElevenlabsService;
  const ORIGINAL_ENV = process.env;

  beforeEach(async () => {
    process.env = { ...ORIGINAL_ENV, ELEVENLABS_API_KEY: 'test-xi-key' };

    const module: TestingModule = await Test.createTestingModule({
      providers: [ElevenlabsService],
    }).compile();

    service = module.get<ElevenlabsService>(ElevenlabsService);
    jest.clearAllMocks();
  });

  afterEach(() => {
    process.env = ORIGINAL_ENV;
  });

  // ── getSignedUrl ─────────────────────────────────────────────────────────

  describe('getSignedUrl', () => {
    it('returns the signed_url string on a successful API response', async () => {
      mockFetch.mockResolvedValue(
        mockOk({ signed_url: 'wss://signed.elevenlabs.io/session/abc123' }),
      );

      const result = await service.getSignedUrl('agent_test');

      expect(result).toBe('wss://signed.elevenlabs.io/session/abc123');
    });

    it('calls the correct ElevenLabs endpoint with the agentId', async () => {
      mockFetch.mockResolvedValue(
        mockOk({ signed_url: 'wss://signed.elevenlabs.io/session/xyz' }),
      );

      await service.getSignedUrl('agent_xyz');

      const calledUrl: string = (
        mockFetch.mock.calls[0] as [string, RequestInit]
      )[0];
      expect(calledUrl).toContain('get_signed_url');
      expect(calledUrl).toContain('agent_id=agent_xyz');
    });

    it('sends the xi-api-key header from the environment variable', async () => {
      mockFetch.mockResolvedValue(
        mockOk({ signed_url: 'wss://signed.elevenlabs.io/session/xyz' }),
      );

      await service.getSignedUrl('agent_test');

      const init = (mockFetch.mock.calls[0] as [string, RequestInit])[1];
      expect((init.headers as Record<string, string>)['xi-api-key']).toBe(
        'test-xi-key',
      );
    });

    it('URL-encodes special characters in agentId', async () => {
      mockFetch.mockResolvedValue(
        mockOk({ signed_url: 'wss://signed.elevenlabs.io/session/enc' }),
      );

      await service.getSignedUrl('agent with spaces');

      const calledUrl: string = (
        mockFetch.mock.calls[0] as [string, RequestInit]
      )[0];
      expect(calledUrl).toContain('agent_id=agent%20with%20spaces');
    });

    it('throws InternalServerErrorException when ElevenLabs returns 4xx', async () => {
      mockFetch.mockResolvedValue(mockError(401, 'Unauthorized'));

      await expect(service.getSignedUrl('agent_test')).rejects.toThrow(
        InternalServerErrorException,
      );
    });

    it('throws InternalServerErrorException when ElevenLabs returns 500', async () => {
      mockFetch.mockResolvedValue(mockError(500, 'Server error'));

      await expect(service.getSignedUrl('agent_test')).rejects.toThrow(
        InternalServerErrorException,
      );
    });

    it('throws InternalServerErrorException on network-level fetch failure', async () => {
      mockFetch.mockRejectedValue(new Error('ECONNREFUSED'));

      await expect(service.getSignedUrl('agent_test')).rejects.toThrow(
        InternalServerErrorException,
      );
    });

    it('throws InternalServerErrorException when ELEVENLABS_API_KEY is missing', async () => {
      delete process.env.ELEVENLABS_API_KEY;

      await expect(service.getSignedUrl('agent_test')).rejects.toThrow(
        InternalServerErrorException,
      );
      // Should not even attempt the network call
      expect(mockFetch).not.toHaveBeenCalled();
    });
  });

  // ── getConversationTranscript ────────────────────────────────────────────

  describe('getConversationTranscript', () => {
    const CONVERSATION_ID = 'conv_01h8z0mfw6ekpv1q4p7q8xg3k9';
    const SAMPLE_SUMMARY = {
      conversation_id: CONVERSATION_ID,
      agent_id: 'agent_test',
      status: 'ended',
      transcript: [
        { role: 'agent', message: 'Hello there', time_in_call_secs: 0 },
        {
          role: 'user',
          message: 'Hi, thanks for having me',
          time_in_call_secs: 2,
        },
      ],
    };

    it('returns the conversation payload on a successful API response', async () => {
      mockFetch.mockResolvedValue(mockOk(SAMPLE_SUMMARY));

      const result = await service.getConversationTranscript(CONVERSATION_ID);

      expect(result.conversation_id).toBe(CONVERSATION_ID);
      expect(result.transcript).toHaveLength(2);
    });

    it('calls the conversations endpoint with the id URL-encoded', async () => {
      mockFetch.mockResolvedValue(mockOk(SAMPLE_SUMMARY));

      await service.getConversationTranscript('id/with/slashes');

      const calledUrl: string = (
        mockFetch.mock.calls[0] as [string, RequestInit]
      )[0];
      expect(calledUrl).toContain('/conversations/');
      expect(calledUrl).toContain('id%2Fwith%2Fslashes');
    });

    it('sends the xi-api-key header from the environment variable', async () => {
      mockFetch.mockResolvedValue(mockOk(SAMPLE_SUMMARY));

      await service.getConversationTranscript(CONVERSATION_ID);

      const init = (mockFetch.mock.calls[0] as [string, RequestInit])[1];
      expect((init.headers as Record<string, string>)['xi-api-key']).toBe(
        'test-xi-key',
      );
    });

    it('throws NotFoundException when the conversation does not exist (404)', async () => {
      mockFetch.mockResolvedValue(mockError(404, 'Not Found'));

      await expect(
        service.getConversationTranscript('conv_missing'),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws InternalServerErrorException on 500', async () => {
      mockFetch.mockResolvedValue(mockError(500, 'Server error'));

      await expect(
        service.getConversationTranscript(CONVERSATION_ID),
      ).rejects.toThrow(InternalServerErrorException);
    });

    it('throws InternalServerErrorException on network failure', async () => {
      mockFetch.mockRejectedValue(new Error('ECONNRESET'));

      await expect(
        service.getConversationTranscript(CONVERSATION_ID),
      ).rejects.toThrow(InternalServerErrorException);
    });

    it('throws InternalServerErrorException when API key is missing', async () => {
      delete process.env.ELEVENLABS_API_KEY;

      await expect(
        service.getConversationTranscript(CONVERSATION_ID),
      ).rejects.toThrow(InternalServerErrorException);
      expect(mockFetch).not.toHaveBeenCalled();
    });
  });

  // ── waitForFinalTranscript ───────────────────────────────────────────────
  //
  // The polling logic is what fixes the silent zero-score bug — these tests
  // pin down the contract: it returns ONLY when ElevenLabs reports a final
  // status AND the transcript is non-empty, throws on a failed status, and
  // throws (rather than returning empty) when the budget runs out.

  describe('waitForFinalTranscript', () => {
    const CONVERSATION_ID = 'conv_01h8z0mfw6ekpv1q4p7q8xg3k9';

    function makeSummary(
      status: string,
      messages: { role: string; message: string }[] = [],
    ) {
      return {
        conversation_id: CONVERSATION_ID,
        agent_id: 'agent_test',
        status,
        transcript: messages.map((m, i) => ({
          ...m,
          time_in_call_secs: i,
        })),
      };
    }

    // Make polling instantaneous so the suite stays fast — and limit retries
    // so the timeout test doesn't have to mock 45 fetches.
    beforeEach(() => {
      process.env.ELEVENLABS_TRANSCRIPT_POLL_INTERVAL_MS = '1';
      process.env.ELEVENLABS_TRANSCRIPT_POLL_MAX_ATTEMPTS = '5';
    });

    afterEach(() => {
      delete process.env.ELEVENLABS_TRANSCRIPT_POLL_INTERVAL_MS;
      delete process.env.ELEVENLABS_TRANSCRIPT_POLL_MAX_ATTEMPTS;
    });

    it('returns the payload immediately when status is final and transcript non-empty', async () => {
      const summary = makeSummary('done', [
        { role: 'agent', message: 'Hi' },
        { role: 'user', message: 'Hello' },
      ]);
      mockFetch.mockResolvedValueOnce(mockOk(summary));

      const result = await service.waitForFinalTranscript(CONVERSATION_ID);

      expect(result).toEqual(summary);
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });

    it('keeps polling while the status is still "processing", returns once finalised', async () => {
      const inProgress = makeSummary('processing');
      const ready = makeSummary('ended', [
        { role: 'agent', message: 'Hi' },
        { role: 'user', message: 'Hello' },
      ]);
      mockFetch
        .mockResolvedValueOnce(mockOk(inProgress))
        .mockResolvedValueOnce(mockOk(inProgress))
        .mockResolvedValueOnce(mockOk(ready));

      const result = await service.waitForFinalTranscript(CONVERSATION_ID);

      expect(result).toEqual(ready);
      expect(mockFetch).toHaveBeenCalledTimes(3);
    });

    it('keeps polling when status is final but transcript is still empty', async () => {
      // ElevenLabs sometimes flips status before the transcript array is
      // populated — we must NOT return an empty transcript or the evaluator
      // will score it 0.
      const finalButEmpty = makeSummary('done', []);
      const ready = makeSummary('done', [
        { role: 'user', message: 'I am here' },
      ]);
      mockFetch
        .mockResolvedValueOnce(mockOk(finalButEmpty))
        .mockResolvedValueOnce(mockOk(ready));

      const result = await service.waitForFinalTranscript(CONVERSATION_ID);

      expect(result).toEqual(ready);
      expect(mockFetch).toHaveBeenCalledTimes(2);
    });

    it('throws InternalServerErrorException when ElevenLabs reports a failed status', async () => {
      mockFetch.mockResolvedValueOnce(mockOk(makeSummary('failed')));

      await expect(
        service.waitForFinalTranscript(CONVERSATION_ID),
      ).rejects.toThrow(InternalServerErrorException);
      // We don't keep polling once a terminal-failure status is seen.
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });

    it('throws InternalServerErrorException when the polling budget runs out', async () => {
      // 5 attempts, all "processing", never ready.
      mockFetch.mockResolvedValue(mockOk(makeSummary('processing')));

      await expect(
        service.waitForFinalTranscript(CONVERSATION_ID),
      ).rejects.toThrow(InternalServerErrorException);
      expect(mockFetch).toHaveBeenCalledTimes(5);
    });

    it('tolerates an early 404 (conversation row not propagated yet) and retries', async () => {
      // First call 404s (conversation not in ElevenLabs DB yet), second
      // succeeds. The polling loop should swallow the 404 and keep going.
      mockFetch
        .mockResolvedValueOnce(mockError(404, 'Not Found'))
        .mockResolvedValueOnce(
          mockOk(
            makeSummary('done', [{ role: 'user', message: 'Hello' }]),
          ),
        );

      const result = await service.waitForFinalTranscript(CONVERSATION_ID);

      expect(result.transcript).toHaveLength(1);
      expect(mockFetch).toHaveBeenCalledTimes(2);
    });
  });
});
