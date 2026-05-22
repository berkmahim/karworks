"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { createJobAction } from "@/app/actions/jobs";
import {
  CODING_LANGUAGE_LABELS,
  DISCIPLINE_LABELS,
  INTERVIEW_CATEGORY_LABELS,
  INTERVIEW_DIFFICULTY_LABELS,
  SPECIALIZATIONS_BY_DISCIPLINE,
  SPECIALIZATION_LABELS,
  type CodingLanguage,
  type Discipline,
  type InterviewDifficulty,
  type JobStage,
  type Specialization,
} from "@/lib/api";

const STAGE_OPTIONS: JobStage[] = ["HR", "TECHNICAL", "LIVE_CODING"];
const DIFFICULTY_OPTIONS: InterviewDifficulty[] = [
  "INTERN",
  "JUNIOR",
  "MID",
  "SENIOR",
  "STAFF",
];
const LANGUAGE_OPTIONS = ["English", "Turkish", "German", "French", "Spanish"];
const CODING_LANGUAGE_OPTIONS: CodingLanguage[] = [
  "javascript",
  "typescript",
  "python",
];
const DISCIPLINES: Discipline[] = [
  "FRONTEND",
  "BACKEND",
  "FULLSTACK",
  "MOBILE",
  "DEVOPS",
  "DATA",
];

/**
 * Recruiter form for creating a job posting. Captures the configurable
 * pipeline (which stages to run) plus the shared context (seniority, JD,
 * track hints) the candidate's interview will inherit. On success, routes
 * back to the job list where the magic link can be copied.
 */
export function CreateJobForm() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [seniority, setSeniority] = useState<InterviewDifficulty>("MID");
  const [stages, setStages] = useState<JobStage[]>(["HR", "TECHNICAL"]);
  const [language, setLanguage] = useState("English");
  const [codingLanguage, setCodingLanguage] =
    useState<CodingLanguage>("javascript");
  const [discipline, setDiscipline] = useState<Discipline | "">("");
  const [specialization, setSpecialization] = useState<Specialization | "">("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasTechnical = stages.includes("TECHNICAL");
  const hasCoding = stages.includes("LIVE_CODING");

  const specializationOptions = useMemo(
    () => (discipline ? SPECIALIZATIONS_BY_DISCIPLINE[discipline] : []),
    [discipline],
  );

  const toggleStage = (stage: JobStage) => {
    setStages((prev) =>
      prev.includes(stage)
        ? prev.filter((s) => s !== stage)
        : [...prev, stage],
    );
  };

  const canSubmit =
    title.trim().length >= 2 &&
    description.trim().length > 0 &&
    stages.length > 0 &&
    !submitting;

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setError(null);
    setSubmitting(true);
    try {
      await createJobAction({
        title: title.trim(),
        description: description.trim(),
        seniority,
        stages,
        language: language.trim() || undefined,
        ...(hasCoding ? { codingLanguage } : {}),
        ...(hasTechnical && discipline ? { discipline } : {}),
        ...(hasTechnical && discipline && specialization
          ? { specialization }
          : {}),
      });
      router.push("/recruiter/jobs");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-8">
      {/* Title */}
      <div className="flex flex-col gap-2">
        <Label htmlFor="title">Position title</Label>
        <Input
          id="title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Senior Frontend Engineer"
          maxLength={200}
        />
      </div>

      {/* Seniority */}
      <div className="flex flex-col gap-2">
        <Label>Seniority</Label>
        <div className="flex flex-wrap gap-2">
          {DIFFICULTY_OPTIONS.map((level) => (
            <button
              key={level}
              type="button"
              onClick={() => setSeniority(level)}
              className={cn(
                "rounded-lg border px-3 py-1.5 text-sm font-medium transition",
                seniority === level
                  ? "border-primary/60 bg-primary/10 text-primary"
                  : "border-border bg-card text-muted-foreground hover:border-primary/40",
              )}
            >
              {INTERVIEW_DIFFICULTY_LABELS[level]}
            </button>
          ))}
        </div>
      </div>

      {/* Stages */}
      <div className="flex flex-col gap-2">
        <Label>Interview stages</Label>
        <p className="text-xs text-muted-foreground">
          Candidates run these stages in order (HR → Technical → Live Coding).
          Pick at least one.
        </p>
        <div className="flex flex-wrap gap-2">
          {STAGE_OPTIONS.map((stage) => (
            <button
              key={stage}
              type="button"
              onClick={() => toggleStage(stage)}
              className={cn(
                "rounded-lg border px-3 py-1.5 text-sm font-medium transition",
                stages.includes(stage)
                  ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-300"
                  : "border-border bg-card text-muted-foreground hover:border-emerald-400/30",
              )}
            >
              {INTERVIEW_CATEGORY_LABELS[stage]}
            </button>
          ))}
        </div>
      </div>

      {/* Job description */}
      <div className="flex flex-col gap-2">
        <Label htmlFor="description">Job description</Label>
        <Textarea
          id="description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Responsibilities, required skills, tech stack. Every stage uses this to tailor its questions."
          rows={8}
          maxLength={8000}
        />
      </div>

      {/* Spoken language */}
      <div className="flex flex-col gap-2">
        <Label htmlFor="language">Spoken language (voice stages)</Label>
        <Select value={language} onValueChange={setLanguage}>
          <SelectTrigger id="language" className="w-full max-w-xs">
            <SelectValue placeholder="Choose language" />
          </SelectTrigger>
          <SelectContent>
            {LANGUAGE_OPTIONS.map((opt) => (
              <SelectItem key={opt} value={opt}>
                {opt}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Coding language — only when a coding stage is configured */}
      {hasCoding && (
        <div className="flex flex-col gap-2">
          <Label>Coding stage language</Label>
          <div className="flex flex-wrap gap-2">
            {CODING_LANGUAGE_OPTIONS.map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => setCodingLanguage(lang)}
                className={cn(
                  "rounded-lg border px-3 py-1.5 text-sm font-medium transition",
                  codingLanguage === lang
                    ? "border-primary/60 bg-primary/10 text-primary"
                    : "border-border bg-card text-muted-foreground hover:border-primary/40",
                )}
              >
                {CODING_LANGUAGE_LABELS[lang]}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Technical track hints — only when a technical stage is configured */}
      {hasTechnical && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label>Technical track (optional)</Label>
            <p className="text-xs text-muted-foreground">
              Force a discipline for the technical stage. Leave unset to let the
              plan generator infer it from the JD.
            </p>
            <div className="flex flex-wrap gap-2">
              {DISCIPLINES.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => {
                    setDiscipline((prev) => (prev === d ? "" : d));
                    setSpecialization("");
                  }}
                  className={cn(
                    "rounded-lg border px-3 py-1.5 text-xs font-medium transition",
                    discipline === d
                      ? "border-primary/60 bg-primary/10 text-primary"
                      : "border-border bg-card text-muted-foreground hover:border-primary/40",
                  )}
                >
                  {DISCIPLINE_LABELS[d]}
                </button>
              ))}
            </div>
          </div>

          {discipline && (
            <div className="flex flex-col gap-2">
              <Label>Specialization (optional)</Label>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {specializationOptions.map((spec) => (
                  <button
                    key={spec}
                    type="button"
                    onClick={() =>
                      setSpecialization((prev) => (prev === spec ? "" : spec))
                    }
                    className={cn(
                      "rounded-lg border bg-card p-2.5 text-left text-sm transition",
                      specialization === spec
                        ? "border-primary/60 bg-primary/10 text-primary"
                        : "border-border text-muted-foreground hover:border-primary/40",
                    )}
                  >
                    {SPECIALIZATION_LABELS[spec]}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Submit */}
      <Card className="flex flex-col gap-4 border-border bg-card p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm text-muted-foreground">
            Candidates who open the link will run
          </p>
          <p className="mt-1 text-lg font-semibold text-foreground">
            {stages.length > 0
              ? stages.map((s) => INTERVIEW_CATEGORY_LABELS[s]).join(" · ")
              : "— pick at least one stage —"}
          </p>
          {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
        </div>
        <Button
          size="lg"
          className="gap-2"
          onClick={handleSubmit}
          disabled={!canSubmit}
        >
          {submitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <ArrowRight className="h-4 w-4" />
          )}
          {submitting ? "Creating…" : "Create posting"}
        </Button>
      </Card>
    </div>
  );
}
