# Coding Integrity Signals

Karworks records lightweight coding-room behavior events during live-coding interviews and turns them into an advisory integrity summary. The feature is designed for reviewer context, not automatic rejection or disciplinary decisions.

## Captured Events

The frontend records three event types in `CodingSubmission.behaviorEvents`:

- `paste`: paste size, timestamp, and current language.
- `blur`: time spent away from the coding page.
- `tabswitch`: `visibilitychange` events when the document becomes hidden.

No keystroke stream, clipboard contents, screen recording, or browser-history data is collected.

## Scoring Logic

`CodingSubmissionService` computes signals on read using the pure helper `computeIntegritySignals()` in `backend/src/coding-interview/integrity-score.ts`. The score is intentionally schema-free so thresholds can evolve without migrations.

The returned shape is:

- `riskLevel`: `low`, `medium`, or `high`.
- `flags`: human-readable reasons behind the level.
- `pasteCount`, `pastedChars`, `largestPasteChars`, `pastedRatio`.
- `blurCount`, `blurMs`, and `tabSwitches`.

The current heuristics elevate risk for large single pastes relative to final code length, high total pasted-code ratio, long or repeated focus loss, and frequent tab switches. Clean sessions receive a low-risk summary with a neutral flag.

## Surfaces

Candidate coding results show the same read-only summary recruiters see, so the signal is transparent. Recruiter candidate scorecards show an Integrity block only for live-coding stages and only when a final coding submission exists.

The UI copy labels the feature as a review signal. It must not be used as a standalone proof of cheating.

## Tests

The pure scorer is covered by `integrity-score.spec.ts`, including clean, large-paste, repeated-focus-loss, and malformed-event inputs. `JobsService` coverage verifies that live-coding stage scorecards include the integrity payload while non-coding stages remain null.
