import { AtsProvider } from '@prisma/client';
import { GreenhouseAdapter } from './greenhouse.adapter';
import { AtsCandidatePayload } from '../ats-provider-client.interface';

/** Builds a minimal `Response`-like object for the global.fetch mock. */
function mockResponse(status: number, body: unknown = {}): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: jest.fn().mockResolvedValue(body),
    text: jest.fn().mockResolvedValue(JSON.stringify(body)),
  } as unknown as Response;
}

/**
 * Pulls the url, headers, and parsed JSON body out of a recorded fetch call.
 * Localizes the unavoidable casts off jest's loosely-typed `mock.calls`.
 */
function callArgs(
  spy: jest.SpyInstance,
  index: number,
): {
  url: string;
  headers: Record<string, string>;
  body: Record<string, unknown>;
} {
  const call = spy.mock.calls[index] as [string, RequestInit];
  const [url, init] = call;
  const headers = (init.headers ?? {}) as Record<string, string>;
  const body =
    typeof init.body === 'string'
      ? (JSON.parse(init.body) as Record<string, unknown>)
      : {};
  return { url, headers, body };
}

const payload: AtsCandidatePayload = {
  sequentialInterviewId: 'flow-123',
  candidateEmail: 'jane.doe@example.com',
  jobTitle: 'Staff Engineer',
  overallScore: 82,
  flowStatus: 'COMPLETED',
  completedAt: new Date('2026-01-02T03:04:05.000Z'),
};

describe('GreenhouseAdapter', () => {
  let fetchSpy: jest.SpyInstance;

  beforeEach(() => {
    fetchSpy = jest.spyOn(global, 'fetch');
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('reports the GREENHOUSE provider', () => {
    const adapter = new GreenhouseAdapter({
      credentials: 'key',
      externalTenantId: null,
    });
    expect(adapter.provider).toBe(AtsProvider.GREENHOUSE);
  });

  describe('testConnection', () => {
    it('succeeds on a 200 and sends Basic auth derived from the API key', async () => {
      fetchSpy.mockResolvedValue(mockResponse(200, { 0: {} }));
      const adapter = new GreenhouseAdapter({
        credentials: 'secret-key',
        externalTenantId: null,
      });

      const result = await adapter.testConnection();

      expect(result.ok).toBe(true);
      expect(result.message).toMatch(/connected/i);

      const { url, headers } = callArgs(fetchSpy, 0);
      expect(url).toBe('https://harvest.greenhouse.io/v1/users?per_page=1');
      const expectedAuth = `Basic ${Buffer.from('secret-key:').toString('base64')}`;
      expect(headers.Authorization).toBe(expectedAuth);
    });

    it('returns ok:false with a 401 message on bad credentials', async () => {
      fetchSpy.mockResolvedValue(mockResponse(401));
      const adapter = new GreenhouseAdapter({
        credentials: 'bad',
        externalTenantId: null,
      });

      const result = await adapter.testConnection();

      expect(result.ok).toBe(false);
      expect(result.message).toMatch(/401/);
    });

    it('returns ok:false on an unexpected status', async () => {
      fetchSpy.mockResolvedValue(mockResponse(500));
      const adapter = new GreenhouseAdapter({
        credentials: 'key',
        externalTenantId: null,
      });

      const result = await adapter.testConnection();

      expect(result.ok).toBe(false);
      expect(result.message).toMatch(/500/);
    });

    it('catches network errors and returns ok:false', async () => {
      fetchSpy.mockRejectedValue(new Error('ECONNREFUSED'));
      const adapter = new GreenhouseAdapter({
        credentials: 'key',
        externalTenantId: null,
      });

      const result = await adapter.testConnection();

      expect(result.ok).toBe(false);
      expect(result.message).toMatch(/ECONNREFUSED/);
    });

    it('fails fast with no API key configured', async () => {
      const adapter = new GreenhouseAdapter({
        credentials: '   ',
        externalTenantId: null,
      });

      const result = await adapter.testConnection();

      expect(result.ok).toBe(false);
      expect(result.message).toMatch(/no greenhouse api key/i);
      expect(fetchSpy).not.toHaveBeenCalled();
    });
  });

  describe('pushCandidate', () => {
    it('creates a candidate and attaches a note when onBehalfOf is set (JSON creds)', async () => {
      fetchSpy
        .mockResolvedValueOnce(mockResponse(201, { id: 4242 })) // create candidate
        .mockResolvedValueOnce(mockResponse(200, { id: 9 })); // note

      const adapter = new GreenhouseAdapter({
        credentials: JSON.stringify({ apiKey: 'gh-key', onBehalfOf: '777' }),
        externalTenantId: null,
      });

      const result = await adapter.pushCandidate(payload);

      expect(result.ok).toBe(true);
      expect(result.externalId).toBe('4242');

      // First call: create candidate with derived name + email + On-Behalf-Of.
      const create = callArgs(fetchSpy, 0);
      expect(create.url).toBe('https://harvest.greenhouse.io/v1/candidates');
      expect(create.headers['On-Behalf-Of']).toBe('777');
      expect(create.body.first_name).toBe('Jane');
      expect(create.body.last_name).toBe('Doe');
      expect(create.body.email_addresses).toEqual([
        { value: 'jane.doe@example.com', type: 'personal' },
      ]);

      // Second call: note on the new candidate's activity feed.
      const note = callArgs(fetchSpy, 1);
      expect(note.url).toBe(
        'https://harvest.greenhouse.io/v1/candidates/4242/activity_feed/notes',
      );
      expect(note.body.user_id).toBe(777);
      expect(note.body.body).toContain('flow-123');
      expect(note.body.body).toContain('Staff Engineer');
      expect(note.body.body).toContain('82');
    });

    it('falls back to externalTenantId for onBehalfOf when a bare key is stored', async () => {
      fetchSpy
        .mockResolvedValueOnce(mockResponse(201, { id: 1 }))
        .mockResolvedValueOnce(mockResponse(200, {}));

      const adapter = new GreenhouseAdapter({
        credentials: 'bare-api-key',
        externalTenantId: '555',
      });

      const result = await adapter.pushCandidate(payload);

      expect(result.ok).toBe(true);
      const create = callArgs(fetchSpy, 0);
      expect(create.headers['On-Behalf-Of']).toBe('555');
    });

    it('refuses to push without an onBehalfOf user id', async () => {
      const adapter = new GreenhouseAdapter({
        credentials: 'bare-key',
        externalTenantId: null,
      });

      const result = await adapter.pushCandidate(payload);

      expect(result.ok).toBe(false);
      expect(result.externalId).toBeNull();
      expect(result.message).toMatch(/on-behalf-of/i);
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it('returns ok:false when the candidate create fails', async () => {
      fetchSpy.mockResolvedValue(mockResponse(422, { errors: ['bad'] }));
      const adapter = new GreenhouseAdapter({
        credentials: JSON.stringify({ apiKey: 'k', onBehalfOf: '1' }),
        externalTenantId: null,
      });

      const result = await adapter.pushCandidate(payload);

      expect(result.ok).toBe(false);
      expect(result.externalId).toBeNull();
      expect(result.message).toMatch(/422/);
    });

    it('still succeeds if the note attach throws (best-effort)', async () => {
      fetchSpy
        .mockResolvedValueOnce(mockResponse(201, { id: 7 }))
        .mockRejectedValueOnce(new Error('note boom'));

      const adapter = new GreenhouseAdapter({
        credentials: JSON.stringify({ apiKey: 'k', onBehalfOf: '1' }),
        externalTenantId: null,
      });

      const result = await adapter.pushCandidate(payload);

      expect(result.ok).toBe(true);
      expect(result.externalId).toBe('7');
    });

    it('derives a fallback last name from a single-token email local part', async () => {
      fetchSpy
        .mockResolvedValueOnce(mockResponse(201, { id: 3 }))
        .mockResolvedValueOnce(mockResponse(200, {}));

      const adapter = new GreenhouseAdapter({
        credentials: JSON.stringify({ apiKey: 'k', onBehalfOf: '1' }),
        externalTenantId: null,
      });

      await adapter.pushCandidate({ ...payload, candidateEmail: 'bob@x.com' });

      const create = callArgs(fetchSpy, 0);
      expect(create.body.first_name).toBe('Bob');
      expect(create.body.last_name).toBe('(via Karworks)');
    });
  });
});
