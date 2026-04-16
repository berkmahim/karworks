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

/**
 * Builds the ElevenLabs `dynamicVariables` record from a UserProfile.
 * These are injected into the AI agent's prompt at session start.
 */
export function buildDynamicVariables(
  profile: UserProfile | null,
): Record<string, string | number | boolean> {
  if (!profile) return {};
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
  };
}
