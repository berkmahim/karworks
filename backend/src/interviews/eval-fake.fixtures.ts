import type { ConversationSummary } from '../elevenlabs/elevenlabs.service';
import type { EvaluatorResult } from './interviews.service';

/**
 * Deterministic fixtures for `EVAL_FAKE=1` (E2E only). They let the evaluation
 * pipeline — delivery metrics, persistence, status transitions — run
 * end-to-end without calling the real ElevenLabs or Gemini APIs. Never used
 * when `EVAL_FAKE` is unset (the production default), so this test scaffolding
 * is kept out of the production `InterviewsService` body.
 *
 * Imports from `interviews.service` are type-only (erased at compile time), so
 * pulling these out introduces no runtime import cycle.
 */

/**
 * Stable two-turn transcript standing in for ElevenLabs' final transcript.
 * Paired with {@link fakeEvaluatorResult}.
 */
export function fakeConversationSummary(
  conversationId: string,
): ConversationSummary {
  return {
    conversation_id: conversationId,
    agent_id: 'e2e-fake-agent',
    status: 'done',
    transcript: [
      {
        role: 'agent',
        message: 'Tell me about a technical decision you made recently.',
        time_in_call_secs: 1,
      },
      {
        role: 'user',
        message:
          'I chose a queue-backed worker to decouple evaluation from the request path, trading a little latency for reliability and horizontal scale.',
        time_in_call_secs: 8,
      },
    ],
  };
}

/**
 * Deterministic scorecard fixture. Takes the category's skill rubric so this
 * module stays decoupled from the service's rubric lookup.
 */
export function fakeEvaluatorResult(
  rubric: ReadonlyArray<{ skill: string }>,
): EvaluatorResult {
  return {
    cvScore: 78,
    interviewScore: 82,
    overallScore: 80,
    pros: ['Clear structure and practical examples.'],
    cons: ['Could go deeper on tradeoffs under pressure.'],
    cvDiscrepancies: [],
    hiddenStrengths: ['Explains reasoning in a calm, step-by-step way.'],
    detailedFeedback:
      'Deterministic E2E evaluation fixture. The candidate gave a coherent answer with enough signal to render the scorecard.',
    questionFeedback: [
      {
        question: 'Tell me about a technical decision you made.',
        candidateAnswer: 'You explained the tradeoff and implementation path.',
        feedback: 'Good structure; add measurable impact next time.',
        suggestedAnswer:
          'Frame the context, decision, alternatives, outcome, and metric.',
        exampleToStandOut: 'Mention latency, reliability, or user impact.',
        strength: 'adequate',
      },
    ],
    skillRatings: rubric.slice(0, 6).map((item, index) => ({
      skill: item.skill,
      score: 76 + index,
      summary: `Deterministic E2E fixture score for ${item.skill}.`,
    })),
  };
}
