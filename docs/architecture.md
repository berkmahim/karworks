# System Architecture: AI Video Interview Platform

## Overview

This document describes the high-level architecture and data flows of the AI Interview Platform. The system is designed around a real-time, low-latency audio/video interview experience backed by AI analysis.

---

## Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                         BROWSER CLIENT                          │
│                        (Next.js 14 App)                         │
│                                                                 │
│  ┌──────────────┐   ┌──────────────┐   ┌──────────────────┐    │
│  │  Candidate   │   │   Company    │   │  Interview Room  │    │
│  │   Dashboard  │   │   Dashboard  │   │  (WebRTC + UI)   │    │
│  └──────┬───────┘   └──────┬───────┘   └────────┬─────────┘    │
│         │                  │                    │               │
└─────────┼──────────────────┼────────────────────┼───────────────┘
          │  REST / HTTPS    │  REST / HTTPS       │ WebSocket
          ▼                  ▼                    ▼
┌─────────────────────────────────────────────────────────────────┐
│                      NEST.JS BACKEND API                        │
│                  (Controller-Service-Repository)                 │
│                                                                 │
│  ┌──────────────────┐  ┌───────────────────┐  ┌─────────────┐  │
│  │  AuthGuard       │  │  InterviewGateway │  │  REST APIs  │  │
│  │  (Clerk JWT)     │  │  (WebSocket)      │  │  (Swagger)  │  │
│  └──────────────────┘  └─────────┬─────────┘  └──────┬──────┘  │
│                                  │                   │          │
│  ┌────────────────────────────────────────────────────────────┐ │
│  │                     SERVICE LAYER                          │ │
│  │  InterviewService │ UserService │ JobService │ AIService   │ │
│  └──────────────────────────┬─────────────────────────────────┘ │
│                             │                                   │
│  ┌──────────────────────────▼─────────────────────────────────┐ │
│  │                   REPOSITORY LAYER (Prisma)                │ │
│  └──────────────────────────┬─────────────────────────────────┘ │
└─────────────────────────────┼───────────────────────────────────┘
                              │
          ┌───────────────────┼─────────────────────┐
          ▼                   ▼                     ▼
   ┌─────────────┐   ┌────────────────┐   ┌─────────────────┐
   │ PostgreSQL  │   │     Redis      │   │  Cloudflare R2  │
   │ (Prisma)    │   │ (Cache/Queue)  │   │ (Media Storage) │
   └─────────────┘   └────────────────┘   └─────────────────┘

          │ WebSocket (Realtime)          │ REST (Analysis)
          ▼                               ▼
   ┌─────────────────────┐       ┌─────────────────────┐
   │  OpenAI Realtime    │       │   OpenAI / Gemini   │
   │  API (Audio-Audio)  │       │   (Transcript       │
   │                     │       │    Analysis)        │
   └─────────────────────┘       └─────────────────────┘
```

---

## Request / Data Flows

### 1. Live Interview Flow

```
Candidate Browser
  │
  ├─[1] GET /api/interview/:id  ──► NestJS Backend
  │       (Auth: Clerk JWT)              │
  │                                      ├─ Validate session (Clerk Guard)
  │                                      ├─ Fetch interview context (Prisma)
  │                                      └─ Return session token
  │
  ├─[2] WebSocket connect  ────────► InterviewGateway (NestJS)
  │       ws://backend/interview            │
  │                                         ├─ Authenticate via JWT
  │                                         └─ Bridge to OpenAI Realtime
  │
  ├─[3] Audio/Video Stream ────────► OpenAI Realtime API
  │       (WebRTC audio track)             │
  │                                         └─ AI Audio Response ──► Browser
  │
  └─[4] Session End ──────────────► NestJS Backend
          (transcript saved)               │
                                           └─ Trigger Analysis Pipeline
```

### 2. Post-Interview Analysis Flow

```
NestJS AIService
  │
  ├─[1] Retrieve transcript from PostgreSQL
  ├─[2] Build structured prompt (role + CV context)
  ├─[3] POST to Gemini / OpenAI API
  ├─[4] Parse JSON scorecard response
  └─[5] Save scorecard to PostgreSQL ──► Notify candidate via WebSocket
```

### 3. Company Talent Discovery Flow

```
Company Dashboard (Next.js)
  │
  ├─[1] GET /api/candidates?minScore=80&role=React
  │       ──► CandidatesController
  │             ──► CandidateService.findFiltered()
  │                   ──► Prisma query (interviews joined with scores)
  │
  └─[2] GET /api/candidates/:id/highlights
          ──► Returns R2-signed URL for 3-min highlight video
```

---

## Module Structure (Backend)

```
backend/src/
├── auth/               # Clerk JWT validation guard
├── users/              # Candidate & Company user management
├── interviews/         # Interview session lifecycle
├── jobs/               # Job postings and company prompts
├── ai/                 # OpenAI Realtime bridge + Gemini analysis
├── candidates/         # Talent pool queries and scoring
└── common/
    ├── guards/         # AuthGuard, RolesGuard
    ├── interceptors/   # Logging, Transform
    ├── filters/        # Global exception filter
    └── dto/            # Shared DTOs
```

---

## Key Design Decisions

| Decision | Choice | Reason |
|---|---|---|
| Auth provider | Clerk | Handles B2B (org) + B2C (individual) roles out of the box |
| Realtime AI | OpenAI Realtime API | Audio-to-Audio: eliminates STT→LLM→TTS latency chain |
| Post-analysis AI | Gemini / OpenAI Chat | Structured JSON output from transcript |
| ORM | Prisma | Type-safe, migration-first, great DX with NestJS |
| Media storage | Cloudflare R2 | S3-compatible, cheaper egress than AWS S3 |
| API docs | Swagger (@nestjs/swagger) | Auto-generated from decorators; stays in sync |

---

## Environment Variables

| Variable | Used By | Description |
|---|---|---|
| `DATABASE_URL` | Backend (Prisma) | PostgreSQL connection string |
| `REDIS_URL` | Backend | Redis connection |
| `CLERK_SECRET_KEY` | Backend | Clerk server-side auth |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Frontend | Clerk client-side auth |
| `OPENAI_API_KEY` | Backend (AIService) | OpenAI Realtime + Chat |
| `GEMINI_API_KEY` | Backend (AIService) | Gemini analysis (optional) |
| `R2_ACCOUNT_ID` | Backend | Cloudflare R2 media storage |
| `R2_ACCESS_KEY_ID` | Backend | Cloudflare R2 credentials |
| `R2_SECRET_ACCESS_KEY` | Backend | Cloudflare R2 credentials |
