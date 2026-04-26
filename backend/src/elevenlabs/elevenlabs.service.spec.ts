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
});
