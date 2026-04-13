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
* **Theme:** Developer-focused Dark Mode by default.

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

## 🚦 Development Rules (Vibecoding Standards)
1. **Contract-First:** DTOs and Interfaces MUST be designed and approved before writing business logic.
2. **Error Handling:** Comprehensive try-catch blocks and logging are mandatory in all services and routes.
3. **UI/UX Focus:** All interfaces must be responsive, modern, and accessible.