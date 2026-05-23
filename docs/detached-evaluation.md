# Detached Evaluation Pipeline

## Problem

Deep Evaluation does two slow things: it polls ElevenLabs for the finalised
transcript, then calls Gemini for structured scoring. Running this inside the
`POST /interviews/:id/evaluate` request meant a slow or overloaded Gemini
(503s are common under load) left the candidate stuck on the live session page
with a failed request — exactly when traffic is highest.

## Design

Evaluation now runs **off the request path** in a background queue.

1. **Enqueue (fast).** `POST /interviews/:id/evaluate` validates ownership,
   persists the `conversationId`, flips `Interview.evaluationStatus` to
   `QUEUED`, and returns `202` immediately with an `EvaluationStatusDto`.
   Idempotent: a `COMPLETED` interview is a no-op; a `QUEUED`/`PROCESSING` one
   isn't double-enqueued; a `FAILED` one is re-queued (the retry path).
2. **Worker.** `EvaluationQueueService` is a single-concurrency in-process
   queue (sequential on purpose — don't hammer Gemini in parallel). It drains
   jobs through `InterviewsService.processEvaluation`, which fetches the
   transcript, calls Gemini with **bounded retries + exponential backoff**
   (`MAX_EVALUATION_ATTEMPTS=4`, base 3s), persists the `InterviewEvaluation`,
   and lands the row in `COMPLETED` or `FAILED`. It never throws — failures are
   recorded on the row.
3. **Poll.** The results page polls `GET /interviews/:id/evaluation/status`
   (`QUEUED | PROCESSING | COMPLETED | FAILED` + a failure reason). On
   `COMPLETED` it fetches the scorecard; on `FAILED` it shows the reason and a
   **Retry evaluation** button (re-posts with no body — the backend reuses the
   stored `conversationId`).

## Durability

Job *state* lives on the `Interview` row (`evaluationStatus`,
`evaluationError`, `evaluationAttempts`), not in memory. On boot,
`InterviewsService.onModuleInit` re-enqueues any row left in `QUEUED`/
`PROCESSING` (interrupted by a restart). `processEvaluation` is idempotent — it
returns early if an evaluation already exists — so recovery re-runs are safe.

The ElevenLabs webhook (`POST /webhooks/elevenlabs`) uses the same fast
enqueue, so server-side completion events flow through the identical path.

## Queue backend (BullMQ / in-process)

`EvaluationQueueService` has two interchangeable backends behind one contract
(`registerProcessor(fn)` / `enqueue(id)`):

- **BullMQ on Redis** when `REDIS_URL` is set — the production / multi-instance
  path. Jobs are durable in Redis and any backend instance's Worker can pick up
  any job, so evaluation is correct across replicas and survives a crash. Jobs
  run at `attempts: 1`, de-duped by `jobId = interviewId` (the processor owns
  its own transient-error retries), `concurrency: 1` per instance so we don't
  hammer Gemini in parallel.
- **In-process FIFO** when `REDIS_URL` is unset — single-node, zero-infra. Used
  by local dev, CI, and tests.

Either way, job *state* lives on the `Interview` row (`evaluationStatus`), and
`InterviewsService.onModuleInit` re-enqueues rows stuck in `QUEUED`/`PROCESSING`
on boot — so an interrupted job resumes regardless of backend.

## Migration

`20260523000000_detached_evaluation` adds the `EvaluationStatus` enum and the
three `Interview` columns, and backfills existing evaluated interviews to
`COMPLETED`. Run `npx prisma migrate deploy`.
