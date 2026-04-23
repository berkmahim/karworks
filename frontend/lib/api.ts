/**
 * Lightweight server-side API client for calling the Nest.js backend from
 * Next.js Server Components or Server Actions.
 *
 * Always pass the Clerk session token so ClerkAuthGuard can verify the request.
 */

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

export interface InterviewListItem {
  id: string;
  status: InterviewStatus;
  createdAt: string;
  hasEvaluation: boolean;
  overallScore?: number | null;
  cvScore?: number | null;
  interviewScore?: number | null;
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
 * Client-side helper to create a new interview session and return its UUID.
 * Used by "Start AI Interview" / "Practise again" CTAs.
 */
export async function createInterview(token: string): Promise<string> {
  const res = await fetch(`${BACKEND_URL}/interviews`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({}),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Could not start interview (${res.status}): ${body}`);
  }
  const data = (await res.json()) as { id: string };
  return data.id;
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
 * Builds the ElevenLabs `dynamicVariables` record from a UserProfile and
 * (optionally) a CV analysis. The CV analysis fields are summarised into a
 * single string so the ElevenLabs interviewer can ruthlessly target the
 * candidate's declared weaknesses.
 *
 * These are injected into the AI agent's prompt at session start.
 */
export function buildDynamicVariables(
  profile: UserProfile | null,
  cvAnalysis: CvAnalysis | null = null,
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

  return {
    candidate_target_role:    profile.targetRole      ?? "Software Developer",
    candidate_seniority:      profile.experienceLevel ?? "Mid",
    candidate_tech_stack:     (profile.techStack ?? []).join(", ") || "Not specified",
    interview_type:           profile.interviewType   ?? "Technical",
    interview_language:       profile.interviewLanguage ?? "English",
    candidate_experience_summary: profile.experiences
      .slice(0, 3)
      .map((e) => `${e.role} at ${e.company}${e.endDate ? "" : " (current)"}`)
      .join("; ") || "No experience listed",
    candidate_education:      profile.education[0]?.school ?? "Not specified",
    candidate_projects_count: profile.projects.length,
    candidate_cv_analysis:    cvSummary,
  };
}
