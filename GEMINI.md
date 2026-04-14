# Gemini CLI Context: AI-Powered Tech Interview Platform

This document provides essential context and instructions for AI agents interacting with the "karworks" project.

## 🚀 Project Overview
A dual-sided SaaS platform revolutionizing tech hiring via AI-driven "Tech Lead" interviews. 
- **B2C (Candidates):** Free interview coach with real-time, zero-latency video/audio interviews (OpenAI Realtime API).
- **B2B (Companies):** Smart talent pool with auto-generated highlight reels and objective AI evaluations (Scorecards).

### Current Status (Phase 1 Complete)
- Root structure, Auth (Clerk), and User foundation are established.
- Backend (NestJS) and Frontend (Next.js) are initialized and verified.
- Database schema (Prisma/Postgres) is in place with `User`, `JobPosting`, `Interview`, and `Scorecard` models.

---

## 🛠️ Tech Stack

### Frontend (`/frontend`)
- **Framework:** Next.js 16 (App Router)
- **Language:** TypeScript (Strict)
- **Styling:** Tailwind CSS 4 + Shadcn UI
- **Auth:** Clerk (@clerk/nextjs)

### Backend (`/backend`)
- **Framework:** NestJS 11
- **ORM:** Prisma (PostgreSQL)
- **API Documentation:** Swagger (@nestjs/swagger) at `/api/docs`
- **Auth:** Clerk (@clerk/backend) with custom `ClerkAuthGuard`
- **Validation:** `class-validator` + `class-transformer` (Global `ValidationPipe`)

---

## 🚦 Development Conventions

### 1. Contract-First Development
Always define and review DTOs and Interfaces **before** implementing business logic. 
- Backend DTOs must be located in `src/<module>/dto/` and annotated with `@ApiProperty()` for Swagger and validation decorators.

### 2. Backend Strictness
- **Validation:** Every request payload must be validated via DTOs.
- **Error Handling:** Use global filters or consistent try-catch blocks with proper NestJS `HttpException` subclasses.
- **Auth:** Protect routes using `@UseGuards(ClerkAuthGuard)`. Decoded user data is available at `request.auth`.

### 3. Database Patterns
- Use the **PrismaRepository** pattern within services.
- Always run `npx prisma generate` after schema changes to update types.

### 4. UI/UX Standards
- **Dark Mode:** Developer-focused dark mode by default.
- **Responsive:** Mobile-first or fully responsive desktop interfaces.

---

## 🏃 Running the Project

### Prerequisites
- Node.js 20+
- Docker (for PostgreSQL/Redis)
- Clerk API Keys (`.env` files)

### Backend Setup
```bash
cd backend
npm install
# Ensure DATABASE_URL is set in .env
npx prisma generate
npx prisma migrate dev
npm run start:dev
```
- **API Docs:** http://localhost:3000/api/docs

### Frontend Setup
```bash
cd frontend
npm install
# Ensure NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY is set in .env.local
npm run dev
```
- **URL:** http://localhost:3001

---

## 📂 Key Directories
- `backend/src/`: Core logic, divided by feature modules (users, prisma, common).
- `frontend/app/`: Next.js App Router pages and layouts.
- `docs/`: Architecture diagrams and detailed module specifications.
- `prisma/schema.prisma`: Source of truth for the database schema.

## 🤖 Agent Instructions
- **Consult `docs/architecture.md`** before making structural changes.
- **Maintain Swagger documentation** by adding `@ApiTags` and `@ApiOperation` to new controllers.
- **Follow Vibecoding Standards:** Focus on clean, typed, and well-documented code.
