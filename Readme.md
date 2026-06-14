# AI-Powered Tech Interview Platform 🚀

## 📖 Project Vision
This project is a dual-sided SaaS platform aiming to revolutionize the hiring process in the software industry. 
Instead of traditional CV screening and lengthy HR interviews, we are building an ecosystem where candidates undergo real-time, zero-latency video interviews with an AI-driven "Tech Lead". Companies can then filter and discover top-tier talent based on these objective AI evaluations.

---

## 👥 User Flows & Core Features

### 1. Candidate Flow (B2C - Software Developers)
For candidates, this platform serves as a completely free "Interview Coach" and a stage to showcase their true skills.
* **Frictionless Onboarding:** One-click login via GitHub or LinkedIn using Clerk integration.
* **Dynamic Interview Generation (RAG):** The system parses the candidate's CV and the target role (e.g., React Developer). It doesn't ask static questions; it generates dynamic, crisis-scenario questions based on their specific experience and GitHub repositories.
* **Real-Time Video Interview:** Zero-latency audio/video interviews powered by WebRTC and OpenAI Realtime API. The AI detects pauses and breathing, reacting naturally and interrupting just like a real human interviewer.
* **Detailed Feedback Scorecard:** Immediately after the interview, the candidate receives a comprehensive breakdown (e.g., Technical Knowledge: 85%, Communication: 70%, Crisis Management: 60%) along with actionable advice for improvement.

### 2. Company Flow (B2B - HR Professionals & Tech Leads)
For companies, this platform is a smart talent pool that eliminates the time-to-hire costs associated with screening hundreds of candidates.
* **Custom Job Prompts:** Companies can give specific directives to the AI when creating a job posting (e.g., "Push the candidate hard on problem-solving in microservice architectures").
* **Smart Talent Pool:** Instead of piles of CVs, companies browse candidates who have already been interviewed and passed a specific threshold (e.g., 80+ score).
* **Highlight Videos:** Recruiters don't need to watch a 40-minute recording. The system provides 3-minute auto-generated highlight reels showcasing the candidate's best answers and critical moments.
* **Direct Invites:** Companies can invite top candidates to a final human-to-human interview with a single click.

---

## 🏗️ Technical Architecture & Tech Stack

The project is built on a modern, strictly-typed infrastructure designed for maximum performance, scalability, and real-time processing.

### Frontend (User Interface)
* **Framework:** Next.js 14+ (App Router)
* **Language:** TypeScript (Strict Mode)
* **Styling:** Tailwind CSS & Shadcn UI
* **Theme:** Karworks Evidence UI — light/dark semantic token system with a monochrome app accent by default and an optional green preset.

### Backend (Server & Business Logic)
* **Framework:** Nest.js
* **Language:** TypeScript
* **Real-Time Communication:** WebSockets / SignalR (to manage the live interview stream)
* **Database:** PostgreSQL (with Prisma ORM for relational data)
* **Caching & Rate Limiting:** Redis

### AI Engine
* **Live Interview (Audio/Video):** OpenAI Realtime API (Audio-to-Audio model to eliminate STT/TTS latency).
* **Post-Interview Analysis:** OpenAI api (to analyze the interview transcript and output a detailed, structured JSON scorecard).

### Infrastructure & Security
* **Authentication:** Clerk (Handling both B2B and B2C roles seamlessly).
* **Media Storage:** Cloudflare R2 (for resumes and highlight videos).

---

## 🎨 Karworks Design Language

The product UI follows the `Login.html` visual system: an evidence-led SaaS interface for candidates, recruiters, and technical evaluators. It should feel calm, precise, and operational rather than decorative or marketing-heavy, in both light and dark modes.

### Core Principles
* **Theme-aware executive workspace:** Use semantic tokens as the baseline (`bg-background`, `bg-card`, `text-foreground`, `border-border`). Dark mode uses near-black zinc command-center surfaces; light mode uses clean graphite-on-white workspace surfaces.
* **Monochrome is the active app accent:** Primary actions, active navigation, focus states, badges, charts, and key progress states should use semantic tokens (`primary`, `success`, `warning`, `danger`, `chart-*`). Do not use raw emerald/green utilities in dashboard or shared app components. The previous green direction is preserved as a centralized preset via `data-accent="green"` on `<html>`.
* **Glass panels, not heavy cards:** Main surfaces should look like translucent panels with 10-12px radius, thin borders, and quiet depth. Do not nest cards inside cards unless a component is genuinely repeated or framed.
* **Blue and amber are semantic only:** Blue is reserved for secondary intelligence/data accents; amber is reserved for warnings, credits, incomplete setup, and caution states. Red remains destructive/error.
* **Compact product UI:** App screens are work surfaces. Prefer dense, scannable layouts, icon-led controls, and short labels over hero-scale marketing composition.

### Implementation Rules
* Start from shared primitives in `frontend/components/ui/` and the shell in `frontend/components/layout/`; do not restyle every page from scratch.
* Global tokens live in `frontend/app/globals.css`. Use `bg-background`, `bg-card`, `text-foreground`, `text-muted-foreground`, `border-border`, `bg-muted`, and `text-primary` before reaching for raw colors. Avoid hard-coded `bg-zinc-950`, `text-white`, `border-white/10`, and `bg-black/*` in reusable app-shell components unless a page is intentionally dark-only.
* Public/auth pages use the split-screen `Login.html` pattern: brand proof on the left, focused auth/action panel on the right, subtle grid background, and token-controlled action accents.
* Auth and onboarding flows should be two-column decision surfaces on desktop: narrative/proof on the left, one focused action panel on the right. On mobile, stack the action panel first enough that the primary task is never buried.
* App dashboards should be command-center layouts: a large status hero, a compact readiness/status rail, a KPI strip, an action cockpit, and a performance/history region. Avoid returning to a simple list of unrelated cards.
* Primary actions should be full action tiles when they start a workflow, not small isolated buttons. Reserve small buttons for local commands inside an already focused panel.
* Tables and charts must use the shared data-display primitives in `frontend/components/ui/data-display.tsx` and table primitives in `frontend/components/ui/table.tsx`. Do not hand-roll table cells, score badges, chart cards, or empty states inside feature components.
* Clerk embeds must be styled through `appearance` variables/elements so their cards, buttons, labels, and social providers match the app shell.
* Radius should stay practical (`rounded-lg`, `rounded-xl`); avoid oversized pill/card shapes except for badges and avatars.
* Use Lucide icons inside buttons and compact controls where possible. Avoid visible instructional text about UI mechanics.

### Reference Surfaces
* `frontend/app/page.tsx` — homepage and login-oriented hero.
* `frontend/app/sign-in/[[...sign-in]]/page.tsx` and `frontend/app/sign-up/[[...sign-up]]/page.tsx` — Clerk auth styling.
* `frontend/app/onboarding/page.tsx` — split role-selection decision surface.
* `frontend/app/(app)/dashboard/page.tsx` — command-center app layout with hero, readiness, action cockpit, and performance regions.
* `frontend/app/globals.css` — canonical color tokens and utility surfaces (`kw-grid-bg`, `kw-panel`, `kw-surface`).
* `frontend/components/ui/data-display.tsx` — reusable table/chart shells, metrics, empty states, and score tokens.
* `frontend/components/layout/` — app shell, sidebar, and top navigation patterns.

---

## 🚦 Development Rules (Vibecoding Standards)
1. **Contract-First:** DTOs and Interfaces MUST be designed and approved before writing business logic.
2. **Error Handling:** Comprehensive try-catch blocks and logging are mandatory in all services and routes.
3. **UI/UX Focus:** All interfaces must be responsive, modern, and accessible.
