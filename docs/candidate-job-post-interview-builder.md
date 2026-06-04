# Candidate Job Post Interview Builder

## Purpose

The Job Post Interview Builder lets candidates paste an external job posting from LinkedIn, Indeed, a company career page, or another source and turn it into a saved, job-specific interview workflow. It is candidate-owned data: recruiter organizations never see these pasted postings unless the candidate separately applies through a recruiter job link.

## Data Model

`CandidateJobPost` stores the original pasted text plus extracted interview signals:

- `jobTitle`, `companyName`, and `seniority`
- `requiredSkills`, `niceToHaveSkills`, `technologies`, `languageRequirements`, and `softSkills`
- `responsibilities`, `matchScore`, `skillGaps`, and `preparationRoadmap`
- `lastSequentialInterviewId` for quick access to the most recent tailored interview

The model is linked to `User` by `candidateId`. `SequentialInterview.customJobPostId` links a tailored flow back to the saved job post for history and reporting context.

## Backend Flow

`CandidateJobPostsService` is a deterministic v1 analyzer. On create it trims the pasted posting, extracts structured signals from known skill and responsibility patterns, compares required skills against the candidate profile tech stack, and saves a preparation roadmap. The service intentionally does not call an LLM during save, which keeps the feature fast, predictable, and inexpensive.

Responses include two computed, non-persisted fields:

- `fitSummary` explains whether the posting is a strong, moderate, or stretch
  fit and names the clearest preparation risk.
- `interviewFocusAreas` lists what the tailored interview should emphasize,
  assembled from skill gaps, responsibilities, soft skills, and technologies.

When the candidate starts an interview from a saved job post, the service calls `SequentialInterviewService.createFromCustomJobPost`. That passes the pasted job description into the sequential interview's `targetJobDescription`, which already drives:

- job-description-aware interview planning,
- JD-grounded voice-agent dynamic variables,
- stage-specific interview prompts, and
- final evaluation/report framing against candidate profile, CV, and interview performance.

The saved source text remains full length. The interview prompt context is capped to the supported sequential-interview budget.

## API

All routes are authenticated with Clerk and scoped to `req.auth.sub`.

| Method | Route | Purpose |
| --- | --- | --- |
| `POST` | `/candidate/job-posts` | Analyze and save a pasted posting |
| `GET` | `/candidate/job-posts` | List saved job-post interviews |
| `GET` | `/candidate/job-posts/:id` | Read one saved posting |
| `PATCH` | `/candidate/job-posts/:id` | Rename a saved posting |
| `POST` | `/candidate/job-posts/:id/start` | Start a JD-specific sequential interview |

Cross-candidate access returns `404` through the owned-row lookup.

## Frontend

The dedicated candidate page is `/job-post-interview-builder`. It includes:

- a paste/analyze form,
- saved job-post history,
- rename support,
- extracted requirement and technology chips,
- match score,
- fit summary and interview focus areas,
- skill gap analysis,
- preparation roadmap, and
- start/open latest interview actions.

The candidate dashboard links to the page from the action cockpit so this is a first-class candidate feature rather than a hidden option inside the generic interview setup.

## Future Enhancements

- Add optional LLM enrichment after deterministic extraction.
- Show a combined final report directly on the saved job-post page.
- Add source URL capture when candidates paste from browser extensions or sharing flows.
- Add per-post progress tracking across multiple interview attempts.
