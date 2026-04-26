/**
 * Lightweight server-side API client for calling the Nest.js backend from
 * Next.js Server Components or Server Actions.
 *
 * Always pass the Clerk session token so ClerkAuthGuard can verify the request.
 */

import { formatPlanForPrompt, getInterviewPlan } from "./interview-plan";

export interface EducationItem {
  id: string;
  school: string;
  degree?: string | null;
  fieldOfStudy?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  activities?: string | null;
}

export interface ExperienceItem {
  id: string;
  company: string;
  role: string;
  startDate?: string | null;
  endDate?: string | null;
  description?: string | null;
}

export interface ProjectItem {
  id: string;
  name: string;
  role?: string | null;
  description?: string | null;
  url?: string | null;
}

export interface UserProfile {
  id: string;
  email: string;
  role: string;
  bio?: string | null;
  targetRole?: string | null;
  techStack?: string[];
  experienceLevel?: string | null;
  githubUrl?: string | null;
  resumeUrl?: string | null;
  hasResume?: boolean;
  interviewLanguage: string;
  interviewType: string;
  education: EducationItem[];
  experiences: ExperienceItem[];
  projects: ProjectItem[];
  createdAt: string;
  updatedAt: string;
}

const BACKEND_URL =
  process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:3000";

/**
 * Fetches the platform user record for a given Clerk userId.
 * Returns null if the request fails (e.g. user not yet synced to DB).
 */
export async function fetchUserProfile(
  userId: string,
  token: string,
): Promise<UserProfile | null> {
  try {
    const res = await fetch(`${BACKEND_URL}/users/${userId}`, {
      headers: { Authorization: `Bearer ${token}` },
      // No-store so the dashboard always shows the latest profile state
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as UserProfile;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Deep Evaluation Scorecard
// ---------------------------------------------------------------------------

export interface InterviewEvaluation {
  id: string;
  interviewId: string;
  cvScore: number;
  interviewScore: number;
  overallScore: number;
  pros: string[];
  cons: string[];
  cvDiscrepancies: string[];
  hiddenStrengths: string[];
  detailedFeedback: string;
  createdAt: string;
}

/**
 * Fetches the persisted evaluation for a given interview.
 * Returns null if the evaluation has not been produced yet (404).
 */
export async function fetchEvaluation(
  interviewId: string,
  token: string,
): Promise<InterviewEvaluation | null> {
  try {
    const res = await fetch(`${BACKEND_URL}/interviews/${interviewId}/evaluation`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as InterviewEvaluation;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Interview list (dashboard tiles)
// ---------------------------------------------------------------------------

export type InterviewStatus =
  | "PENDING"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "FAILED";

export type InterviewTopic =
  | "REACT"
  | "JAVASCRIPT"
  | "FRONTEND"
  | "BACKEND"
  | "ARCHITECTURE"
  | "JAVA_BACKEND";

export type InterviewDifficulty = "BEGINNER" | "INTERMEDIATE" | "ADVANCED";

/**
 * Single source of truth for the user-facing labels of every topic. Reused by
 * the picker, the dashboard table, the LinkedIn share copy, and the OG image
 * so renaming a topic only touches one place.
 */
export const INTERVIEW_TOPIC_LABELS: Record<InterviewTopic, string> = {
  REACT: "React",
  JAVASCRIPT: "JavaScript",
  FRONTEND: "Frontend",
  BACKEND: "Backend",
  ARCHITECTURE: "Architecture",
  JAVA_BACKEND: "Java Backend",
};

export const INTERVIEW_DIFFICULTY_LABELS: Record<InterviewDifficulty, string> =
  {
    BEGINNER: "Beginner",
    INTERMEDIATE: "Intermediate",
    ADVANCED: "Advanced",
  };

export interface InterviewListItem {
  id: string;
  status: InterviewStatus;
  createdAt: string;
  hasEvaluation: boolean;
  overallScore?: number | null;
  cvScore?: number | null;
  interviewScore?: number | null;
  topic?: InterviewTopic | null;
  difficulty?: InterviewDifficulty | null;
}

export interface InterviewSession {
  id: string;
  candidateId: string;
  jobId?: string | null;
  status: InterviewStatus;
  topic?: InterviewTopic | null;
  difficulty?: InterviewDifficulty | null;
  // Per-interview overrides set on the picker. When null/empty, the
  // dynamic-variable builder falls back to the candidate's profile.
  targetRoleOverride?: string | null;
  seniorityOverride?: string | null;
  techStackOverride?: string[];
  languageOverride?: string | null;
  createdAt: string;
}

/**
 * Fetches the caller's interviews, newest first. Returns an empty array if the
 * request fails so the dashboard can still render.
 */
export async function fetchInterviews(
  token: string,
): Promise<InterviewListItem[]> {
  try {
    const res = await fetch(`${BACKEND_URL}/interviews`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!res.ok) return [];
    return (await res.json()) as InterviewListItem[];
  } catch {
    return [];
  }
}

/**
 * Configuration the candidate picks before their interview starts.
 *
 * `topic` and `difficulty` are required — the picker UI enforces this and
 * the backend validates against the matching Prisma enums.
 *
 * The four override fields are optional; the picker pre-fills them from the
 * candidate's profile and only sends them to the backend when the candidate
 * actually adjusted a value (i.e. the override differs from the profile).
 * That keeps the `Interview` row honest about what's a per-run override
 * vs. a profile-derived default.
 */
export interface NewInterviewConfig {
  topic: InterviewTopic;
  difficulty: InterviewDifficulty;
  targetRoleOverride?: string;
  seniorityOverride?: string;
  techStackOverride?: string[];
  languageOverride?: string;
}

/**
 * Client-side helper to create a new interview session and return its UUID.
 * Called from the pre-interview picker at `/interview/new` once the user has
 * chosen topic + difficulty.
 */
export async function createInterview(
  token: string,
  config: NewInterviewConfig,
): Promise<string> {
  const res = await fetch(`${BACKEND_URL}/interviews`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(config),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Could not start interview (${res.status}): ${body}`);
  }
  const data = (await res.json()) as { id: string };
  return data.id;
}

/**
 * Fetches a single interview owned by the caller. The live-session page uses
 * this to read the chosen topic + difficulty so it can pass them to the
 * ElevenLabs SDK as `dynamic_variables`.
 */
export async function fetchInterviewById(
  id: string,
  token: string,
): Promise<InterviewSession | null> {
  try {
    const res = await fetch(`${BACKEND_URL}/interviews/${id}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as InterviewSession;
  } catch {
    return null;
  }
}

/**
 * Public share-card data — strict whitelist returned by the backend's
 * `/public/interviews/:id` route. Safe to expose without authentication.
 */
export interface PublicInterview {
  id: string;
  overallScore: number;
  cvScore: number;
  interviewScore: number;
  topic?: InterviewTopic | null;
  difficulty?: InterviewDifficulty | null;
  evaluatedAt: string;
}

/**
 * Fetches the public share-card data for an interview. No auth — the share
 * URL is publicly accessible by design (the candidate posts it on LinkedIn).
 * Returns null when the interview is missing or has no evaluation yet.
 */
export async function fetchPublicInterview(
  id: string,
): Promise<PublicInterview | null> {
  try {
    const res = await fetch(`${BACKEND_URL}/public/interviews/${id}`, {
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as PublicInterview;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Global Career Report
// ---------------------------------------------------------------------------

export interface SkillMatrixEntry {
  skill: string;
  claimedLevel: string;
  verifiedLevel: string;
  status: "VERIFIED" | "PARTIALLY_VERIFIED" | "NOT_VERIFIED" | "EXCEEDS_CLAIM";
}

export interface GrowthGapEntry {
  area: string;
  selfAssessment: string;
  observed: string;
  recommendation: string;
}

export interface GlobalReport {
  id: string;
  userId: string;
  technicalIdentity: string;
  skillMatrix: SkillMatrixEntry[];
  growthGap: GrowthGapEntry[];
  roadmap: string[];
  executiveSummary: string;
  averageCvScore: number;
  averageInterviewScore: number;
  averageOverallScore: number;
  interviewCount: number;
  createdAt: string;
  updatedAt: string;
}

export async function fetchGlobalReport(
  token: string,
): Promise<GlobalReport | null> {
  try {
    const res = await fetch(`${BACKEND_URL}/reports/global`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!res.ok || res.status === 204) return null;
    return (await res.json()) as GlobalReport;
  } catch {
    return null;
  }
}

export async function generateGlobalReport(
  token: string,
): Promise<GlobalReport> {
  const res = await fetch(`${BACKEND_URL}/reports/global/generate`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Report generation failed (${res.status}): ${body}`);
  }
  return (await res.json()) as GlobalReport;
}

// ---------------------------------------------------------------------------
// CV Analysis (interactive web report)
// ---------------------------------------------------------------------------

export type RedFlagSeverity = "low" | "medium" | "high";

export interface CvRedFlag {
  flag: string;
  severity: RedFlagSeverity;
  defense: string;
}

export interface CvStarStory {
  project: string;
  situation: string;
  task: string;
  action: string;
  result: string;
}

export type PortfolioIdeaDifficulty = "easy" | "medium" | "hard";

export interface CvPortfolioIdea {
  title: string;
  description: string;
  difficulty: PortfolioIdeaDifficulty;
  skillsPracticed: string[];
  whyItHelps: string;
}

export interface CvLinkedInOptimization {
  headline: string;
  aboutSection: string;
  experienceBullets: string[];
}

export interface CvAnalysis {
  id: string;
  userId: string;
  overallScore: number;
  strengths: string[];
  weaknesses: string[];
  growthAreas: string[];
  projectFeedback: string;
  marketFit: string;

  // Extended "action & value" fields — every one is optional so historical
  // rows without them still render, and a malformed Gemini response that
  // dropped a section gracefully hides that card.
  atsScore?: number;
  atsMissingKeywords?: string[];
  redFlags?: CvRedFlag[];
  starStories?: CvStarStory[];
  portfolioIdeas?: CvPortfolioIdea[];
  linkedinOptimization?: CvLinkedInOptimization;

  createdAt: string;
}

/**
 * Fetches the authenticated user's LATEST CV analysis. Returns null when no
 * analysis has been produced yet (404 — user hasn't uploaded a CV).
 *
 * Consumed by the dashboard snapshot + ElevenLabs dynamic-variable builder,
 * which only ever care about the current picture.
 */
export async function fetchCvAnalysis(
  token: string,
): Promise<CvAnalysis | null> {
  try {
    const res = await fetch(`${BACKEND_URL}/users/me/cv-analysis`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as CvAnalysis;
  } catch {
    return null;
  }
}

/**
 * Fetches the full history of CV analyses for the authenticated user, newest
 * first. Returns an empty array when nothing has been produced yet. Powers
 * the `/resume-analysis` history list page.
 */
export async function fetchCvAnalyses(
  token: string,
): Promise<CvAnalysis[]> {
  try {
    const res = await fetch(`${BACKEND_URL}/users/me/cv-analyses`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!res.ok) return [];
    return (await res.json()) as CvAnalysis[];
  } catch {
    return [];
  }
}

/**
 * Fetches one specific CV analysis by id (scoped to the caller). Returns null
 * when the id does not belong to the authenticated user — the backend returns
 * 404 rather than leaking existence across accounts. Powers the
 * `/resume-analysis/[id]` detail page.
 */
export async function fetchCvAnalysisById(
  id: string,
  token: string,
): Promise<CvAnalysis | null> {
  try {
    const res = await fetch(`${BACKEND_URL}/users/me/cv-analyses/${id}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as CvAnalysis;
  } catch {
    return null;
  }
}

/** Re-runs the analysis pipeline against the stored CV text. */
export async function regenerateCvAnalysis(
  token: string,
): Promise<CvAnalysis> {
  const res = await fetch(`${BACKEND_URL}/users/me/cv-analysis/regenerate`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Could not regenerate CV analysis (${res.status}): ${body}`);
  }
  return (await res.json()) as CvAnalysis;
}

/**
 * Builds the ElevenLabs `dynamicVariables` record from a UserProfile, the
 * pre-interview session config, and (optionally) a CV analysis. The CV
 * fields are summarised into a single string so the ElevenLabs interviewer
 * can ruthlessly target the candidate's declared weaknesses.
 *
 * These are injected into the AI agent's prompt at session start. The agent
 * prompt template should reference them with `{{interview_topic}}`,
 * `{{interview_difficulty}}`, etc.
 */
export function buildDynamicVariables(
  profile: UserProfile | null,
  cvAnalysis: CvAnalysis | null = null,
  session: InterviewSession | null = null,
): Record<string, string | number | boolean> {
  if (!profile) return {};

  const cvSummary = cvAnalysis
    ? [
        `Overall CV score: ${cvAnalysis.overallScore}/100.`,
        `Strengths: ${cvAnalysis.strengths.slice(0, 3).join("; ") || "none listed"}.`,
        `Weaknesses to probe: ${cvAnalysis.weaknesses.slice(0, 3).join("; ") || "none listed"}.`,
        `Growth areas: ${cvAnalysis.growthAreas.slice(0, 3).join("; ") || "none listed"}.`,
        `Market fit: ${cvAnalysis.marketFit.slice(0, 280)}`,
      ].join(" ")
    : "No CV analysis on file — focus on declared experience and drill hard on claims.";

  const topicLabel = session?.topic
    ? INTERVIEW_TOPIC_LABELS[session.topic]
    : "General software engineering";
  const difficultyLabel = session?.difficulty
    ? INTERVIEW_DIFFICULTY_LABELS[session.difficulty]
    : "Intermediate";

  const plan = getInterviewPlan(session?.topic, session?.difficulty);
  const interviewPlan = formatPlanForPrompt(plan);

  // Per-interview overrides win over profile values, which win over the
  // hard-coded default. An empty-string or empty-array override is treated
  // as "no override" so the candidate can't accidentally blank the agent.
  const overrideTechStack =
    session?.techStackOverride && session.techStackOverride.length > 0
      ? session.techStackOverride
      : null;

  return {
    candidate_target_role:
      session?.targetRoleOverride ||
      profile.targetRole ||
      "Software Developer",
    candidate_seniority:
      session?.seniorityOverride ||
      profile.experienceLevel ||
      "Mid",
    candidate_tech_stack:
      (overrideTechStack ?? profile.techStack ?? []).join(", ") ||
      "Not specified",
    interview_type:           profile.interviewType   ?? "Technical",
    interview_language:
      session?.languageOverride ||
      profile.interviewLanguage ||
      "English",
    interview_topic:          topicLabel,
    interview_difficulty:     difficultyLabel,
    candidate_experience_summary: profile.experiences
      .slice(0, 3)
      .map((e) => `${e.role} at ${e.company}${e.endDate ? "" : " (current)"}`)
      .join("; ") || "No experience listed",
    candidate_education:      profile.education[0]?.school ?? "Not specified",
    candidate_projects_count: profile.projects.length,
    candidate_cv_analysis:    cvSummary,

    // ── Interview plan (drives pacing + topic coverage) ─────────────────────
    // The agent's system prompt MUST reference these. See
    // frontend/lib/interview-plan.ts for the full design.
    interview_plan:                 interviewPlan,
    interview_subareas_count:       plan.subareas.length,
    max_followups_per_subarea:      plan.maxFollowupsPerSubarea,
    pivot_instruction:
      "If the candidate clearly does not know the current subarea (says 'I don't know', gives an unrelated answer, or asks you to define the term), give at most ONE short hint. If they still cannot answer, acknowledge briefly and move to the next subarea — do NOT keep rephrasing the same question.",
    closing_instruction:
      "After every subarea has been covered (or skipped per the pivot rule), thank the candidate by name, give one sentence of high-level appreciation, and end the session with: 'That wraps up our interview today. Thanks for your time.' Then IMMEDIATELY invoke the `end_call` system tool to terminate the session — do NOT wait for the candidate to reply, and do NOT start a new line of questioning after this point.",
  };
}
