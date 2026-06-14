import type { ConversationSummary } from '../elevenlabs/elevenlabs.service';
import type {
  AiUsageScenarioView,
  AiUsageTask,
  EnglishMcqQuestionView,
} from './typed-assessment-content';

export interface AiUsageResponseInput {
  taskId: string;
  response: string;
}

export interface AiUsageSubmissionPayload {
  scenario: AiUsageScenarioView;
  responses: AiUsageResponseInput[];
  submittedAt: string;
}

export interface EnglishAnswerInput {
  questionId: string;
  selectedIndex: number;
}

export interface EnglishQuestionResult {
  questionId: string;
  prompt: string;
  selectedIndex: number;
  correctIndex: number;
  correct: boolean;
  skill: string | null;
}

export interface EnglishMcqAttemptPayload {
  questions: Array<Omit<EnglishMcqQuestionView, 'correctIndex'>>;
  results: EnglishQuestionResult[];
  correctCount: number;
  totalCount: number;
  score: number;
  submittedAt: string;
}

function taskPrompt(tasks: AiUsageTask[], taskId: string): string {
  return tasks.find((task) => task.id === taskId)?.prompt ?? taskId;
}

export function gradeEnglishMcqAttempt(
  questions: EnglishMcqQuestionView[],
  answers: EnglishAnswerInput[],
): EnglishMcqAttemptPayload {
  const answerById = new Map(
    answers.map((answer) => [answer.questionId, answer.selectedIndex]),
  );
  const results = questions.map((question) => {
    const selectedIndex = answerById.get(question.id) ?? -1;
    return {
      questionId: question.id,
      prompt: question.prompt,
      selectedIndex,
      correctIndex: question.correctIndex,
      correct: selectedIndex === question.correctIndex,
      skill: question.skill,
    };
  });
  const correctCount = results.filter((result) => result.correct).length;
  const totalCount = results.length;
  const score =
    totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;
  return {
    questions: questions.map((question) => ({
      id: question.id,
      prompt: question.prompt,
      options: question.options,
      skill: question.skill,
      difficulty: question.difficulty,
    })),
    results,
    correctCount,
    totalCount,
    score,
    submittedAt: new Date().toISOString(),
  };
}

export function buildAiUsageConversationSummary(
  interviewId: string,
  submission: AiUsageSubmissionPayload,
): ConversationSummary {
  return {
    conversation_id: `typed-ai-usage-${interviewId}`,
    agent_id: 'typed-ai-usage-assessor',
    status: 'completed',
    transcript: [
      {
        role: 'agent',
        message: `AI Usage scenario: ${submission.scenario.title}\n${submission.scenario.brief}`,
        time_in_call_secs: 0,
      },
      ...submission.responses.flatMap((response, index) => [
        {
          role: 'agent' as const,
          message: `Task: ${taskPrompt(
            submission.scenario.tasks,
            response.taskId,
          )}`,
          time_in_call_secs: index * 2 + 1,
        },
        {
          role: 'user' as const,
          message: response.response,
          time_in_call_secs: index * 2 + 2,
        },
      ]),
    ],
    metadata: {
      modality: 'typed-ai-usage',
      scenarioId: submission.scenario.id,
    },
  };
}

export function buildEnglishMcqConversationSummary(
  interviewId: string,
  attempt: EnglishMcqAttemptPayload,
  spokenConversation: ConversationSummary | null,
): ConversationSummary {
  const spokenTranscript = spokenConversation?.transcript ?? [];
  const mcqTranscript = attempt.results.map((result, index) => {
    const selected = attempt.questions.find((q) => q.id === result.questionId)
      ?.options[result.selectedIndex];
    return {
      role: 'user' as const,
      message:
        `MCQ ${index + 1}: ${result.prompt}\n` +
        `Selected: ${selected ?? '(no answer)'}\n` +
        `Correct: ${result.correct ? 'yes' : 'no'}`,
      time_in_call_secs: spokenTranscript.length + index + 1,
    };
  });

  return {
    conversation_id:
      spokenConversation?.conversation_id ?? `english-${interviewId}`,
    agent_id: spokenConversation?.agent_id ?? 'english-proficiency-assessor',
    status: 'completed',
    transcript: [
      ...spokenTranscript,
      {
        role: 'agent',
        message:
          `English proficiency MCQ section. Score: ${attempt.score}/100 ` +
          `(${attempt.correctCount}/${attempt.totalCount} correct).`,
        time_in_call_secs: spokenTranscript.length,
      },
      ...mcqTranscript,
    ],
    metadata: {
      ...(spokenConversation?.metadata ?? {}),
      modality: 'english-proficiency',
      mcqScore: attempt.score,
    },
  };
}
