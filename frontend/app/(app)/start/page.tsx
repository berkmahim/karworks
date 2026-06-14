"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth, useUser } from "@clerk/nextjs";
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Building2,
  Bot,
  Code2,
  GraduationCap,
  Languages,
  Layers,
  Loader2,
  MessagesSquare,
  Mic,
  SlidersHorizontal,
  ListChecks,
  Target,
  Wrench,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DataPanel,
  DataPanelBody,
  DataPanelHeader,
  DataPanelTitle,
} from "@/components/ui/data-display";
import { cn } from "@/lib/utils";
import { getUserRole } from "@/lib/user";
import {
  autoAssignCodingProblems,
  CODING_LANGUAGE_LABELS,
  createInterview,
  DISCIPLINE_LABELS,
  fetchSuggestedDifficulty,
  fetchUserProfile,
  generateInterviewPlan,
  INTERVIEW_CATEGORY_LABELS,
  INTERVIEW_DIFFICULTY_LABELS,
  SPECIALIZATIONS_BY_DISCIPLINE,
  SPECIALIZATION_LABELS,
  type CodingLanguage,
  type DifficultySuggestion,
  type Discipline,
  type GeneratedInterviewPlan,
  type InterviewCategory,
  type InterviewDifficulty,
  type Specialization,
  type UserProfile,
} from "@/lib/api";
// ─── Constants ──────────────────────────────────────────────────────────
const LANGUAGE_OPTIONS = [
  "English",
  "Turkish",
  "German",
  "French",
  "Spanish",
] as const;
const CODING_LANGUAGE_OPTIONS: CodingLanguage[] = [
  "javascript",
  "typescript",
  "python",
  "java",
  "go",
  "csharp",
  "cpp",
];
const SESSION_LENGTHS = [15, 30, 45] as const;
interface CategoryCard {
  category: InterviewCategory;
  blurb: string;
  Icon: typeof Wrench;
}
// Standalone interview categories. The full multi-stage flow is offered
// beside these as a dedicated pipeline entry.
const CATEGORY_CARDS: CategoryCard[] = [
  {
    category: "TECHNICAL",
    blurb:
      "Voice screen tailored to your CV. AI picks topics from your role + JD.",
    Icon: Wrench,
  },
  {
    category: "LIVE_CODING",
    blurb:
      "Pair on a real coding problem with the AI. Write + run code in the browser.",
    Icon: Code2,
  },
  {
    category: "AI_USAGE",
    blurb:
      "Typed prompt-authoring assessment. Show how you brief, steer, and verify AI work.",
    Icon: Bot,
  },
  {
    category: "ENGLISH_PROFICIENCY",
    blurb:
      "Professional English check with technical communication and MCQ-backed accuracy.",
    Icon: Languages,
  },
  {
    category: "HR",
    blurb:
      "Behavioural / culture-fit interview. STAR-shaped questions probe motivation and ownership.",
    Icon: MessagesSquare,
  },
];
interface DifficultyOption {
  level: InterviewDifficulty;
  blurb: string;
  Icon: typeof Briefcase;
}
const DIFFICULTY_OPTIONS: DifficultyOption[] = [
  {
    level: "INTERN",
    blurb: "Final-year student — fundamentals only.",
    Icon: GraduationCap,
  },
  {
    level: "JUNIOR",
    blurb: "0-2 yrs — definitions + basic tradeoffs.",
    Icon: Briefcase,
  },
  {
    level: "MID",
    blurb: "2-5 yrs — production stories, real tradeoffs.",
    Icon: Building2,
  },
  {
    level: "SENIOR",
    blurb: "5+ yrs — architecture, code-review judgement.",
    Icon: Target,
  },
  {
    level: "STAFF",
    blurb: "Cross-team scope — architecture + influence.",
    Icon: ListChecks,
  },
];
// Disciplines surfaced inside the Advanced disclosure (Technical only).
const DISCIPLINES: Discipline[] = [
  "FRONTEND",
  "BACKEND",
  "FULLSTACK",
  "MOBILE",
  "DEVOPS",
  "DATA",
]; /** * Preview payload — set once the candidate has hit "Generate plan" and * we have an Interview row + plan to show. While set, the preview panel * replaces the setup panel; setup form state is preserved (the setup * panel is just hidden, not unmounted) so "Adjust settings" returns the * candidate to their filled-in form. */
interface PreviewState {
  interviewId: string;
  plan: GeneratedInterviewPlan | null;
  planError: string | null;
  category: InterviewCategory;
  difficulty: InterviewDifficulty;
  timeBudget: number;
}
// ─── Page ─────────────────────────────────────────────────────────────── /** * `/start` — the dedicated Interview Start page (Evidence UI design). * * Single page, three phases: * 1. Category picker — standalone interview tiles plus a Full Pipeline entry. * 2. Setup form — appears below the picker once a category is chosen. * Fields show/hide by category (JD + Advanced track are TECHNICAL * only, programming-language picker is LIVE_CODING only, etc.). * 3. Plan preview (TECHNICAL / HR) — replaces the setup panel after * "Generate plan". LIVE_CODING skips this step and routes straight * into the coding room after auto-assigning a problem. */
export default function StartInterviewPage() {
  const router = useRouter();
  const { user, isLoaded } = useUser();
  const { getToken } = useAuth();
  // ── Selection + setup state ──────────────────────────────────────
  const [category, setCategory] = useState<InterviewCategory | null>(null);
  const [difficulty, setDifficulty] = useState<InterviewDifficulty | null>(
    null,
  );
  const [timeBudget, setTimeBudget] = useState<15 | 30 | 45>(30);
  const [language, setLanguage] = useState("");
  const [codingLanguage, setCodingLanguage] =
    useState<CodingLanguage>("javascript");
  const [jobDescription, setJobDescription] = useState("");
  const [discipline, setDiscipline] = useState<Discipline | null>(null);
  const [specialization, setSpecialization] = useState<Specialization | null>(
    null,
  );
  const [showAdvanced, setShowAdvanced] = useState(false);
  // ── Profile + AI suggestion ──────────────────────────────────────
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [suggestion, setSuggestion] = useState<DifficultySuggestion | null>(
    null,
  );
  // ── Submission / preview state ───────────────────────────────────
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<PreviewState | null>(null);
  const [regenerating, setRegenerating] = useState(false);
  // ── RBAC: recruiters redirect to /recruiter ──────────────────────
  useEffect(() => {
    if (!isLoaded) return;
    if (getUserRole(user) === "RECRUITER") router.replace("/recruiter");
  }, [isLoaded, user, router]);
  // ── Load profile (pre-fills language) ────────────────────────────
  useEffect(() => {
    if (!isLoaded || !user) return;
    let cancelled = false;
    (async () => {
      const token = await getToken();
      if (!token) return;
      const fetched = await fetchUserProfile(user.id, token);
      if (cancelled || !fetched) return;
      setProfile(fetched);
      if (fetched.interviewLanguage) setLanguage(fetched.interviewLanguage);
    })();
    return () => {
      cancelled = true;
    };
  }, [isLoaded, user, getToken]);
  // ── Load AI difficulty suggestion (history-based) ───────────────
  useEffect(() => {
    if (!isLoaded || !user) return;
    let cancelled = false;
    (async () => {
      const token = await getToken();
      if (!token) return;
      const result = await fetchSuggestedDifficulty(token, {});
      if (cancelled) return;
      setSuggestion(result);
    })();
    return () => {
      cancelled = true;
    };
  }, [isLoaded, user, getToken]);
  // ── Auto-pick suggested difficulty until manually chosen ─────────
  useEffect(() => {
    if (suggestion && difficulty === null) setDifficulty(suggestion.suggested);
  }, [suggestion, difficulty]);
  // Switching category invalidates any plan preview for the prior one.
  const handlePickCategory = (c: InterviewCategory) => {
    setCategory(c);
    setPreview(null);
    setError(null);
  };
  const handleBackToCategories = () => {
    setCategory(null);
    setPreview(null);
    setError(null);
  };
  // ── CTA handlers ─────────────────────────────────────────────────
  // TECHNICAL + HR: create row → generate plan → drop into preview.
  const handleGeneratePlan = async () => {
    if (!category || !difficulty) return;
    setError(null);
    setSubmitting(true);
    try {
      const token = await getToken();
      if (!token) throw new Error("Not authenticated");
      // Only emit the spoken-language override when it differs from
      // the candidate's profile default — otherwise the row carries
      // redundant data.
      const overrides: { languageOverride?: string } = {};
      if (
        language.trim() &&
        language.trim() !== (profile?.interviewLanguage ?? "").trim()
      ) {
        overrides.languageOverride = language.trim();
      }
      const trimmedJd = jobDescription.trim();
      const interviewId = await createInterview(token, {
        category,
        ...(category === "TECHNICAL" && discipline && specialization
          ? { discipline, specialization }
          : {}),
        difficulty,
        ...overrides,
        ...(category === "TECHNICAL" && trimmedJd
          ? { targetJobDescription: trimmedJd }
          : {}),
      });
      let plan: GeneratedInterviewPlan | null = null;
      let planError: string | null = null;
      try {
        plan = await generateInterviewPlan(interviewId, timeBudget, token);
      } catch (planErr) {
        planError =
          planErr instanceof Error ? planErr.message : "Plan generation failed";
      }
      setPreview({
        interviewId,
        plan,
        planError,
        category,
        difficulty,
        timeBudget,
      });
      setSubmitting(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setSubmitting(false);
    }
  };
  // LIVE_CODING: create row → assign problem → straight into editor.
  const handleStartCoding = async () => {
    if (!difficulty) return;
    setError(null);
    setSubmitting(true);
    try {
      const token = await getToken();
      if (!token) throw new Error("Not authenticated");
      const interviewId = await createInterview(token, {
        category: "LIVE_CODING",
        difficulty,
      });
      const { problemIds } = await autoAssignCodingProblems(interviewId, token);
      if (problemIds.length === 0) {
        throw new Error(
          "The coding-problem bank is empty — seed it with: " +
            "cd backend && npx ts-node prisma/seed-coding-problems.ts",
        );
      }
      router.push(
        `/interview/${interviewId}/coding?problemId=${encodeURIComponent(problemIds[0])}&lang=${codingLanguage}`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setSubmitting(false);
    }
  };
  // Typed modalities: create row → straight into the dedicated assessment UI.
  const handleStartTypedAssessment = async () => {
    if (!category || !difficulty) return;
    if (category !== "AI_USAGE" && category !== "ENGLISH_PROFICIENCY") return;
    setError(null);
    setSubmitting(true);
    try {
      const token = await getToken();
      if (!token) throw new Error("Not authenticated");
      const interviewId = await createInterview(token, {
        category,
        difficulty,
      });
      router.push(
        category === "AI_USAGE"
          ? `/interview/${interviewId}/ai-usage`
          : `/interview/${interviewId}`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setSubmitting(false);
    }
  };
  // ── Preview-screen handlers ──────────────────────────────────────
  const handleRegenerate = async () => {
    if (!preview) return;
    setRegenerating(true);
    try {
      const token = await getToken();
      if (!token) throw new Error("Not authenticated");
      const generated = await generateInterviewPlan(
        preview.interviewId,
        preview.timeBudget,
        token,
      );
      setPreview({ ...preview, plan: generated, planError: null });
    } catch (err) {
      setPreview({
        ...preview,
        planError:
          err instanceof Error ? err.message : "Plan regeneration failed",
      });
    } finally {
      setRegenerating(false);
    }
  };
  const handleStartInterview = () => {
    if (!preview) return;
    router.push(`/interview/${preview.interviewId}`);
  };
  // ── Derived flags ────────────────────────────────────────────────
  const isTechnical = category === "TECHNICAL";
  const isCoding = category === "LIVE_CODING";
  const isTyped = category === "AI_USAGE" || category === "ENGLISH_PROFICIENCY";
  const isVoice = category === "TECHNICAL" || category === "HR";
  const canSubmit = category !== null && difficulty !== null && !submitting;
  const categoryLabel = category ? INTERVIEW_CATEGORY_LABELS[category] : null;
  // ── Render ───────────────────────────────────────────────────────
  return (
    <div className="flex flex-col gap-6">
      {" "}
      <HeroSection />{" "}
      <CategoryPicker selected={category} onPick={handlePickCategory} />{" "}
      {/* Setup form — kept MOUNTED when preview is showing so "Adjust settings" returns the candidate to their filled-in form instead of a blank one. */}{" "}
      {category && (
        <div
          className={cn("flex flex-col gap-4", preview ? "hidden" : undefined)}
        >
          {" "}
          <DataPanel>
            {" "}
            <DataPanelHeader>
              {" "}
              <DataPanelTitle
                eyebrow="Setup"
                title={`${categoryLabel} interview`}
                description="Pick a seniority bar and the relevant options. The AI tailors the rest from your CV."
              />{" "}
              <button
                type="button"
                onClick={handleBackToCategories}
                className="inline-flex items-center gap-1.5 self-start rounded-full border border-border bg-muted/40 px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:border-border hover:text-foreground sm:self-auto"
              >
                {" "}
                <ArrowLeft className="h-3.5 w-3.5" /> Choose a different
                category{" "}
              </button>{" "}
            </DataPanelHeader>{" "}
            <DataPanelBody className="flex flex-col gap-8">
              {" "}
              {/* Seniority — every category needs it */}{" "}
              <SubSection title="Seniority">
                {" "}
                <DifficultyGrid
                  difficulty={difficulty}
                  suggestion={suggestion}
                  onSelect={setDifficulty}
                />{" "}
              </SubSection>{" "}
              {/* Session length — voice categories only */}{" "}
              {isVoice && (
                <SubSection title="Session length">
                  {" "}
                  <div className="flex flex-wrap gap-2">
                    {" "}
                    {SESSION_LENGTHS.map((mins) => (
                      <Pill
                        key={mins}
                        active={timeBudget === mins}
                        onClick={() => setTimeBudget(mins)}
                      >
                        {" "}
                        {mins} min{" "}
                        <span className="ml-1.5 text-[10px] text-muted-foreground">
                          {" "}
                          {mins === 15
                            ? "speed run"
                            : mins === 30
                              ? "standard"
                              : "deep dive"}{" "}
                        </span>{" "}
                      </Pill>
                    ))}{" "}
                  </div>{" "}
                </SubSection>
              )}{" "}
              {/* Spoken language — voice categories only */}{" "}
              {isVoice && (
                <SubSection title="Spoken language">
                  {" "}
                  <Label htmlFor="language" className="sr-only">
                    {" "}
                    Spoken language{" "}
                  </Label>{" "}
                  <Select value={language} onValueChange={setLanguage}>
                    {" "}
                    <SelectTrigger
                      id="language"
                      className="w-full max-w-xs border-border bg-black/20"
                    >
                      {" "}
                      <SelectValue placeholder="Choose language" />{" "}
                    </SelectTrigger>{" "}
                    <SelectContent>
                      {" "}
                      {LANGUAGE_OPTIONS.map((opt) => (
                        <SelectItem key={opt} value={opt}>
                          {" "}
                          {opt}{" "}
                        </SelectItem>
                      ))}{" "}
                    </SelectContent>{" "}
                  </Select>{" "}
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {" "}
                    The AI speaks and listens in this language for the whole
                    session.{" "}
                  </p>{" "}
                </SubSection>
              )}{" "}
              {/* Programming language — coding only */}{" "}
              {isCoding && (
                <SubSection title="Preferred language">
                  {" "}
                  <div className="flex flex-wrap gap-2">
                    {" "}
                    {CODING_LANGUAGE_OPTIONS.map((lang) => (
                      <Pill
                        key={lang}
                        active={codingLanguage === lang}
                        onClick={() => setCodingLanguage(lang)}
                      >
                        {" "}
                        {CODING_LANGUAGE_LABELS[lang]}{" "}
                      </Pill>
                    ))}{" "}
                  </div>{" "}
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {" "}
                    Sets the editor&apos;s starting language. Switchable later
                    inside the coding room.{" "}
                  </p>{" "}
                </SubSection>
              )}{" "}
              {/* JD — Technical only (optional, sharpens question targeting) */}{" "}
              {isTechnical && (
                <SubSection title="Job description" optional>
                  {" "}
                  <p className="-mt-1 mb-1 text-xs leading-relaxed text-muted-foreground">
                    {" "}
                    Paste a JD to bias the questions toward what a specific role
                    demands. Leave blank to practise from your CV.{" "}
                  </p>{" "}
                  <textarea
                    value={jobDescription}
                    onChange={(e) => setJobDescription(e.target.value)}
                    placeholder="Title, requirements, tech stack, day-to-day responsibilities — the more, the sharper the questions."
                    maxLength={8000}
                    rows={6}
                    className="w-full resize-y rounded-sm border border-border bg-black/20 px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/30"
                  />{" "}
                  {jobDescription.trim().length > 0 && (
                    <span className="text-[10px] text-muted-foreground">
                      {" "}
                      {jobDescription.trim().length} chars{" "}
                    </span>
                  )}{" "}
                </SubSection>
              )}{" "}
            </DataPanelBody>{" "}
          </DataPanel>{" "}
          {/* Advanced — Technical only, behind a disclosure */}{" "}
          {isTechnical && (
            <DataPanel>
              {" "}
              <DataPanelBody className="flex flex-col gap-5">
                {" "}
                <button
                  type="button"
                  onClick={() => setShowAdvanced((v) => !v)}
                  className="flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                  {" "}
                  <SlidersHorizontal className="h-4 w-4" />{" "}
                  {showAdvanced ? "Hide" : "Show"} advanced settings{" "}
                  <span className="text-xs text-muted-foreground/70">
                    {" "}
                    · force a specific track instead of letting AI infer{" "}
                  </span>{" "}
                </button>{" "}
                {showAdvanced && (
                  <div className="flex flex-col gap-5">
                    {" "}
                    <SubSection title="Discipline" optional>
                      {" "}
                      <div className="flex flex-wrap gap-2">
                        {" "}
                        {DISCIPLINES.map((d) => (
                          <Pill
                            key={d}
                            active={discipline === d}
                            onClick={() => {
                              setDiscipline(d);
                              if (d !== discipline) setSpecialization(null);
                            }}
                          >
                            {" "}
                            {DISCIPLINE_LABELS[d]}{" "}
                          </Pill>
                        ))}{" "}
                      </div>{" "}
                    </SubSection>{" "}
                    {discipline && (
                      <SubSection title="Specialization" optional>
                        {" "}
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                          {" "}
                          {SPECIALIZATIONS_BY_DISCIPLINE[discipline].map(
                            (spec) => {
                              const selected = specialization === spec;
                              const isGeneral = spec.startsWith("GENERAL_");
                              return (
                                <button
                                  key={spec}
                                  type="button"
                                  onClick={() => setSpecialization(spec)}
                                  className={cn(
                                    "rounded-sm border bg-black/20 px-3 py-2.5 text-left text-sm transition-colors",
                                    selected
                                      ? "border-primary/40 bg-primary/[0.08] text-foreground"
                                      : "border-border text-muted-foreground hover:border-border hover:text-foreground",
                                    isGeneral && !selected && "border-dashed",
                                  )}
                                >
                                  {" "}
                                  <div className="flex items-center justify-between gap-3">
                                    {" "}
                                    <span className="font-medium">
                                      {" "}
                                      {SPECIALIZATION_LABELS[spec]}{" "}
                                    </span>{" "}
                                    {isGeneral && (
                                      <span className="text-[10px] uppercase tracking-wider text-muted-foreground/70">
                                        {" "}
                                        generic{" "}
                                      </span>
                                    )}{" "}
                                  </div>{" "}
                                </button>
                              );
                            },
                          )}{" "}
                        </div>{" "}
                      </SubSection>
                    )}{" "}
                  </div>
                )}{" "}
              </DataPanelBody>{" "}
            </DataPanel>
          )}{" "}
          {/* CTA */}{" "}
          <DataPanel>
            {" "}
            <DataPanelBody className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              {" "}
              <div>
                {" "}
                <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
                  {" "}
                  {isCoding
                    ? "Next: pick a problem + drop into the editor"
                    : isTyped
                      ? "Next: open the assessment workspace"
                      : "Next: AI generates your tailored outline"}{" "}
                </p>{" "}
                <p className="mt-1 text-lg font-semibold text-foreground">
                  {" "}
                  {categoryLabel} ·{" "}
                  {difficulty ? INTERVIEW_DIFFICULTY_LABELS[difficulty] : "—"}{" "}
                  {isVoice && ` · ${timeBudget} min`}{" "}
                  {isCoding &&
                    ` · ${CODING_LANGUAGE_LABELS[codingLanguage]}`}{" "}
                </p>{" "}
                {error && (
                  <p className="mt-2 text-xs text-red-600 dark:text-red-400">
                    {error}
                  </p>
                )}{" "}
              </div>{" "}
              <Button
                size="lg"
                className="gap-2"
                onClick={
                  isCoding
                    ? handleStartCoding
                    : isTyped
                      ? handleStartTypedAssessment
                      : handleGeneratePlan
                }
                disabled={!canSubmit}
              >
                {" "}
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : isCoding ? (
                  <Code2 className="h-4 w-4" />
                ) : isTyped ? (
                  <ArrowRight className="h-4 w-4" />
                ) : (
                  <ListChecks className="h-4 w-4" />
                )}{" "}
                {submitting
                  ? isCoding
                    ? "Setting up…"
                    : isTyped
                      ? "Opening…"
                      : "Generating plan…"
                  : isCoding
                    ? "Start coding"
                    : isTyped
                      ? "Start assessment"
                      : "Generate plan"}
              </Button>{" "}
            </DataPanelBody>{" "}
          </DataPanel>{" "}
        </div>
      )}{" "}
      {/* Plan preview — shown for Technical + HR after Generate plan */}{" "}
      {preview && (
        <PreviewSection
          preview={preview}
          regenerating={regenerating}
          onRegenerate={handleRegenerate}
          onAdjust={() => setPreview(null)}
          onStart={handleStartInterview}
        />
      )}{" "}
    </div>
  );
}
// ─── Hero ──────────────────────────────────────────────────────────
function HeroSection() {
  return (
    <section className="relative overflow-hidden rounded-sm border border-border bg-card/80 p-6 sm:p-8">
      {" "}
      <div className="relative flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
        {" "}
        <div className="max-w-xl">
          {" "}
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-border bg-muted/40 px-3 py-1 text-xs font-medium text-muted-foreground">
            {" "}
            <ListChecks className="h-3.5 w-3.5 text-primary" /> New
            interview{" "}
          </div>{" "}
          <h1 className="text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
            {" "}
            Start an interview{" "}
          </h1>{" "}
          <p className="mt-4 max-w-lg text-sm leading-6 text-muted-foreground">
            {" "}
            Pick a category, calibrate the seniority bar, and we&apos;ll tailor
            the questions to your CV. Switch categories any time — your form
            fields persist.{" "}
          </p>{" "}
        </div>{" "}
        <Link
          href="/interview/sequential/new"
          className="group inline-flex items-center gap-3 self-start rounded-sm border border-border bg-black/20 p-4 transition-colors hover:border-primary/30 hover:bg-primary/[0.04]"
        >
          {" "}
          <div className="flex h-10 w-10 items-center justify-center rounded-md border border-border bg-muted/50 text-primary">
            {" "}
            <Layers className="h-5 w-5" />{" "}
          </div>{" "}
          <div>
            {" "}
            <p className="text-sm font-semibold text-foreground">
              {" "}
              Full pipeline instead{" "}
            </p>{" "}
            <p className="text-xs text-muted-foreground">
              {" "}
              HR → Technical → AI Usage → English → Coding{" "}
            </p>{" "}
          </div>{" "}
          <ArrowRight className="h-4 w-4 text-muted-foreground transition-colors group-hover:text-primary" />{" "}
        </Link>{" "}
      </div>{" "}
    </section>
  );
}
// ─── Category picker ──────────────────────────────────────────────
function CategoryPicker({
  selected,
  onPick,
}: {
  selected: InterviewCategory | null;
  onPick: (category: InterviewCategory) => void;
}) {
  return (
    <section className="flex flex-col gap-3">
      {" "}
      <div className="flex items-baseline justify-between">
        {" "}
        <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          {" "}
          1 · Choose a category{" "}
        </h2>{" "}
        {selected && (
          <span className="text-xs text-muted-foreground">
            {" "}
            Selected: {INTERVIEW_CATEGORY_LABELS[selected]}{" "}
          </span>
        )}{" "}
      </div>{" "}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {" "}
        {CATEGORY_CARDS.map(({ category: c, blurb, Icon }) => {
          const active = selected === c;
          return (
            <button
              key={c}
              type="button"
              onClick={() => onPick(c)}
              className={cn(
                "group relative overflow-hidden rounded-sm border p-5 text-left transition-colors",
                active
                  ? "border-primary/40 bg-primary/[0.08] "
                  : "border-border bg-card/60 hover:border-primary/30 hover:bg-primary/[0.04]",
              )}
            >
              {" "}
              <div className="flex items-start justify-between gap-3">
                {" "}
                <div
                  className={cn(
                    "flex h-10 w-10 items-center justify-center rounded-md border",
                    active
                      ? "border-primary/30 bg-primary/10 text-primary"
                      : "border-border bg-muted/50 text-primary",
                  )}
                >
                  {" "}
                  <Icon className="h-5 w-5" />{" "}
                </div>{" "}
              </div>{" "}
              <h3 className="mt-4 text-base font-semibold text-foreground">
                {" "}
                {INTERVIEW_CATEGORY_LABELS[c]}{" "}
              </h3>{" "}
              <p className="mt-1 text-sm leading-5 text-muted-foreground">
                {" "}
                {blurb}{" "}
              </p>{" "}
              {!active && (
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors group-hover:text-primary">
                  {" "}
                  Configure <ArrowRight className="h-3.5 w-3.5" />{" "}
                </span>
              )}{" "}
            </button>
          );
        })}{" "}
        <Link
          href="/interview/sequential/new"
          className="group relative overflow-hidden rounded-sm border border-foreground bg-foreground p-5 text-left text-background transition-colors hover:bg-foreground/90"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-md border border-background/30 bg-background/10 text-background">
            <ListChecks className="h-5 w-5" />
          </div>
          <h3 className="mt-4 text-base font-semibold text-background">
            Full Pipeline
          </h3>
          <p className="mt-1 text-sm leading-5 text-background/75">
            Run the full evidence pipeline in one guided flow.
          </p>
          <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-background/70 transition-colors group-hover:text-background">
            Set up pipeline <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </Link>
      </div>{" "}
    </section>
  );
}
// ─── Difficulty grid ──────────────────────────────────────────────
function DifficultyGrid({
  difficulty,
  suggestion,
  onSelect,
}: {
  difficulty: InterviewDifficulty | null;
  suggestion: DifficultySuggestion | null;
  onSelect: (level: InterviewDifficulty) => void;
}) {
  const showSuggestion = suggestion !== null && suggestion.basedOnCount > 0;
  return (
    <div className="flex flex-col gap-3">
      {" "}
      {showSuggestion && (
        <div className="flex items-start gap-3 rounded-sm border border-primary/20 bg-primary/[0.06] px-3 py-2">
          {" "}
          <span className="mt-0.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-primary/15 text-[10px] font-bold text-primary">
            {" "}
            AI{" "}
          </span>{" "}
          <p className="text-xs leading-relaxed text-muted-foreground">
            {" "}
            <span className="font-semibold text-foreground">
              {" "}
              Suggested: {INTERVIEW_DIFFICULTY_LABELS[suggestion.suggested]}
              .{" "}
            </span>{" "}
            {suggestion.reason}{" "}
          </p>{" "}
        </div>
      )}{" "}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {" "}
        {DIFFICULTY_OPTIONS.map(({ level, blurb, Icon }) => {
          const selected = difficulty === level;
          const isSuggested = suggestion?.suggested === level;
          return (
            <button
              key={level}
              type="button"
              onClick={() => onSelect(level)}
              className={cn(
                "group relative rounded-sm border p-3 text-left transition-colors",
                selected
                  ? "border-primary/40 bg-primary/[0.08]"
                  : "border-border bg-black/20 hover:border-border hover:bg-muted/40",
              )}
            >
              {" "}
              {isSuggested && !selected && (
                <span className="absolute right-2 top-2 rounded-full border border-primary/20 bg-primary/10 px-1.5 py-0.5 text-[8px] font-semibold uppercase tracking-wider text-primary">
                  {" "}
                  Suggested{" "}
                </span>
              )}{" "}
              <div
                className={cn(
                  "mb-2 inline-flex h-8 w-8 items-center justify-center rounded-md border",
                  selected
                    ? "border-primary/30 bg-primary/10 text-primary"
                    : "border-border bg-muted/40 text-muted-foreground group-hover:text-foreground",
                )}
              >
                {" "}
                <Icon className="h-3.5 w-3.5" />{" "}
              </div>{" "}
              <div className="text-sm font-semibold text-foreground">
                {" "}
                {INTERVIEW_DIFFICULTY_LABELS[level]}{" "}
              </div>{" "}
              <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                {" "}
                {blurb}{" "}
              </p>{" "}
            </button>
          );
        })}{" "}
      </div>{" "}
    </div>
  );
}
// ─── Plan preview ─────────────────────────────────────────────────
function PreviewSection({
  preview,
  regenerating,
  onRegenerate,
  onAdjust,
  onStart,
}: {
  preview: PreviewState;
  regenerating: boolean;
  onRegenerate: () => void;
  onAdjust: () => void;
  onStart: () => void;
}) {
  const { plan, planError, category, difficulty, timeBudget } = preview;
  return (
    <div className="flex flex-col gap-4">
      {" "}
      <DataPanel>
        {" "}
        <DataPanelHeader>
          {" "}
          <DataPanelTitle
            eyebrow="Generated outline"
            title="Here's what we'll cover"
            description={`${INTERVIEW_CATEGORY_LABELS[category]} · ${INTERVIEW_DIFFICULTY_LABELS[difficulty]} · ${timeBudget} min`}
          />{" "}
          <button
            type="button"
            onClick={onAdjust}
            className="inline-flex items-center gap-1.5 self-start rounded-full border border-border bg-muted/40 px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:border-border hover:text-foreground sm:self-auto"
          >
            {" "}
            <ArrowLeft className="h-3.5 w-3.5" /> Adjust settings{" "}
          </button>{" "}
        </DataPanelHeader>{" "}
        <DataPanelBody className="flex flex-col gap-5">
          {" "}
          {planError && (
            <div className="rounded-sm border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-sm text-amber-700 dark:text-amber-300">
              {" "}
              <p className="font-medium">Plan generation failed</p>{" "}
              <p className="mt-1 text-xs leading-relaxed text-amber-700 dark:text-amber-300/80">
                {" "}
                {planError}. You can still start the interview — the agent will
                use a generic outline calibrated to your settings.{" "}
              </p>{" "}
            </div>
          )}{" "}
          {plan && (
            <>
              {" "}
              <div className="rounded-sm border border-border bg-black/20 p-4">
                {" "}
                <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-primary">
                  {" "}
                  Why this outline{" "}
                </p>{" "}
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {" "}
                  {plan.rationale}{" "}
                </p>{" "}
              </div>{" "}
              <ol className="flex flex-col gap-2">
                {" "}
                {plan.subareas.map((s, i) => (
                  <li
                    key={i}
                    className="rounded-sm border border-border bg-muted/40 p-4"
                  >
                    {" "}
                    <div className="flex items-start gap-3">
                      {" "}
                      <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full border border-primary/30 bg-primary/10 text-xs font-bold text-primary">
                        {" "}
                        {i + 1}{" "}
                      </span>{" "}
                      <div className="min-w-0 flex-1">
                        {" "}
                        <h3 className="text-sm font-semibold text-foreground">
                          {" "}
                          {s.title}{" "}
                        </h3>{" "}
                        <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                          {" "}
                          {s.focus}{" "}
                        </p>{" "}
                      </div>{" "}
                    </div>{" "}
                  </li>
                ))}{" "}
              </ol>{" "}
              <p className="text-[11px] text-muted-foreground">
                {" "}
                {plan.subareas.length} subareas · up to{" "}
                {plan.maxFollowupsPerSubarea} follow-up{" "}
                {plan.maxFollowupsPerSubarea > 1 ? "s" : ""} per subarea{" "}
              </p>{" "}
            </>
          )}{" "}
          {!plan && !planError && (
            <div className="flex items-center justify-center gap-3 rounded-sm border border-border bg-black/20 p-12">
              {" "}
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />{" "}
              <span className="text-sm text-muted-foreground">
                {" "}
                Generating outline…{" "}
              </span>{" "}
            </div>
          )}{" "}
        </DataPanelBody>{" "}
      </DataPanel>{" "}
      <DataPanel>
        {" "}
        <DataPanelBody className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {" "}
          <div className="flex flex-wrap gap-2">
            {" "}
            <Button
              variant="outline"
              onClick={onRegenerate}
              disabled={regenerating}
              className="gap-2 border-border"
            >
              {" "}
              {regenerating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ListChecks className="h-4 w-4" />
              )}{" "}
              {regenerating ? "Regenerating…" : "Regenerate"}
            </Button>{" "}
            <Button
              variant="ghost"
              onClick={onAdjust}
              className="text-muted-foreground hover:text-foreground"
            >
              {" "}
              Adjust settings
            </Button>{" "}
          </div>{" "}
          <Button size="lg" onClick={onStart} className="gap-2">
            {" "}
            <Mic className="h-4 w-4" /> Start interview
          </Button>{" "}
        </DataPanelBody>{" "}
      </DataPanel>{" "}
    </div>
  );
}
// ─── Shared sub-section + pill helpers ────────────────────────────
function SubSection({
  title,
  optional,
  children,
}: {
  title: string;
  optional?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3">
      {" "}
      <div className="flex items-baseline gap-2">
        {" "}
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>{" "}
        {optional && (
          <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground/70">
            {" "}
            optional{" "}
          </span>
        )}{" "}
      </div>{" "}
      {children}{" "}
    </div>
  );
}
function Pill({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-sm border px-3.5 py-2 text-sm font-medium transition-colors",
        active
          ? "border-primary/40 bg-primary/[0.08] text-primary"
          : "border-border bg-black/20 text-muted-foreground hover:border-border hover:text-foreground",
      )}
    >
      {" "}
      {children}{" "}
    </button>
  );
}
