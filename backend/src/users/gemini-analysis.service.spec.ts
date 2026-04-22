import { Test, TestingModule } from '@nestjs/testing';
import { GeminiAnalysisService } from './gemini-analysis.service';

// ---------------------------------------------------------------------------
// Mock @google/generative-ai so these tests never touch the network and never
// need a real API key. The mock exposes a generateContent spy we can stub.
// ---------------------------------------------------------------------------

const mockGenerateContent = jest.fn();

jest.mock('@google/generative-ai', () => {
  const actual = jest.requireActual('@google/generative-ai');
  return {
    ...actual,
    GoogleGenerativeAI: jest.fn().mockImplementation(() => ({
      getGenerativeModel: jest.fn().mockReturnValue({
        generateContent: mockGenerateContent,
      }),
    })),
  };
});

const ORIGINAL_ENV = process.env.GOOGLE_GEMINI_API_KEY;

describe('GeminiAnalysisService', () => {
  afterAll(() => {
    if (ORIGINAL_ENV === undefined) {
      delete process.env.GOOGLE_GEMINI_API_KEY;
    } else {
      process.env.GOOGLE_GEMINI_API_KEY = ORIGINAL_ENV;
    }
  });

  const build = async (): Promise<GeminiAnalysisService> => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [GeminiAnalysisService],
    }).compile();
    return module.get<GeminiAnalysisService>(GeminiAnalysisService);
  };

  beforeEach(() => {
    mockGenerateContent.mockReset();
  });

  describe('isConfigured', () => {
    it('reports false when the API key is missing', async () => {
      delete process.env.GOOGLE_GEMINI_API_KEY;
      const service = await build();
      expect(service.isConfigured()).toBe(false);
    });

    it('reports true when the API key is present', async () => {
      process.env.GOOGLE_GEMINI_API_KEY = 'test-key';
      const service = await build();
      expect(service.isConfigured()).toBe(true);
    });
  });

  describe('analyze', () => {
    beforeEach(() => {
      process.env.GOOGLE_GEMINI_API_KEY = 'test-key';
    });

    it('throws a clear error when the model is not configured', async () => {
      delete process.env.GOOGLE_GEMINI_API_KEY;
      const service = await build();
      await expect(service.analyze('cv', {})).rejects.toThrow(
        /not configured/i,
      );
    });

    it('parses a well-formed Gemini JSON payload into StructuredCvAnalysis', async () => {
      mockGenerateContent.mockResolvedValue({
        response: {
          text: () =>
            JSON.stringify({
              overallScore: 83,
              strengths: ['Full-stack polyglot', 'Cloud-native'],
              weaknesses: ['Thin system design signal'],
              growthAreas: ['Distributed systems'],
              projectFeedback: 'Solid projects, trade-offs underdocumented.',
              marketFit:
                'Candidate is on the edge of senior for the declared role.',
            }),
        },
      });

      const service = await build();
      const result = await service.analyze('cv text', {
        targetRole: 'Staff Engineer',
        techStack: ['TypeScript'],
      });

      expect(result.overallScore).toBe(83);
      expect(result.strengths).toHaveLength(2);
      expect(result.projectFeedback).toContain('Solid projects');
    });

    it('clamps overallScore into the 0-100 range', async () => {
      mockGenerateContent.mockResolvedValue({
        response: {
          text: () =>
            JSON.stringify({
              overallScore: 150,
              strengths: ['a'],
              weaknesses: ['b'],
              growthAreas: ['c'],
              projectFeedback: 'pf',
              marketFit: 'mf',
            }),
        },
      });
      const service = await build();
      const result = await service.analyze('cv', {});
      expect(result.overallScore).toBe(100);
    });

    it('rejects non-JSON responses', async () => {
      mockGenerateContent.mockResolvedValue({
        response: { text: () => 'not json at all' },
      });
      const service = await build();
      await expect(service.analyze('cv', {})).rejects.toThrow(/non-JSON/i);
    });

    it('rejects responses with missing required fields', async () => {
      mockGenerateContent.mockResolvedValue({
        response: {
          text: () =>
            JSON.stringify({
              overallScore: 70,
              strengths: ['a'],
              // weaknesses missing
              growthAreas: ['c'],
              projectFeedback: 'pf',
              marketFit: 'mf',
            }),
        },
      });
      const service = await build();
      await expect(service.analyze('cv', {})).rejects.toThrow(/weaknesses/);
    });

    it('strips empty / non-string entries from arrays', async () => {
      mockGenerateContent.mockResolvedValue({
        response: {
          text: () =>
            JSON.stringify({
              overallScore: 70,
              strengths: ['ok', '', 123, null, 'good'],
              weaknesses: ['w'],
              growthAreas: ['g'],
              projectFeedback: 'pf',
              marketFit: 'mf',
            }),
        },
      });
      const service = await build();
      const result = await service.analyze('cv', {});
      expect(result.strengths).toEqual(['ok', 'good']);
    });

    it('never logs or surfaces the API key', async () => {
      process.env.GOOGLE_GEMINI_API_KEY = 'SECRET_KEY_123';
      const service = await build();
      mockGenerateContent.mockResolvedValue({
        response: {
          text: () =>
            JSON.stringify({
              overallScore: 70,
              strengths: ['a'],
              weaknesses: ['b'],
              growthAreas: ['c'],
              projectFeedback: 'pf',
              marketFit: 'mf',
            }),
        },
      });

      const result = await service.analyze('cv', {});

      expect(JSON.stringify(result)).not.toContain('SECRET_KEY_123');
      expect(mockGenerateContent).toHaveBeenCalled();
      const promptArg = mockGenerateContent.mock.calls[0][0] as string;
      expect(promptArg).not.toContain('SECRET_KEY_123');
    });
  });
});
