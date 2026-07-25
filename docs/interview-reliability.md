# Interview Reliability

## Purpose

The live interview experience must feel like a structured human interview: the candidate can pause, think, correct ASR mistakes, and finish an answer without the interviewer prematurely advancing to the next topic. This document explains the reliability contract now injected into the ElevenLabs agent through dynamic variables and the provider settings that must be aligned with it.

## Current Failure Mode

The previous live prompt over-weighted the anti-tutoring pivot rule. It told the agent to immediately transition when the candidate did not know, went off topic, or asked for help. In practice, realtime ASR and VAD can turn normal thinking pauses, partial Turkish transcripts, or garbled technical phrases into short fragments that look like weak answers. The model then interpreted those fragments as permission to move on.

Common symptoms:

- The candidate pauses for a few seconds and the agent says "let's move on."
- Turkish answers containing English technical terms are transcribed incorrectly.
- The interview drifts into a question-chain instead of following the prepared plan.
- The agent closes or advances while the candidate is still answering.

## Dynamic Prompt Contract

`frontend/lib/api.ts` builds these dynamic variables for every interview session:

- `turn_taking_policy`: short pauses, filler words, trailing sentences, and explicit hold phrases mean the candidate is still speaking or thinking.
- `answer_completion_policy`: an answer is complete only after semantic completion, explicit completion, or an explicit skip/pass signal.
- `structured_flow_policy`: the agent must follow `interview_plan`, ask one primary question per subarea, and cap follow-ups.
- `asr_repair_policy`: garbled transcripts and unlikely technical terms require a clarification, not grading or topic transition.
- `pivot_instruction`: no tutoring, but no pivoting from silence, partial answers, ASR noise, or "I am still answering" phrases.
- `closing_instruction`: close only after every planned subarea is covered or explicitly skipped and the final answer is complete.

The ElevenLabs agent system prompt must reference these variables under hard rules. Recommended prompt section:

```text
Hard live-interview rules:
{{turn_taking_policy}}
{{answer_completion_policy}}
{{structured_flow_policy}}
{{asr_repair_policy}}
{{anti_tutoring_rule}}
{{pivot_instruction}}
{{closing_instruction}}

Interview plan:
{{interview_plan}}
```

If the dashboard prompt does not include these variables, the frontend can pass them successfully but the agent will not obey them.

The complete copy-paste prompt, including prepared questions, CV/job alignment,
custom room instructions, and practice-retry behavior, is maintained in
`docs/elevenlabs-interview-agent-prompt.md`.

## Provider Configuration

Keep the current ElevenLabs infrastructure for the immediate fix, but tune the agent settings to match the prompt contract:

- Increase the silence/end-of-turn threshold so a brief thinking pause is not treated as a completed turn. A practical target is roughly 2-4 seconds before the agent responds, then validate with Turkish interviews.
- Lower interruption sensitivity or disable aggressive auto-barge-in if the provider setting exists.
- Use the strongest Turkish-capable ASR/model available for the agent.
- Add a pronunciation or vocabulary boost for mixed Turkish/English technical terms when the provider supports it: `API`, `REST`, `N+1`, `ORM`, `lazy loading`, `eager loading`, `repository`, `controller`, `service`, `dependency injection`, `separation of concerns`.
- Ensure the agent has an `end_call` tool but only the `closing_instruction` path should invoke it.

## When Prompting Is Not Enough

If the provider still interrupts after prompt and VAD tuning, the next architecture step is to make Karworks own the interview state machine instead of letting the voice agent decide flow implicitly.

Recommended v2 architecture:

1. Browser streams audio to the backend over WebRTC or WebSocket.
2. Backend owns turn state: `ASKING`, `LISTENING`, `THINKING_GRACE`, `CLARIFYING`, `ADVANCING`, `CLOSING`.
3. ASR, LLM, and TTS become replaceable services behind the state machine.
4. The backend only calls the LLM after answer completion is detected by a combination of VAD duration, transcript stability, explicit candidate control phrases, and semantic completion.
5. Interview progression is persisted as planned subarea state, so the model can never skip ahead or branch indefinitely without the orchestrator allowing it.

This is more work than prompt tuning, but it is the production-grade path if we need strict reliability across languages, accents, and noisy network/audio conditions.
