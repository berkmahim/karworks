# Project TODO — AI Video Interview Platform

## ✅ Done

- [x] Root project structure established (`frontend/`, `backend/`, `docs/`)
- [x] `CLAUDE.md` finalized with tech stack, Backend Strict Rules, and Vibecoding standards
- [x] `docs/architecture.md` created — full system diagram, data flows, module structure
- [x] Frontend initialized — Next.js 16 (App Router, TypeScript, Tailwind CSS, ESLint)
- [x] Backend initialized — Nest.js 11 (strict mode, TypeScript)
- [x] Backend Swagger configured — `@nestjs/swagger` at `/api/docs`, title "AI Interview API"
- [x] Backend `ValidationPipe` enabled globally (whitelist + transform)
- [x] Backend CORS configured
- [x] Frontend build verified ✓
- [x] Backend build verified ✓

### Phase 1 — Auth & User Foundation ✅
- [x] Install & configure Clerk in frontend (`@clerk/nextjs`)
- [x] Install & configure Clerk backend SDK (`@clerk/backend`) in NestJS
- [x] Implement `ClerkAuthGuard` (NestJS Guard validating JWT via `verifyToken`)
- [x] Define `CreateUserDto` + `UserResponseDto` with full `class-validator` + Swagger decorators
- [x] Implement `UsersModule` (Controller + Service + PrismaRepository pattern)
- [x] `PrismaService` + `PrismaModule` (global, lifecycle-managed)
- [x] Prisma schema: `User`, `JobPosting`, `Interview`, `Scorecard` models with enums
- [x] `npx prisma generate` — TypeScript types generated ✓
- [x] Frontend `ClerkProvider` wrapping app in `layout.tsx`
- [x] Frontend `proxy.ts` protecting `/dashboard` and `/interview` routes (Next.js 16 convention)
- [x] Both builds verified clean ✓

---

## 🔲 Up Next

### Phase 2 — Job Postings Module
- [ ] Define `CreateJobPostingDto`, `JobPostingResponseDto`
- [ ] Implement `JobsModule` (Controller + Service)
- [ ] Wire Prisma `JobPosting` model into service
- [ ] Swagger docs on all endpoints

### Phase 3 — Interview Session Lifecycle
- [ ] Define `CreateInterviewDto`, `InterviewSessionDto`
- [ ] Implement `InterviewsModule` (REST + WebSocket Gateway)
- [ ] OpenAI Realtime API bridge in `AIModule`
- [ ] Session recording & transcript persistence

### Phase 4 — AI Analysis & Scorecard
- [ ] Define `ScorecardDto` (structured JSON output)
- [ ] Implement `AIService.analyzeTranscript()` (Gemini / OpenAI)
- [ ] Save scorecard to DB
- [ ] Notify candidate via WebSocket on completion

### Phase 5 — Talent Pool & Company Features
- [ ] Implement `CandidatesModule` (filtered queries by score, role)
- [ ] Highlight video generation (Cloudflare R2 integration)
- [ ] Company invite flow

### Phase 6 — Frontend UI
- [ ] Landing page (dark mode, developer-focused)
- [ ] Candidate onboarding & dashboard
- [ ] Interview room (WebRTC video + audio)
- [ ] Scorecard results page
- [ ] Company dashboard & talent pool browser

### Infrastructure
- [x] Run `prisma migrate dev --name init` — migration `20260414171124_init` applied ✓
- [ ] Set real Clerk keys in `.env.local` and backend `.env`
