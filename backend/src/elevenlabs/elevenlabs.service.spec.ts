import { Test, TestingModule } from '@nestjs/testing';
import { InternalServerErrorException } from '@nestjs/common';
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

      const calledUrl: string = (mockFetch.mock.calls[0] as [string, RequestInit])[0];
      expect(calledUrl).toContain('get_signed_url');
      expect(calledUrl).toContain('agent_id=agent_xyz');
    });

    it('sends the xi-api-key header from the environment variable', async () => {
      mockFetch.mockResolvedValue(
        mockOk({ signed_url: 'wss://signed.elevenlabs.io/session/xyz' }),
      );

      await service.getSignedUrl('agent_test');

      const init = (mockFetch.mock.calls[0] as [string, RequestInit])[1];
      expect((init.headers as Record<string, string>)['xi-api-key']).toBe('test-xi-key');
    });

    it('URL-encodes special characters in agentId', async () => {
      mockFetch.mockResolvedValue(
        mockOk({ signed_url: 'wss://signed.elevenlabs.io/session/enc' }),
      );

      await service.getSignedUrl('agent with spaces');

      const calledUrl: string = (mockFetch.mock.calls[0] as [string, RequestInit])[0];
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
});
