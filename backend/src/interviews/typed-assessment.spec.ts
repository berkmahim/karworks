import {
  buildAiUsageConversationSummary,
  buildEnglishMcqConversationSummary,
  gradeEnglishMcqAttempt,
  type AiUsageSubmissionPayload,
} from './typed-assessment';
import type { EnglishMcqQuestionView } from './typed-assessment-content';
import { AiUsageScenarioKind, InterviewDifficulty } from '@prisma/client';

const englishQuestions: EnglishMcqQuestionView[] = [
  {
    id: 'q1',
    prompt: 'Choose the natural sentence.',
    options: ['I am work.', 'I am working.'],
    correctIndex: 1,
    skill: 'Grammar',
    difficulty: InterviewDifficulty.JUNIOR,
  },
  {
    id: 'q2',
    prompt: 'Choose the professional clarification.',
    options: ['What?', 'Could you clarify the API boundary?'],
    correctIndex: 1,
    skill: 'Comprehension',
    difficulty: InterviewDifficulty.JUNIOR,
  },
];

describe('typed assessment helpers', () => {
  describe('gradeEnglishMcqAttempt', () => {
    it('grades answers and strips correct indexes from persisted questions', () => {
      const result = gradeEnglishMcqAttempt(englishQuestions, [
        { questionId: 'q1', selectedIndex: 1 },
        { questionId: 'q2', selectedIndex: 0 },
      ]);

      expect(result.correctCount).toBe(1);
      expect(result.totalCount).toBe(2);
      expect(result.score).toBe(50);
      expect(result.results).toEqual([
        expect.objectContaining({ questionId: 'q1', correct: true }),
        expect.objectContaining({ questionId: 'q2', correct: false }),
      ]);
      expect(result.questions[0]).not.toHaveProperty('correctIndex');
    });

    it('marks missing answers as incorrect without throwing', () => {
      const result = gradeEnglishMcqAttempt(englishQuestions, []);

      expect(result.correctCount).toBe(0);
      expect(result.score).toBe(0);
      expect(result.results.every((row) => row.selectedIndex === -1)).toBe(
        true,
      );
    });
  });

  describe('buildAiUsageConversationSummary', () => {
    it('turns typed prompt work into a transcript-shaped summary', () => {
      const submission: AiUsageSubmissionPayload = {
        scenario: {
          id: 'scenario-1',
          title: 'Prompt a refactor',
          brief: 'Guide an assistant through a safe refactor.',
          kind: AiUsageScenarioKind.PROMPT_AUTHORING,
          difficulty: InterviewDifficulty.MID,
          tasks: [{ id: 'context', prompt: 'Write the initial prompt.' }],
        },
        responses: [{ taskId: 'context', response: 'Inspect the repo first.' }],
        submittedAt: '2026-06-14T00:00:00.000Z',
      };

      const summary = buildAiUsageConversationSummary('iv_1', submission);

      expect(summary.conversation_id).toBe('typed-ai-usage-iv_1');
      expect(summary.transcript).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            role: 'agent',
            message: expect.any(String),
          }),
          expect.objectContaining({
            role: 'user',
            message: 'Inspect the repo first.',
          }),
        ]),
      );
      expect(summary.metadata).toMatchObject({
        modality: 'typed-ai-usage',
        scenarioId: 'scenario-1',
      });
    });
  });

  describe('buildEnglishMcqConversationSummary', () => {
    it('merges spoken transcript with MCQ evidence', () => {
      const attempt = gradeEnglishMcqAttempt(englishQuestions, [
        { questionId: 'q1', selectedIndex: 1 },
      ]);

      const summary = buildEnglishMcqConversationSummary(
        'iv_english',
        attempt,
        {
          conversation_id: 'voice_1',
          agent_id: 'agent_1',
          status: 'done',
          transcript: [
            {
              role: 'user',
              message: 'I would clarify the API contract first.',
              time_in_call_secs: 3,
            },
          ],
          metadata: { source: 'voice' },
        },
      );

      expect(summary.conversation_id).toBe('voice_1');
      expect(summary.transcript).toHaveLength(4);
      expect(summary.metadata).toMatchObject({
        source: 'voice',
        modality: 'english-proficiency',
        mcqScore: 50,
      });
    });
  });
});
