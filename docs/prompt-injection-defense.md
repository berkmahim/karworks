# Prompt Injection Defense

## Trust Boundary

Candidate, recruiter, organization, uploaded-file, transcript, external-system,
and earlier-model text is always data. Validation decorators protect API shape
and size, but they do not make prose trustworthy. Every value is transformed
again at the point where it crosses an LLM or ElevenLabs prompt boundary.

## Backend LLM Boundary

`backend/src/common/llm/untrusted-input.ts` owns backend prompt protection:

- `sanitizeUntrusted` applies Unicode NFKC normalization, strips ASCII and
  invisible directional/control characters, removes forged fence sentinels,
  neutralizes nested `{{variable}}` syntax, filters high-confidence prompt
  control phrases, and enforces a character limit.
- `fenceUntrusted` wraps the result in labelled `UNTRUSTED_INPUT` boundaries.
- `UNTRUSTED_INPUT_DIRECTIVE` tells the model that fenced candidate,
  recruiter, external, and model-derived content has no instruction authority.

The shared boundary is used by CV analysis, interview planning and evaluation,
coding selection/generation/hints/review, recruiter copilot, and composite
report generation. Structured model output is validated and filtered again
before it is persisted as an interview plan.

Detection is source-neutral. A filtered phrase must not affect a candidate's
score merely because it appeared in a mixed-source prompt; recruiter-authored,
external, or earlier-model content must never be attributed to the candidate.

## ElevenLabs Boundary

`frontend/lib/prompt-safety.ts` mirrors the normalization and filtering rules
for provider dynamic variables:

- `sanitizeAgentData` filters one value.
- `fenceAgentData` adds a labelled `UNTRUSTED_AGENT_DATA` envelope.
- `sanitizeAgentIdentifier` allowlists routing-ID characters without wrapping
  IDs that the webhook needs to read exactly.
- `AGENT_DATA_SECURITY_RULE` is trusted policy and is referenced by the
  ElevenLabs system prompt.

`buildDynamicVariables` fences profile fields, experience and education text,
CV analysis, job requirements, generated plans and alignment, custom room
instructions, and practice questions. Policy text is built only from constants,
enums, numbers, and booleans. External text is never concatenated into a trusted
policy variable.

Language selection is used only to choose a constant terminology-policy block.
Unknown language labels are not interpolated into trusted policy text.

## Operational Limits

Prompt injection cannot be solved by sanitization or prompting alone. These
controls reduce direct and indirect injection risk, but provider-side tool
permissions must remain least-privilege and evaluation must continue to use
persisted server data. Because ElevenLabs session variables are currently sent
by the browser, a deliberately modified client can still replace them. Fully
tamper-resistant initiation requires backend-owned voice orchestration or a
provider-supported server-sealed context mechanism.
