# Landing Dossier Experiment

`/landing-dossier` is a comparison landing page that leaves the existing `/`
homepage untouched.

## Product intent

The page presents Karworks as an evidence workspace: interviews become
transcripts, rubric rows, code execution traces, human-review notes, and
candidate preparation plans.

## Design direction

- Primary user: anxious software candidate.
- Desired feeling: fair evaluation with a clear path to improve.
- Visual idea: editorial evidence dossier, not a generic SaaS hero.
- Main viewport: transcript trace, score rubric, code execution output, review
  boundary, and preparation roadmap.

## Constraints followed

- No decorative gradient hero, gradient headline text, blobs, or hype copy.
- No artificial live badges or placeholder growth metrics.
- Human-in-the-loop language is explicit: Karworks organizes evidence; people
  make final decisions.
- Existing `frontend/app/page.tsx` was not changed.

## Route

Open `http://localhost:3001/landing-dossier` to compare this version against the
current homepage at `/`.
