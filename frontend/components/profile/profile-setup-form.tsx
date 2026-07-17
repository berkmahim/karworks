"use client";

import { useState, useRef, useEffect, useCallback, KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { useAuth, useUser } from "@clerk/nextjs";
import type { UserProfile } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { InfoHint } from "@/components/ui/info-hint";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  BrainCircuit,
  X,
  Plus,
  Trash2,
  Loader2,
  Link2,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  CheckCircle,
  UploadCloud,
  FileText,
  AlertCircle,
  Mic,
  Gauge,
  UserCog,
} from "lucide-react";
import { motion } from "framer-motion";
// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const ACCENT = "oklch(0.62 0.19 264)";
const ACCENT_2 = "oklch(0.58 0.16 296)";

const EXPERIENCE_LEVELS = [
  "Junior",
  "Mid",
  "Senior",
  "Staff",
  "Principal",
] as const;
const INTERVIEW_TYPES = ["Technical", "Behavioral", "Mixed"] as const;
type InterviewTypeOption = (typeof INTERVIEW_TYPES)[number];
const LANGUAGES = [
  "English",
  "Turkish",
  "German",
  "French",
  "Spanish",
] as const;
const TOTAL_STEPS = 3;

const STEP_LABELS = [
  "Core Identity",
  "Experience & Projects",
  "Education & Social",
] as const;

type ProfileRelation = {
  id?: string;
};

const hasProfileData = (profile: UserProfile): boolean =>
  Boolean(
    profile.targetRole ||
    profile.experienceLevel ||
    profile.techStack?.length ||
    profile.bio ||
    profile.githubUrl ||
    profile.hasResume ||
    profile.experiences?.length ||
    profile.projects?.length ||
    profile.education?.length,
  );

function stripBlankRelationFields<T extends ProfileRelation>(
  entry: T,
): Partial<T> {
  const cleaned: Partial<T> = {};
  for (const key of Object.keys(entry) as Array<keyof T>) {
    const value = entry[key];
    if (typeof value === "string") {
      const trimmed = value.trim();
      if (trimmed) cleaned[key] = trimmed as T[keyof T];
    } else if (value !== undefined) {
      cleaned[key] = value;
    }
  }
  return cleaned;
}

// ---------------------------------------------------------------------------
// Sub-types
// ---------------------------------------------------------------------------

// `id` is present on entries hydrated from the DB and absent on entries
// the user just added. Sending it back lets the server reconcile by row
// id (update in place) instead of churning ids with delete-all+recreate.

interface ExperienceEntry {
  id?: string;
  company: string;
  role: string;
  startDate: string;
  endDate: string;
  description: string;
}

interface ProjectEntry {
  id?: string;
  name: string;
  role: string;
  description: string;
  url: string;
}

interface EducationEntry {
  id?: string;
  school: string;
  degree: string;
  fieldOfStudy: string;
  startDate: string;
  endDate: string;
  activities: string;
}

const emptyExperience = (): ExperienceEntry => ({
  company: "",
  role: "",
  startDate: "",
  endDate: "",
  description: "",
});

const emptyProject = (): ProjectEntry => ({
  name: "",
  role: "",
  description: "",
  url: "",
});

const emptyEducation = (): EducationEntry => ({
  school: "",
  degree: "",
  fieldOfStudy: "",
  startDate: "",
  endDate: "",
  activities: "",
});

// ---------------------------------------------------------------------------
// Small reusable pieces
// ---------------------------------------------------------------------------

function StepIndicator({ current }: { current: number }) {
  return (
    <div className="flex items-center gap-2">
      {STEP_LABELS.map((label, i) => {
        const idx = i + 1;
        const done = idx < current;
        const active = idx === current;
        return (
          <div key={label} className="flex items-center gap-2">
            <div className="flex items-center gap-1.5">
              <div
                className={[
                  "w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold transition-colors",
                  done
                    ? "bg-primary text-foreground"
                    : active
                      ? "bg-primary/20 border border-primary/50 text-primary"
                      : "bg-muted border border-border text-muted-foreground/60",
                ].join(" ")}
              >
                {done ? <CheckCircle2 className="w-3.5 h-3.5" /> : idx}
              </div>
              <span
                className={[
                  "text-xs hidden sm:block",
                  active ? "text-foreground" : "text-muted-foreground/60",
                ].join(" ")}
              >
                {label}
              </span>
            </div>
            {i < STEP_LABELS.length - 1 && (
              <div
                className={["w-8 h-px", done ? "bg-primary" : "bg-border"].join(
                  " ",
                )}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

/**
 * ProfileSetupForm — a 3-step "Interview Preparation Wizard".
 *
 * Step 1: Core Identity (target role, seniority, tech stack, interview preferences)
 * Step 2: Experience & Projects (dynamic add/remove rows)
 * Step 3: Education & Social (education rows, bio, GitHub URL)
 *
 * Each step can be skipped individually. The full profile is submitted on the
 * final step's "Save & Finish" button. Intermediate "Next" buttons do not
 * hit the network — data accumulates locally until the final submit.
 */
export function ProfileSetupForm() {
  const router = useRouter();
  const { getToken } = useAuth();
  const { user } = useUser();

  // ── Step state ─────────────────────────────────────────────────────────

  const [step, setStep] = useState(1);
  const [isHydrated, setIsHydrated] = useState(false);
  const [hasSavedProfile, setHasSavedProfile] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);

  // ── Step 1 — Core Identity ─────────────────────────────────────────────

  const [targetRole, setTargetRole] = useState("");
  const [experienceLevel, setExperienceLevel] = useState("Junior");
  const [techStack, setTechStack] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState("");
  const [interviewType, setInterviewType] = useState("Technical");
  const [interviewLanguage, setInterviewLanguage] = useState("English");
  const tagInputRef = useRef<HTMLInputElement>(null);

  // ── Step 2 — Experience & Projects ────────────────────────────────────

  const [experiences, setExperiences] = useState<ExperienceEntry[]>([]);
  const [projects, setProjects] = useState<ProjectEntry[]>([]);

  // ── Step 3 — Education & Social ────────────────────────────────────────

  const [educationList, setEducationList] = useState<EducationEntry[]>([]);
  const [bio, setBio] = useState("");
  const [githubUrl, setGithubUrl] = useState("");

  // ── Submission state ───────────────────────────────────────────────────

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // ── Hydrate from DB when editing an existing profile ──────────────────

  const applyProfile = useCallback((profile: UserProfile) => {
    setTargetRole(profile.targetRole ?? "");
    setExperienceLevel(profile.experienceLevel ?? "Junior");
    setTechStack(profile.techStack ?? []);
    setInterviewType(
      INTERVIEW_TYPES.includes(profile.interviewType as InterviewTypeOption)
        ? (profile.interviewType as InterviewTypeOption)
        : "Technical",
    );
    setInterviewLanguage(profile.interviewLanguage ?? "English");
    setBio(profile.bio ?? "");
    setGithubUrl(profile.githubUrl ?? "");
    setLastSavedAt(profile.updatedAt ?? null);
    setHasSavedProfile(hasProfileData(profile));

    setExperiences(
      (profile.experiences ?? []).map((e) => ({
        id: e.id,
        company: e.company ?? "",
        role: e.role ?? "",
        startDate: e.startDate ?? "",
        endDate: e.endDate ?? "",
        description: e.description ?? "",
      })),
    );
    setProjects(
      (profile.projects ?? []).map((p) => ({
        id: p.id,
        name: p.name ?? "",
        role: p.role ?? "",
        description: p.description ?? "",
        url: p.url ?? "",
      })),
    );
    setEducationList(
      (profile.education ?? []).map((e) => ({
        id: e.id,
        school: e.school ?? "",
        degree: e.degree ?? "",
        fieldOfStudy: e.fieldOfStudy ?? "",
        startDate: e.startDate ?? "",
        endDate: e.endDate ?? "",
        activities: e.activities ?? "",
      })),
    );
  }, []);

  const hydrateFromBackend = useCallback(async () => {
    if (!user) {
      setIsHydrated(true);
      return;
    }
    const token = await getToken();
    if (!token) {
      setIsHydrated(true);
      return;
    }

    const backendUrl =
      process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:3000";
    try {
      const res = await fetch(`${backendUrl}/users/${user.id}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      if (!res.ok) return;
      applyProfile((await res.json()) as UserProfile);
    } catch {
      // best-effort: new users without a DB record just see blank defaults
    } finally {
      setIsHydrated(true);
    }
  }, [applyProfile, user, getToken]);

  useEffect(() => {
    void hydrateFromBackend();
  }, [hydrateFromBackend]);

  // ── Tag input logic ────────────────────────────────────────────────────

  const addTag = (raw: string) => {
    const tag = raw.trim();
    if (tag && !techStack.includes(tag) && techStack.length < 20) {
      setTechStack((prev) => [...prev, tag]);
    }
    setTagInput("");
  };

  const handleTagKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addTag(tagInput);
    } else if (
      e.key === "Backspace" &&
      tagInput === "" &&
      techStack.length > 0
    ) {
      setTechStack((prev) => prev.slice(0, -1));
    }
  };

  // ── Experience helpers ─────────────────────────────────────────────────

  const updateExperience = (
    idx: number,
    field: keyof ExperienceEntry,
    value: string,
  ) => {
    setExperiences((prev) =>
      prev.map((e, i) => (i === idx ? { ...e, [field]: value } : e)),
    );
  };

  const updateProject = (
    idx: number,
    field: keyof ProjectEntry,
    value: string,
  ) => {
    setProjects((prev) =>
      prev.map((p, i) => (i === idx ? { ...p, [field]: value } : p)),
    );
  };

  const updateEducation = (
    idx: number,
    field: keyof EducationEntry,
    value: string,
  ) => {
    setEducationList((prev) =>
      prev.map((e, i) => (i === idx ? { ...e, [field]: value } : e)),
    );
  };

  // ── Final submission ───────────────────────────────────────────────────

  const handleSubmit = async () => {
    setIsSubmitting(true);
    setError(null);
    setSaveSuccess(false);

    try {
      const token = await getToken();
      if (!token) throw new Error("Not authenticated");

      const backendUrl =
        process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:3000";

      // Build payload. Profile fields are intentionally sent on every save so
      // returning users can edit values instead of only filling blanks.
      const payload: Record<string, unknown> = {};
      payload.targetRole = targetRole.trim();
      if (experienceLevel) payload.experienceLevel = experienceLevel;
      payload.techStack = techStack;
      if (interviewType) payload.interviewType = interviewType;
      if (interviewLanguage) payload.interviewLanguage = interviewLanguage;
      payload.bio = bio.trim();
      if (githubUrl.trim()) payload.githubUrl = githubUrl.trim();

      // Relational sections — always send (empty array clears the section)
      payload.education = educationList
        .filter((e) => e.school.trim())
        .map(stripBlankRelationFields);
      payload.experiences = experiences
        .filter((e) => e.company.trim() && e.role.trim())
        .map(stripBlankRelationFields);
      payload.projects = projects
        .filter((p) => p.name.trim())
        .map(stripBlankRelationFields);

      const res = await fetch(`${backendUrl}/users/profile`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Server error ${res.status}: ${text}`);
      }

      applyProfile((await res.json()) as UserProfile);
      setHasSavedProfile(true);
      setSaveSuccess(true);
      setIsSubmitting(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setIsSubmitting(false);
    }
  };

  // ── Navigation ─────────────────────────────────────────────────────────

  const goNext = () => setStep((s) => Math.min(s + 1, TOTAL_STEPS));
  const goBack = () => setStep((s) => Math.max(s - 1, 1));
  const handleSkipAll = () => router.push("/dashboard");
  const profileCompletion =
    [
      targetRole.trim(),
      techStack.length > 0,
      bio.trim(),
      githubUrl.trim(),
      experiences.length > 0,
      projects.length > 0,
      educationList.length > 0,
    ].filter(Boolean).length *
      14 +
    (techStack.length > 0 ? 2 : 0);

  // ── Render ─────────────────────────────────────────────────────────────

  if (!isHydrated) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-20">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
        <p className="text-sm text-muted-foreground">Loading your profile…</p>
      </div>
    );
  }

  return (
    <div
      className="grid gap-6 xl:grid-cols-[360px_1fr]"
      style={{
        ["--kw-accent" as string]: ACCENT,
        ["--kw-accent-2" as string]: ACCENT_2,
      }}
    >
      <aside className="grid content-start gap-4">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="relative overflow-hidden rounded-xl border border-border bg-card p-6"
        >
          <div
            className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full opacity-20 blur-3xl"
            style={{
              background: `linear-gradient(135deg, ${ACCENT}, ${ACCENT_2})`,
            }}
            aria-hidden
          />
          <div className="relative">
            <div
              className="mb-5 flex h-11 w-11 items-center justify-center rounded-lg"
              style={{
                background: `color-mix(in oklch, ${ACCENT} 10%, transparent)`,
              }}
            >
              <UserCog className="h-5 w-5" style={{ color: ACCENT }} />
            </div>
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              {hasSavedProfile ? "Profile" : "Initial setup"}
            </p>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
              {hasSavedProfile ? (
                <>
                  Edit your <span className="kw-gradient-text">profile</span>
                </>
              ) : (
                <>
                  Build your candidate{" "}
                  <span className="kw-gradient-text">profile</span>
                </>
              )}
            </h1>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              {hasSavedProfile
                ? "Your saved information is loaded below. Update any section and save changes when you are done."
                : "The AI uses this profile to tailor questions and compare interview performance against your background."}
            </p>
          </div>
        </motion.div>

        <div className="rounded-xl border border-border bg-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              Completion
            </span>
            <span className="text-sm font-semibold text-foreground">
              {Math.min(profileCompletion, 100)}%
            </span>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: `${Math.min(profileCompletion, 100)}%`,
                background: `linear-gradient(90deg, ${ACCENT}, ${ACCENT_2})`,
              }}
            />
          </div>
          <div className="mt-5 grid gap-3">
            <ProfileSignal
              label="Target role"
              done={Boolean(targetRole.trim())}
            />
            <ProfileSignal label="Tech stack" done={techStack.length > 0} />
            <ProfileSignal label="Experience" done={experiences.length > 0} />
            <ProfileSignal label="Portfolio" done={projects.length > 0} />
            <ProfileSignal label="Education" done={educationList.length > 0} />
          </div>
        </div>

        <div className="rounded-xl border border-border bg-muted/30 p-5">
          <div className="flex items-start gap-3">
            <Gauge className="mt-0.5 h-4 w-4 text-primary" />
            <div>
              <p className="text-sm font-medium text-foreground">Saved state</p>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                {lastSavedAt
                  ? `Last saved ${new Date(lastSavedAt).toLocaleDateString(
                      undefined,
                      {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      },
                    )}.`
                  : "No saved profile data found yet."}
              </p>
            </div>
          </div>
        </div>
      </aside>

      <section className="rounded-xl border border-border bg-card p-5 sm:p-6">
        <div className="mb-8 flex flex-col gap-4 border-b border-border pb-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <BrainCircuit className="h-5 w-5 text-primary" />
              <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                {hasSavedProfile
                  ? "Editable candidate profile"
                  : "Interview preparation setup"}
              </span>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              Step through each section. All fields are editable after save.
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <StepIndicator current={step} />
            <Button
              type="button"
              onClick={handleSubmit}
              disabled={isSubmitting}
              className="gap-2 rounded-lg"
            >
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              {isSubmitting ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </div>

        {/* ── Step 1: Core Identity ── */}
        {step === 1 && (
          <div className="flex flex-col gap-6">
            <SectionHeading
              step={1}
              title="Core Identity"
              subtitle="Tell the AI interviewer who you are and what you're going for."
            />

            {/* Target Role + Experience */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FieldGroup
                label="Target Role"
                hint="The job you're preparing for. The AI tailors its questions and difficulty to this role and compares your interview answers against what's expected of it."
              >
                <Input
                  placeholder="e.g. Senior .NET Developer"
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  className={inputCls}
                />
              </FieldGroup>

              <FieldGroup
                label="Seniority Level"
                hint="Your experience tier. Higher levels make the interviewer probe deeper and expect more autonomy and system-level thinking in your answers."
              >
                <Select
                  value={experienceLevel}
                  onValueChange={setExperienceLevel}
                >
                  <SelectTrigger className={selectTriggerCls}>
                    <SelectValue placeholder="Select level…" />
                  </SelectTrigger>
                  <SelectContent className={selectContentCls}>
                    {EXPERIENCE_LEVELS.map((l) => (
                      <SelectItem key={l} value={l} className={selectItemCls}>
                        {l}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FieldGroup>
            </div>

            {/* Tech Stack */}
            <FieldGroup
              label="Tech Stack"
              hint="Languages, frameworks, and tools you work with. The AI draws on these to ask technically relevant questions and to verify claimed skills during the interview."
            >
              <div
                className="min-h-[44px] flex flex-wrap items-center gap-2 rounded-md border border-border bg-muted/50 px-3 py-2 cursor-text focus-within:ring-2 focus-within:ring-primary/50 focus-within:border-primary/50 transition-colors"
                onClick={() => tagInputRef.current?.focus()}
              >
                {techStack.map((tag) => (
                  <Badge
                    key={tag}
                    className="gap-1 rounded-md bg-primary/15 border border-primary/30 text-primary hover:bg-primary/20 pr-1"
                  >
                    {tag}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setTechStack((p) => p.filter((t) => t !== tag));
                      }}
                      className="ml-0.5 rounded-full hover:text-foreground transition-colors"
                      aria-label={`Remove ${tag}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </Badge>
                ))}
                <input
                  ref={tagInputRef}
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={handleTagKeyDown}
                  onBlur={() => {
                    if (tagInput.trim()) addTag(tagInput);
                  }}
                  placeholder={
                    techStack.length === 0
                      ? "e.g. C#, .NET 8, Next.js — press Enter"
                      : ""
                  }
                  className="flex-1 min-w-[120px] bg-transparent text-sm text-foreground placeholder:text-muted-foreground/60 outline-none"
                />
              </div>
              <p className="text-xs text-muted-foreground/60">
                Enter or comma to add · Backspace to remove last
              </p>
            </FieldGroup>

            {/* Interview Preferences */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FieldGroup
                label="Interview Type"
                hint="The default focus for practice sessions: Technical (coding/concepts), Behavioral (past experience, soft skills), or Mixed (a blend)."
              >
                <Select value={interviewType} onValueChange={setInterviewType}>
                  <SelectTrigger className={selectTriggerCls}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className={selectContentCls}>
                    {INTERVIEW_TYPES.map((t) => (
                      <SelectItem key={t} value={t} className={selectItemCls}>
                        {t}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FieldGroup>

              <FieldGroup
                label="Preferred Language"
                hint="The language your AI interviewer speaks during voice interviews. This is the spoken interview language and is separate from the app's interface language in Settings."
              >
                <Select
                  value={interviewLanguage}
                  onValueChange={setInterviewLanguage}
                >
                  <SelectTrigger className={selectTriggerCls}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className={selectContentCls}>
                    {LANGUAGES.map((l) => (
                      <SelectItem key={l} value={l} className={selectItemCls}>
                        {l}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FieldGroup>
            </div>
          </div>
        )}

        {/* ── Step 2: Experience & Projects ── */}
        {step === 2 && (
          <div className="flex flex-col gap-8">
            <SectionHeading
              step={2}
              title="Experience & Projects"
              subtitle="Add your work history and portfolio. The AI uses this to ask relevant questions."
            />

            {/* Work Experience */}
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium text-foreground">
                  Work Experience
                </h3>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setExperiences((p) => [...p, emptyExperience()])
                  }
                  className="gap-1.5 rounded-lg text-xs border-border bg-muted/50 text-foreground hover:bg-muted"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Position
                </Button>
              </div>

              {experiences.length === 0 && (
                <EmptySlot label="No experience added yet — tap Add Position to start." />
              )}

              {experiences.map((exp, i) => (
                <RelationCard
                  key={i}
                  onRemove={() =>
                    setExperiences((p) => p.filter((_, j) => j !== i))
                  }
                  label={exp.company || `Position ${i + 1}`}
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <FieldGroup label="Company *">
                      <Input
                        placeholder="Acme Corp"
                        value={exp.company}
                        onChange={(e) =>
                          updateExperience(i, "company", e.target.value)
                        }
                        className={inputCls}
                      />
                    </FieldGroup>
                    <FieldGroup label="Role *">
                      <Input
                        placeholder="Software Engineer"
                        value={exp.role}
                        onChange={(e) =>
                          updateExperience(i, "role", e.target.value)
                        }
                        className={inputCls}
                      />
                    </FieldGroup>
                    <FieldGroup label="Start">
                      <Input
                        placeholder="2022-03"
                        value={exp.startDate}
                        onChange={(e) =>
                          updateExperience(i, "startDate", e.target.value)
                        }
                        className={inputCls}
                      />
                    </FieldGroup>
                    <FieldGroup label="End (leave blank if current)">
                      <Input
                        placeholder="2024-01"
                        value={exp.endDate}
                        onChange={(e) =>
                          updateExperience(i, "endDate", e.target.value)
                        }
                        className={inputCls}
                      />
                    </FieldGroup>
                  </div>
                  <FieldGroup label="Description">
                    <Textarea
                      placeholder="Key responsibilities and achievements…"
                      value={exp.description}
                      onChange={(e) =>
                        updateExperience(i, "description", e.target.value)
                      }
                      rows={2}
                      className={`${inputCls} resize-none`}
                    />
                  </FieldGroup>
                </RelationCard>
              ))}
            </div>

            {/* Projects */}
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium text-foreground">
                  Portfolio Projects
                </h3>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setProjects((p) => [...p, emptyProject()])}
                  className="gap-1.5 rounded-lg text-xs border-border bg-muted/50 text-foreground hover:bg-muted"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Project
                </Button>
              </div>

              {projects.length === 0 && (
                <EmptySlot label="No projects added yet — tap Add Project to start." />
              )}

              {projects.map((proj, i) => (
                <RelationCard
                  key={i}
                  onRemove={() =>
                    setProjects((p) => p.filter((_, j) => j !== i))
                  }
                  label={proj.name || `Project ${i + 1}`}
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <FieldGroup label="Project Name *">
                      <Input
                        placeholder="Karworks"
                        value={proj.name}
                        onChange={(e) =>
                          updateProject(i, "name", e.target.value)
                        }
                        className={inputCls}
                      />
                    </FieldGroup>
                    <FieldGroup label="Your Role">
                      <Input
                        placeholder="Full-stack Developer"
                        value={proj.role}
                        onChange={(e) =>
                          updateProject(i, "role", e.target.value)
                        }
                        className={inputCls}
                      />
                    </FieldGroup>
                    <FieldGroup label="URL">
                      <Input
                        placeholder="https://github.com/user/project"
                        value={proj.url}
                        onChange={(e) =>
                          updateProject(i, "url", e.target.value)
                        }
                        className={inputCls}
                      />
                    </FieldGroup>
                  </div>
                  <FieldGroup label="Description">
                    <Textarea
                      placeholder="What did you build and with what tech?"
                      value={proj.description}
                      onChange={(e) =>
                        updateProject(i, "description", e.target.value)
                      }
                      rows={2}
                      className={`${inputCls} resize-none`}
                    />
                  </FieldGroup>
                </RelationCard>
              ))}
            </div>
          </div>
        )}

        {/* ── Step 3: Education & Social ── */}
        {step === 3 && (
          <div className="flex flex-col gap-8">
            <SectionHeading
              step={3}
              title="Education & Social"
              subtitle="Add your academic background and online presence."
            />

            {/* Education */}
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium text-foreground">
                  Education
                </h3>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setEducationList((p) => [...p, emptyEducation()])
                  }
                  className="gap-1.5 rounded-lg text-xs border-border bg-muted/50 text-foreground hover:bg-muted"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Education
                </Button>
              </div>

              {educationList.length === 0 && (
                <EmptySlot label="No education added yet — tap Add Education to start." />
              )}

              {educationList.map((edu, i) => (
                <RelationCard
                  key={i}
                  onRemove={() =>
                    setEducationList((p) => p.filter((_, j) => j !== i))
                  }
                  label={edu.school || `Education ${i + 1}`}
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <FieldGroup label="School *">
                      <Input
                        placeholder="Kocaeli University"
                        value={edu.school}
                        onChange={(e) =>
                          updateEducation(i, "school", e.target.value)
                        }
                        className={inputCls}
                      />
                    </FieldGroup>
                    <FieldGroup label="Field of Study">
                      <Input
                        placeholder="Computer Engineering"
                        value={edu.fieldOfStudy}
                        onChange={(e) =>
                          updateEducation(i, "fieldOfStudy", e.target.value)
                        }
                        className={inputCls}
                      />
                    </FieldGroup>
                    <FieldGroup label="Degree">
                      <Input
                        placeholder="Bachelor's"
                        value={edu.degree}
                        onChange={(e) =>
                          updateEducation(i, "degree", e.target.value)
                        }
                        className={inputCls}
                      />
                    </FieldGroup>
                    <FieldGroup label="Start">
                      <Input
                        placeholder="2019-09"
                        value={edu.startDate}
                        onChange={(e) =>
                          updateEducation(i, "startDate", e.target.value)
                        }
                        className={inputCls}
                      />
                    </FieldGroup>
                    <FieldGroup label="End (blank if current)">
                      <Input
                        placeholder="2023-06"
                        value={edu.endDate}
                        onChange={(e) =>
                          updateEducation(i, "endDate", e.target.value)
                        }
                        className={inputCls}
                      />
                    </FieldGroup>
                  </div>
                  <FieldGroup label="Activities / Clubs / Honours">
                    <Textarea
                      placeholder="ACM Student Chapter, graduation project award…"
                      value={edu.activities}
                      onChange={(e) =>
                        updateEducation(i, "activities", e.target.value)
                      }
                      rows={2}
                      className={`${inputCls} resize-none`}
                    />
                  </FieldGroup>
                </RelationCard>
              ))}
            </div>

            {/* Resume upload — feeds the Deep Evaluation engine */}
            <FieldGroup
              label={
                <>
                  Resume{" "}
                  <span className="text-muted-foreground/60 font-normal">
                    (optional, PDF)
                  </span>
                </>
              }
            >
              <ResumeUpload getToken={getToken} />
              <p className="text-xs text-muted-foreground/60">
                We parse your CV so the AI can cross-reference your claims
                against what you demonstrate in the interview.
              </p>
            </FieldGroup>

            {/* Bio */}
            <FieldGroup
              label={
                <>
                  Bio{" "}
                  <span className="text-muted-foreground/60 font-normal">
                    (optional)
                  </span>
                </>
              }
            >
              <Textarea
                placeholder="Brief professional summary — the AI uses this to personalise questions."
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                maxLength={500}
                rows={3}
                className={`${inputCls} resize-none`}
              />
              <p className="text-xs text-muted-foreground/60 text-right">
                {bio.length}/500
              </p>
            </FieldGroup>

            {/* GitHub URL */}
            <FieldGroup
              label={
                <>
                  GitHub URL{" "}
                  <span className="text-muted-foreground/60 font-normal">
                    (optional)
                  </span>
                </>
              }
            >
              <div className="relative">
                <Link2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground/60" />
                <Input
                  type="url"
                  placeholder="https://github.com/username"
                  value={githubUrl}
                  onChange={(e) => setGithubUrl(e.target.value)}
                  className={`pl-9 ${inputCls}`}
                />
              </div>
            </FieldGroup>
          </div>
        )}

        {/* Error */}
        {error && (
          <p className="text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-lg px-4 py-2">
            {error}
          </p>
        )}

        {saveSuccess && (
          <div className="flex items-center gap-2 rounded-lg border border-success/25 bg-success/10 px-4 py-3 text-sm text-success">
            <CheckCircle className="h-4 w-4" />
            Profile saved. Your latest information will load here next time.
          </div>
        )}

        {/* Navigation */}
        <div className="flex items-center justify-between gap-3 pt-2 border-t border-border">
          <div className="flex items-center gap-2">
            {step > 1 ? (
              <Button
                type="button"
                variant="ghost"
                onClick={goBack}
                disabled={isSubmitting}
                className="gap-2 text-muted-foreground hover:text-foreground"
              >
                <ArrowLeft className="w-4 h-4" /> Back
              </Button>
            ) : (
              <Button
                type="button"
                variant="ghost"
                onClick={handleSkipAll}
                disabled={isSubmitting}
                className="text-muted-foreground/60 hover:text-muted-foreground"
              >
                {hasSavedProfile ? "Back to dashboard" : "Skip for now"}
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {step < TOTAL_STEPS ? (
              <>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={goNext}
                  disabled={isSubmitting}
                  className="text-muted-foreground hover:text-foreground text-sm"
                >
                  Skip step
                </Button>
                <Button
                  type="button"
                  onClick={goNext}
                  disabled={isSubmitting}
                  className="gap-2 rounded-lg bg-primary hover:bg-primary/90 text-foreground"
                >
                  Next <ArrowRight className="w-4 h-4" />
                </Button>
              </>
            ) : (
              <>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => router.push("/dashboard")}
                  disabled={isSubmitting}
                  className="text-muted-foreground hover:text-foreground text-sm"
                >
                  Skip step
                </Button>
                <Button
                  type="button"
                  onClick={handleSubmit}
                  disabled={isSubmitting}
                  className="gap-2 rounded-lg bg-primary hover:bg-primary/90 text-foreground min-w-[160px]"
                >
                  {isSubmitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  {isSubmitting
                    ? "Saving…"
                    : hasSavedProfile
                      ? "Save profile"
                      : "Save profile"}
                </Button>
              </>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Micro-components (module-private)
// ---------------------------------------------------------------------------

const inputCls =
  "bg-muted/50 border-border text-foreground placeholder:text-muted-foreground focus-visible:ring-primary/50";
const selectTriggerCls =
  "bg-muted/50 border-border text-foreground focus:ring-primary/50";
const selectContentCls = "bg-popover border-border text-popover-foreground";
const selectItemCls = "focus:bg-accent focus:text-accent-foreground";

function ProfileSignal({ label, done }: { label: string; done: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 text-sm">
      <span className={done ? "text-foreground" : "text-muted-foreground"}>
        {label}
      </span>
      <span
        className={
          done
            ? "flex h-6 w-6 items-center justify-center rounded-full border border-primary/30 bg-primary/10 text-primary"
            : "flex h-6 w-6 items-center justify-center rounded-full border border-border bg-muted/40 text-muted-foreground"
        }
      >
        <CheckCircle2 className="h-3.5 w-3.5" />
      </span>
    </div>
  );
}

function SectionHeading({
  step,
  title,
  subtitle,
}: {
  step: number;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <p className="text-xs font-semibold text-primary uppercase tracking-widest">
        Step {step} of {TOTAL_STEPS}
      </p>
      <h2 className="text-lg font-semibold text-foreground">{title}</h2>
      <p className="text-sm text-muted-foreground">{subtitle}</p>
    </div>
  );
}

function FieldGroup({
  label,
  hint,
  children,
}: {
  label: React.ReactNode;
  hint?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label className="flex items-center gap-1 text-foreground text-sm">
        {label}
        {hint ? <InfoHint content={hint} /> : null}
      </Label>
      {children}
    </div>
  );
}

function RelationCard({
  label,
  onRemove,
  children,
}: {
  label: string;
  onRemove: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-border bg-muted/40 p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between mb-1">
        <span className="text-sm font-medium text-foreground truncate max-w-[200px]">
          {label}
        </span>
        <button
          type="button"
          onClick={onRemove}
          className="text-muted-foreground/60 hover:text-destructive transition-colors"
          aria-label="Remove"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
      {children}
    </div>
  );
}

function EmptySlot({ label }: { label: string }) {
  return (
    <div className="rounded-lg border border-dashed border-border bg-muted/20 py-6 flex items-center justify-center">
      <p className="text-sm text-muted-foreground/60">{label}</p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Resume upload — sends the PDF directly to POST /users/resume.
// Uploads independently of the final "Save & Finish" submit so users can
// upload, see the parsed status, and continue filling out the rest.
// ---------------------------------------------------------------------------

type UploadStatus =
  | { kind: "idle" }
  | { kind: "uploading"; fileName: string }
  | { kind: "uploaded"; fileName: string }
  | { kind: "error"; message: string };

function ResumeUpload({
  getToken,
}: {
  getToken: () => Promise<string | null>;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<UploadStatus>({ kind: "idle" });
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const uploadFile = async (file: File) => {
    if (file.type !== "application/pdf") {
      setStatus({ kind: "error", message: "Only PDF files are supported." });
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setStatus({ kind: "error", message: "File is larger than 10 MB." });
      return;
    }

    setStatus({ kind: "uploading", fileName: file.name });

    try {
      const token = await getToken();
      if (!token) throw new Error("Not authenticated");

      const backendUrl =
        process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:3000";

      const form = new FormData();
      form.append("file", file);

      const res = await fetch(`${backendUrl}/users/resume`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });

      if (!res.ok) {
        const text = await res.text();
        throw new Error(text || `Upload failed (${res.status})`);
      }

      setStatus({ kind: "uploaded", fileName: file.name });
    } catch (err) {
      setStatus({
        kind: "error",
        message: err instanceof Error ? err.message : "Upload failed",
      });
    }
  };

  const handlePick = () => inputRef.current?.click();

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void uploadFile(file);
    e.target.value = "";
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void uploadFile(file);
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
      className={[
        "rounded-xl border-2 border-dashed px-5 py-8 flex flex-col items-center gap-3 text-center transition-colors",
        isDragging
          ? "border-primary bg-primary/5"
          : status.kind === "uploaded"
            ? "border-success/40 bg-success/10"
            : status.kind === "error"
              ? "border-destructive/40 bg-destructive/10"
              : "border-border bg-muted/30 hover:border-foreground/20",
      ].join(" ")}
    >
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf"
        onChange={handleChange}
        className="hidden"
      />

      {status.kind === "uploading" ? (
        <>
          <Loader2 className="w-8 h-8 text-primary animate-spin" />
          <p className="text-sm text-foreground">Parsing {status.fileName}…</p>
          <p className="text-xs text-muted-foreground">
            Gemini is analysing your potential — this can take a few seconds.
          </p>
        </>
      ) : status.kind === "uploaded" ? (
        <>
          <CheckCircle2 className="w-8 h-8 text-success" />
          <p className="text-sm font-medium text-success">
            {status.fileName}
          </p>
          <p className="text-xs text-success/80">
            Parsed and ready for deep evaluation.
          </p>
          <div className="flex items-center gap-3 mt-1">
            <Button
              type="button"
              size="sm"
              onClick={() => router.push("/interview/new")}
              className="gap-2 rounded-lg"
            >
              <Mic className="w-3.5 h-3.5" />
              Start a relevant interview
            </Button>
            <button
              type="button"
              onClick={handlePick}
              className="text-xs text-muted-foreground hover:text-foreground underline underline-offset-2"
            >
              Replace
            </button>
          </div>
        </>
      ) : status.kind === "error" ? (
        <>
          <AlertCircle className="w-8 h-8 text-destructive" />
          <p className="text-sm text-destructive">
            {status.message}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handlePick}
            className="gap-2 rounded-lg border-border bg-muted/50 text-foreground hover:bg-muted"
          >
            <FileText className="w-3.5 h-3.5" /> Try another file
          </Button>
        </>
      ) : (
        <>
          <UploadCloud className="w-8 h-8 text-muted-foreground" />
          <p className="text-sm text-foreground">
            Drop a PDF here, or{" "}
            <button
              type="button"
              onClick={handlePick}
              className="text-primary hover:text-primary underline underline-offset-2"
            >
              browse
            </button>
          </p>
          <p className="text-xs text-muted-foreground/60">
            Max 10 MB · PDF only
          </p>
        </>
      )}
    </div>
  );
}
