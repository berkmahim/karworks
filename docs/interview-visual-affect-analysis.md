# Interview Visual Affect Analysis

## Purpose

Visual affect analysis adds camera-based delivery feedback to live voice interviews. The goal is to surface interview-relevant signals such as whether the candidate appeared composed, uncertain, nervous, or visually hard to assess during specific answer windows.

The feature is disabled by default. To re-enable it, both flags must be set:

- backend: `VISUAL_AFFECT_ENABLED=true`
- frontend: `NEXT_PUBLIC_VISUAL_AFFECT_ENABLED=true`

Leave both flags off until the regulatory posture for affect/emotion inference in hiring contexts is approved.

The system is deliberately privacy-conservative:

- no raw video is uploaded,
- no screenshots are stored,
- no biometric template is stored,
- only compact derived scores are persisted, and
- the evaluator is instructed to treat visual signals as supporting evidence, never as a diagnosis or automated hiring decision.

## Capture Flow

When enabled, `InterviewRoom` requests camera and microphone permission before starting an ElevenLabs session. The camera stream is shown to the candidate as a preview and sampled locally in the browser. When disabled, the interview room requests microphone access only, does not mount the camera preview, does not submit visual signal windows, and the evaluator receives no visual-affect summary.

`useVisualAffectCapture` samples the video element roughly once every 1.2 seconds. When the browser exposes the Shape Detection `FaceDetector`, the hook uses it for face-presence and rough framing. When it is unavailable, it falls back to lighting and motion heuristics. The client sends compact windows to:

`POST /interviews/:id/visual-signals`

Each window includes:

- phase: `AI_SPEAKING`, `CANDIDATE_ANSWERING`, `IDLE`, or `UNKNOWN`
- relative time range in milliseconds
- analyzer source
- face-present ratio
- attention score
- confidence score
- nervousness score
- uncertainty score
- lighting quality
- motion score

The frontend flushes periodically and again before evaluation is queued.

## Backend

`InterviewVisualSignal` stores the derived windows. `VisualSignalsService.record` enforces candidate ownership against the `Interview` row and rejects cross-user submissions with `403`.

`VisualSignalsService.summarize` builds an evaluation-facing summary:

- overall aggregate,
- candidate-answering aggregate,
- AI-speaking aggregate,
- high-nervousness windows,
- low-confidence windows,
- quality notes, and
- camera coverage.

This summary is persisted on `InterviewEvaluation.visualAnalysis` and `visualConfidenceScore`.

## Evaluation Integration

The transcript now includes rough timestamps when available from ElevenLabs. During evaluation, `InterviewsService.runEvaluator` includes the visual summary in the Gemini prompt with strict constraints:

- visual signals are probabilistic,
- they can only support transcript-backed feedback,
- they must not infer health status or protected traits,
- they must not be treated as an automated hiring decision, and
- low camera coverage or poor lighting must reduce confidence.

The results page displays a "Visual delivery" panel showing visual confidence, nervousness, uncertainty, camera coverage, and notes.

## Data Rights (GDPR)

Visual affect data is candidate personal data and is wired into the existing self-service data rights (`GdprService`):

- **Export** (Articles 15/20): each interview in the export now carries its `visualSignals` windows, and the evaluation's `visualAnalysis` / `visualConfidenceScore` are already part of the included evaluation row.
- **Erasure** (Article 17, soft-delete/anonymize): the per-window `InterviewVisualSignal` rows are hard-deleted for the owner (raw telemetry has no aggregate value once anonymized), and the derived `InterviewEvaluation.visualAnalysis` + `visualConfidenceScore` are scrubbed (`JsonNull` / `null`) inside the same transaction. The anonymize summary reports a `visualSignals` deletion count.

## Operational Notes

This is a v1 browser-side analyzer. It is robust enough for product feedback because it uses time-windowed signals and phase alignment, but it should not be marketed as clinical emotion recognition. Future improvements can replace the browser analyzer with a dedicated on-device model while preserving the same backend contract.
