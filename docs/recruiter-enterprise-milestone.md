# Recruiter Enterprise Milestone

## Scope

This milestone adds lazy job expiration, expanded coding language support,
generated coding problems, recruiter pipeline annotations, organization role
enforcement, CSV export, audit logging, and an email no-op boundary.

## Role Matrix

- Organization members can create postings, view postings, view candidates,
  update candidate pipeline status, add notes, and export CSV.
- Organization admins are required for destructive posting deletion and the
  audit page.
- Clerk remains the source of truth for organization seats and invitations;
  `/recruiter/team` embeds Clerk's `OrganizationProfile`.

## Coding Language Contract

Dynamic languages use the existing `solution(...)` function convention.
Typed languages rely on `CodingProblem.typeSignatures`:

- Java starter code defines `class Solution { static solution(...) }`.
- Go starter code defines `func solution(...)`.
- C# starter code defines `public class Solution { public static Solution(...) }`.
- C++ starter code defines `solution(...)`.

The harness emits the same JSON-line protocol as JavaScript, TypeScript, and
Python, so submission scoring remains unchanged.

## Generated Problems

When a job with live coding is created or meaningfully updated, the backend
enqueues generation. Gemini proposes a problem, starter code, signatures,
reference solution, and test inputs. The reference solution is executed twice
through Piston; only deterministic successful outputs are persisted as expected
test cases. Generated rows are scoped to `generatedForJobId` and become visible
only to interviews for that job.

## Audit And Email

Audit writes are append-only and best-effort; failures are logged but do not
block the primary user action. Email currently has a provider-guarded no-op
service boundary so triggers can call it safely before a transport provider is
chosen.
