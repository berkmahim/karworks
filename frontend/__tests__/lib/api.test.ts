import { fetchUserProfile } from '@/lib/api';
import type { UserProfile } from '@/lib/api';

// ---------------------------------------------------------------------------
// Mock the global fetch
// ---------------------------------------------------------------------------

const mockFetch = jest.fn();
global.fetch = mockFetch;

function makeMockProfile(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    id: 'user_abc123',
    email: 'test@example.com',
    role: 'CANDIDATE',
    bio: null,
    targetRole: null,
    techStack: [],
    experienceLevel: null,
    githubUrl: null,
    resumeUrl: null,
    interviewLanguage: 'English',
    interviewType: 'Technical',
    education: [],
    experiences: [],
    projects: [],
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

afterEach(() => {
  jest.clearAllMocks();
});

// ---------------------------------------------------------------------------
// fetchUserProfile
// ---------------------------------------------------------------------------

describe('fetchUserProfile', () => {
  it('returns a UserProfile on a 200 response', async () => {
    const profile = makeMockProfile({ targetRole: 'Senior Engineer' });
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => profile,
    });

    const result = await fetchUserProfile('user_abc123', 'mock-token');

    expect(result).toEqual(profile);
    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining('/users/user_abc123'),
      expect.objectContaining({
        headers: { Authorization: 'Bearer mock-token' },
      }),
    );
  });

  it('returns null when the response is not ok (e.g. 404)', async () => {
    mockFetch.mockResolvedValue({ ok: false, status: 404 });

    const result = await fetchUserProfile('user_missing', 'mock-token');

    expect(result).toBeNull();
  });

  it('returns null when the response is 401 Unauthorized', async () => {
    mockFetch.mockResolvedValue({ ok: false, status: 401 });

    const result = await fetchUserProfile('user_abc123', 'bad-token');

    expect(result).toBeNull();
  });

  it('returns null when fetch throws a network error', async () => {
    mockFetch.mockRejectedValue(new Error('Network unreachable'));

    const result = await fetchUserProfile('user_abc123', 'mock-token');

    expect(result).toBeNull();
  });

  it('includes cache: no-store in the request options', async () => {
    const profile = makeMockProfile();
    mockFetch.mockResolvedValue({ ok: true, json: async () => profile });

    await fetchUserProfile('user_abc123', 'mock-token');

    expect(mockFetch).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ cache: 'no-store' }),
    );
  });

  it('constructs the correct URL with the userId', async () => {
    mockFetch.mockResolvedValue({ ok: true, json: async () => makeMockProfile() });

    await fetchUserProfile('user_xyz987', 'mock-token');

    const calledUrl: string = mockFetch.mock.calls[0][0] as string;
    expect(calledUrl).toMatch(/\/users\/user_xyz987$/);
  });
});
