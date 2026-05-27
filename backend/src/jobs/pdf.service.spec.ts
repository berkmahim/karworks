jest.mock('@react-pdf/renderer', () => ({
  Document: 'Document',
  Page: 'Page',
  Text: 'Text',
  View: 'View',
  StyleSheet: { create: (styles: unknown) => styles },
  renderToBuffer: jest
    .fn()
    .mockResolvedValue(Buffer.from(`%PDF-1.4 ${'x'.repeat(200)}`)),
}));

import { PdfService } from './pdf.service';
import { RecruiterCandidateDetailDto } from './dto/recruiter-candidate-detail.dto';
import {
  CandidatePipelineStatus,
  InterviewCategory,
  InterviewDifficulty,
  InterviewStatus,
  SequentialInterviewStatus,
} from '@prisma/client';

describe('PdfService', () => {
  it('renders a candidate scorecard PDF buffer', async () => {
    const service = new PdfService();
    const detail: RecruiterCandidateDetailDto = {
      sequentialInterviewId: 'seq_1',
      candidateId: 'user_1',
      candidateLabel: 'candidate@example.com',
      targetRole: 'Frontend Engineer',
      jobId: 'job_1',
      jobTitle: 'Frontend Engineer',
      status: SequentialInterviewStatus.COMPLETED,
      difficulty: InterviewDifficulty.MID,
      overallScore: 82,
      pipelineStatus: CandidatePipelineStatus.NEW,
      note: null,
      startedAt: new Date('2026-05-27T00:00:00Z'),
      completedAt: new Date('2026-05-27T01:00:00Z'),
      stages: [
        {
          category: InterviewCategory.TECHNICAL,
          interviewId: 'iv_1',
          status: InterviewStatus.COMPLETED,
          score: 82,
          pros: ['Clear tradeoff reasoning'],
          cons: ['Needs more detail on caching'],
          detailedFeedback: 'Strong practical frontend signal.',
          skillRatings: [{ skill: 'Architecture', score: 82 }],
        },
      ],
    };

    const buffer = await service.renderCandidateScorecard(detail);

    expect(Buffer.isBuffer(buffer)).toBe(true);
    expect(buffer.length).toBeGreaterThan(100);
  });
});
