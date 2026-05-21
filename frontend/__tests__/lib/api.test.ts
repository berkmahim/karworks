import {
  fetchUserProfile,
  fetchCvAnalysis,
  buildDynamicVariables,
  fetchCalibration,
  fetchLearningPlan,
  fetchBenchmarks,
  fetchPortfolioPreview,
  fetchReplayInsights,
} from '@/lib/api';
import type { UserProfile, CvAnalysis } from '@/lib/api';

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

// ---------------------------------------------------------------------------
// fetchCvAnalysis
// ---------------------------------------------------------------------------

function makeMockCvAnalysis(overrides: Partial<CvAnalysis> = {}): CvAnalysis {
  return {
    id: 'ana_1',
    userId: 'user_abc123',
    overallScore: 78,
    strengths: ['Strong backend footprint'],
    weaknesses: ['Thin system-design signal'],
    growthAreas: ['Distributed systems'],
    projectFeedback: 'Solid initiative, shallow architectural narrative.',
    marketFit: 'Edge of mid-to-senior for declared target.',
    // The `source` field was added in the Gemini-vs-mock labelling pass —
    // tests default it to 'gemini' (the production path) unless they
    // specifically exercise the mock-fallback banner UI.
    source: 'gemini',
    createdAt: '2026-04-23T00:00:00Z',
    ...overrides,
  };
}

describe('fetchCvAnalysis', () => {
  it('returns the CvAnalysis payload on 200', async () => {
    const analysis = makeMockCvAnalysis();
    mockFetch.mockResolvedValue({ ok: true, json: async () => analysis });

    const result = await fetchCvAnalysis('mock-token');

    expect(result).toEqual(analysis);
    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining('/users/me/cv-analysis'),
      expect.objectContaining({
        headers: { Authorization: 'Bearer mock-token' },
      }),
    );
  });

  it('returns null on a 404 (no analysis produced yet)', async () => {
    mockFetch.mockResolvedValue({ ok: false, status: 404 });

    const result = await fetchCvAnalysis('mock-token');
    expect(result).toBeNull();
  });

  it('returns null when fetch throws', async () => {
    mockFetch.mockRejectedValue(new Error('Network down'));

    const result = await fetchCvAnalysis('mock-token');
    expect(result).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// candidate-insights fetchers
// ---------------------------------------------------------------------------

describe('candidate insight fetchers', () => {
  it('fetches calibration metadata with the Clerk token', async () => {
    const payload = {
      defaults: {
        category: 'TECHNICAL',
        discipline: 'FRONTEND',
        specialization: 'REACT',
        difficulty: 'MID',
        targetRole: 'Frontend Engineer',
        seniority: 'Mid',
        techStack: ['React'],
        language: 'English',
      },
      categories: [],
      difficulties: [],
      rationale: ['Based on your profile.'],
    };
    mockFetch.mockResolvedValue({ ok: true, json: async () => payload });

    await expect(fetchCalibration('mock-token')).resolves.toEqual(payload);
    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining('/candidate-insights/calibration'),
      expect.objectContaining({
        headers: { Authorization: 'Bearer mock-token' },
        cache: 'no-store',
      }),
    );
  });

  it('fetches a learning plan for an evaluated interview', async () => {
    const payload = {
      interviewId: 'int_1',
      title: 'Technical improvement sprint',
      summary: 'Seven-day plan.',
      priorityAreas: ['System design'],
      days: [],
    };
    mockFetch.mockResolvedValue({ ok: true, json: async () => payload });

    await expect(fetchLearningPlan('int_1', 'mock-token')).resolves.toEqual(
      payload,
    );
    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining('/candidate-insights/interviews/int_1/learning-plan'),
      expect.any(Object),
    );
  });

  it('fetches benchmark, portfolio, and replay payloads', async () => {
    mockFetch
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          category: 'TECHNICAL',
          difficulty: 'MID',
          metrics: [],
          insights: [],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          candidateId: 'user_1',
          headline: 'Frontend Engineer',
          summary: 'Builds product UI.',
          skills: ['React'],
          projects: [],
          scores: [],
          strengths: [],
          publishable: false,
          sharingNote: 'Preview only.',
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          interviewId: 'int_1',
          summary: 'Replay summary.',
          moments: [],
          deliveryNotes: [],
          practicePrompts: [],
        }),
      });

    await expect(fetchBenchmarks('mock-token')).resolves.toMatchObject({
      category: 'TECHNICAL',
    });
    await expect(fetchPortfolioPreview('mock-token')).resolves.toMatchObject({
      candidateId: 'user_1',
    });
    await expect(fetchReplayInsights('int_1', 'mock-token')).resolves.toMatchObject({
      interviewId: 'int_1',
    });
  });

  it('returns null when a candidate insight request fails', async () => {
    mockFetch.mockResolvedValue({ ok: false, status: 500 });

    await expect(fetchBenchmarks('mock-token')).resolves.toBeNull();
  });
});

// ---------------------------------------------------------------------------
// buildDynamicVariables
// ---------------------------------------------------------------------------

describe('buildDynamicVariables', () => {
  it('returns an empty object when no profile is supplied', () => {
    expect(buildDynamicVariables(null)).toEqual({});
  });

  it('falls back to sensible defaults when fields are missing', () => {
    const vars = buildDynamicVariables(makeMockProfile());

    expect(vars.candidate_target_role).toBe('Software Developer');
    expect(vars.candidate_seniority).toBe('Mid');
    expect(vars.candidate_tech_stack).toBe('Not specified');
    expect(vars.candidate_experience_summary).toBe('No experience listed');
  });

  it('injects the fallback CV summary when no analysis is supplied', () => {
    const vars = buildDynamicVariables(makeMockProfile());
    expect(vars.candidate_cv_analysis).toContain('No CV analysis on file');
  });

  it('summarises the CV analysis into candidate_cv_analysis when supplied', () => {
    const vars = buildDynamicVariables(
      makeMockProfile({ targetRole: 'Staff Engineer', experienceLevel: 'Senior' }),
      makeMockCvAnalysis(),
    );

    const summary = vars.candidate_cv_analysis as string;
    expect(summary).toContain('Overall CV score: 78/100');
    expect(summary).toContain('Strong backend footprint');
    expect(summary).toContain('Thin system-design signal');
    expect(summary).toContain('Distributed systems');
    expect(vars.candidate_target_role).toBe('Staff Engineer');
    expect(vars.candidate_seniority).toBe('Senior');
  });
});
