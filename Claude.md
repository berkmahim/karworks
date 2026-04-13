# Project: AI Video Interview Platform (AI-Tech-Lead)

## Build & Test Commands
- **Frontend (Next.js):** `cd frontend && npm run dev` | `npm run build`
- **Backend (Nest.js):** `cd backend && npm run start:dev` | `npm run build`
- **General:** Always run build commands after significant changes to check for type errors.

## Tech Stack & Standards
- **Frontend:** Next.js (App Router), TypeScript, Tailwind CSS, Shadcn UI.
- **Backend:** Nest.js, TypeScript, PostgreSQL (Prisma ORM), Redis.
- **Auth:** Clerk (Managed Auth).
- **AI:** OpenAI Realtime API (Audio-to-Audio), Gemini (Analysis).
- **Coding Style:** - Strict TypeScript (no 'any').
  - Functional components with Hooks in Frontend.
  - Controller-Service-Repository pattern in Backend.
  - Use DTOs for all data transfers.

## Vibecoding Rules (Mandatory)
1. **Task Tracking:** Maintain `TODO.md` in the root. Update it automatically after every task (Move to Done).
2. **Documentation:** Every new function/class must be documented in `docs/` folder explaining its purpose and logic.
3. **Contract-First:** Define Interfaces and DTOs before implementing logic.
4. **Error Logging:** Implement detailed try-catch blocks with `console.error` in every service/route.

## Project Structure
- `/frontend`: Next.js application
- `/backend`: Nest.js application
- `/docs`: Project documentation and architecture details
- `TODO.md`: Current progress tracker



# Project: AI Video Interview Platform (AI-Tech-Lead)

## Build & Test Commands
- **Frontend (Next.js):** `cd frontend && npm run dev` | `npm run build`
- **Backend (Nest.js):** `cd backend && npm run start:dev` | `npm run build`
- **General:** Always run build commands after significant changes to check for type errors.

## Tech Stack & Standards
- **Frontend:** Next.js (App Router), TypeScript, Tailwind CSS, Shadcn UI.
- **Backend:** Nest.js, TypeScript, PostgreSQL (Prisma ORM), Redis.
- **Auth:** Clerk (Managed Auth).
- **AI:** OpenAI Realtime API (Audio-to-Audio), Gemini (Analysis).
- **Coding Style:** - Strict TypeScript (no 'any').
  - Functional components with Hooks in Frontend.
  - Controller-Service-Repository pattern in Backend.

## Backend (Nest.js) Strict Rules 🚨
- **Decorators First:** You MUST use Nest.js decorators heavily (`@Controller()`, `@Injectable()`, `@UseGuards()`, etc.).
- **DTOs & Validation:** Use `class-validator` (e.g., `@IsString()`, `@IsOptional()`) and `class-transformer` decorators for ALL Data Transfer Objects. Do not write manual validation logic.
- **Swagger API Docs (Mandatory):** You MUST use Swagger decorators (e.g., `@ApiProperty()`, `@ApiOperation()`, `@ApiResponse()`, `@ApiTags()`) on EVERY Controller class/route and EVERY DTO property. APIs must be fully self-documenting.
- **No Legacy Express:** Do not write legacy Express.js style middleware or route handlers (`req, res`). Use Nest.js Guards, Interceptors, and built-in Exception Filters.

## Vibecoding Rules (Mandatory)
1. **Task Tracking:** Maintain `TODO.md` in the root. Update it automatically after every task (Move to Done).
2. **Documentation:** Every new function/class must be documented in `docs/` folder explaining its purpose and logic.
3. **Contract-First:** Define Interfaces and DTOs before implementing logic.
4. **Error Logging:** Implement detailed try-catch blocks. In Nest.js, strictly use the built-in `Logger` class or custom Exception Filters instead of plain `console.error`.

## Project Structure
- `/frontend`: Next.js application
- `/backend`: Nest.js application
- `/docs`: Project documentation and architecture details
- `TODO.md`: Current progress tracker