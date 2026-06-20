"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { InfoHint } from "@/components/ui/info-hint";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { createJobAction, updateJobAction } from "@/app/actions/jobs";
import {
  CODING_LANGUAGE_LABELS,
  DISCIPLINE_LABELS,
  INTERVIEW_CATEGORY_LABELS,
  INTERVIEW_DIFFICULTY_LABELS,
  JOB_WORK_MODE_LABELS,
  SPECIALIZATIONS_BY_DISCIPLINE,
  SPECIALIZATION_LABELS,
  type ApplicationStageDefinitionInput,
  type ApplicationStage,
  type ApplicationStageKind,
  type AssignmentSubmissionMode,
  type CodingLanguage,
  type Discipline,
  type InterviewDifficulty,
  type JobPosting,
  type JobStage,
  type JobTemplate,
  type JobVisibility,
  type JobWorkMode,
  type ScorecardCriterion,
  type StageProgressionTrigger,
  type StageUnlockMode,
  type Specialization,
} from "@/lib/api";
const STAGE_OPTIONS: JobStage[] = [
  "HR",
  "TECHNICAL",
  "AI_USAGE",
  "ENGLISH_PROFICIENCY",
  "LIVE_CODING",
];
const DIFFICULTY_OPTIONS: InterviewDifficulty[] = [
  "INTERN",
  "JUNIOR",
  "MID",
  "SENIOR",
  "STAFF",
];
const LANGUAGE_OPTIONS = ["English", "Turkish", "German", "French", "Spanish"];
const WORK_MODE_OPTIONS: JobWorkMode[] = ["REMOTE", "HYBRID", "ON_SITE"];
const CODING_LANGUAGE_OPTIONS: CodingLanguage[] = [
  "javascript",
  "typescript",
  "python",
  "java",
  "go",
  "csharp",
  "cpp",
];
const EXPIRATION_OPTIONS = [
  { value: "14d", label: "14 days" },
  { value: "30d", label: "30 days" },
  { value: "60d", label: "60 days" },
  { value: "90d", label: "90 days" },
  { value: "custom", label: "Custom date" },
  { value: "none", label: "No expiry" },
] as const;
type ExpirationOption = (typeof EXPIRATION_OPTIONS)[number]["value"];
const DISCIPLINES: Discipline[] = [
  "FRONTEND",
  "BACKEND",
  "FULLSTACK",
  "MOBILE",
  "DEVOPS",
  "DATA",
];
const DEFAULT_CRITERIA: ScorecardCriterion[] = [
  {
    name: "Role fundamentals",
    description: "Shows command of the core concepts required for this role.",
    weight: 35,
  },
  {
    name: "Problem solving",
    description:
      "Breaks down ambiguity, explains tradeoffs, and reasons clearly.",
    weight: 35,
  },
  {
    name: "Communication",
    description: "Structures answers clearly and collaborates like a teammate.",
    weight: 30,
  },
];

const APPLICATION_STAGE_KIND_OPTIONS: ApplicationStageKind[] = [
  "CV_SCREENING",
  "PHONE_SCREENING",
  "HR_INTERVIEW",
  "TECHNICAL_INTERVIEW",
  "CODING_CHALLENGE",
  "ASSIGNMENT",
  "FINAL_INTERVIEW",
  "OFFER",
  "CUSTOM",
];

const APPLICATION_STAGE_KIND_LABELS: Record<ApplicationStageKind, string> = {
  CV_SCREENING: "CV Screening",
  PHONE_SCREENING: "Phone Screening",
  HR_INTERVIEW: "HR Interview",
  TECHNICAL_INTERVIEW: "Technical Interview",
  CODING_CHALLENGE: "Coding Challenge",
  ASSIGNMENT: "Assignment / Case Study",
  FINAL_INTERVIEW: "Final Interview",
  OFFER: "Offer",
  CUSTOM: "Custom Stage",
};

const UNLOCK_MODE_LABELS: Record<StageUnlockMode, string> = {
  AVAILABLE_FROM_START: "Available from start",
  AUTOMATIC: "Unlock automatically",
  MANUAL: "Unlock manually",
};

const PROGRESSION_TRIGGER_LABELS: Record<StageProgressionTrigger, string> = {
  ON_COMPLETION: "After completion",
  ON_SUBMISSION: "After submission",
  ON_APPROVAL: "After recruiter approval",
};

const SUBMISSION_MODE_LABELS: Record<AssignmentSubmissionMode, string> = {
  FILE_ONLY: "File only",
  LINK_ONLY: "Link only",
  FILE_OR_LINK: "File or link",
};

interface WorkflowStageDraft {
  localId: string;
  kind: ApplicationStageKind;
  name: string;
  description: string;
  unlockMode: StageUnlockMode;
  progressionTrigger: StageProgressionTrigger;
  reviewerUserId: string;
  assignmentEnabled: boolean;
  assignmentTitle: string;
  assignmentDescription: string;
  assignmentRequirements: string;
  assignmentDeadlineDays: string;
  assignmentSubmissionMode: AssignmentSubmissionMode;
  assignmentAllowedExtensions: string;
  assignmentMaxFileSizeMb: string;
  revisionsAllowed: boolean;
  maxRevisions: string;
}

let workflowLocalCounter = 0;

/**
 * Recruiter form for creating OR editing a job posting. Captures the
 * configurable pipeline (which stages to run) plus the shared context
 * (seniority, JD, track hints) the candidate's interview will inherit.
 */
export function JobForm({
  job,
  initialWorkflow,
  templates = [],
}: {
  job?: JobPosting;
  initialWorkflow?: ApplicationStage[];
  templates?: JobTemplate[];
}) {
  const router = useRouter();
  const isEdit = job !== undefined;
  const [title, setTitle] = useState(job?.title ?? "");
  const [companyName, setCompanyName] = useState(job?.companyName ?? "");
  const [location, setLocation] = useState(job?.location ?? "");
  const [workMode, setWorkMode] = useState<JobWorkMode | "">(
    job?.workMode ?? "",
  );
  const [skills, setSkills] = useState((job?.skills ?? []).join(", "));
  const [description, setDescription] = useState(job?.description ?? "");
  const [seniority, setSeniority] = useState<InterviewDifficulty>(
    job?.seniority ?? "MID",
  );
  const [visibility, setVisibility] = useState<JobVisibility>(
    job?.visibility ?? "PUBLIC",
  );
  const [invitedEmails, setInvitedEmails] = useState("");
  const [stages, setStages] = useState<JobStage[]>(
    job?.stages ?? ["HR", "TECHNICAL"],
  );
  const [workflowStages, setWorkflowStages] = useState<WorkflowStageDraft[]>(
    () =>
      initialWorkflow && initialWorkflow.length > 0
        ? workflowStagesFromDefinitions(initialWorkflow)
        : defaultWorkflowStages(job?.stages ?? ["HR", "TECHNICAL"]),
  );
  const [language, setLanguage] = useState(job?.language ?? "English");
  const [codingLanguage, setCodingLanguage] = useState<CodingLanguage>(
    (job?.codingLanguage as CodingLanguage) ?? "javascript",
  );
  const [discipline, setDiscipline] = useState<Discipline | "">(
    job?.discipline ?? "",
  );
  const [specialization, setSpecialization] = useState<Specialization | "">(
    job?.specialization ?? "",
  );
  const [expirationOption, setExpirationOption] = useState<ExpirationOption>(
    job?.expiresAt ? "custom" : "30d",
  );
  const [customExpiryDate, setCustomExpiryDate] = useState(
    job?.expiresAt ? job.expiresAt.slice(0, 10) : "",
  );
  const [rubricName, setRubricName] = useState(
    job?.scorecardTemplate?.name ?? `${job?.title ?? "Role"} scorecard`,
  );
  const [passThreshold, setPassThreshold] = useState(
    String(job?.scorecardTemplate?.passThreshold ?? 70),
  );
  const [minimumCriterionScore, setMinimumCriterionScore] = useState(
    String(job?.scorecardTemplate?.minimumCriterionScore ?? 50),
  );
  const [criteria, setCriteria] = useState<ScorecardCriterion[]>(
    job?.scorecardTemplate?.criteria?.length
      ? job.scorecardTemplate.criteria
      : DEFAULT_CRITERIA,
  );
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
      prev.includes(stage) ? prev.filter((s) => s !== stage) : [...prev, stage],
    );
  };
  /** * Merge a saved template's defaults into the form. Only non-empty template * fields overwrite the current values, so picking a template never wipes * something the recruiter already typed with a blank default. */ const applyTemplate =
    (templateId: string) => {
      const template = templates.find((t) => t.id === templateId);
      if (!template) return;
      if (template.title) setTitle(template.title);
      if (template.description) setDescription(template.description);
      if (template.seniority) setSeniority(template.seniority);
      if (template.stages.length > 0) {
        setStages(template.stages);
        setWorkflowStages(defaultWorkflowStages(template.stages));
      }
      if (template.language) setLanguage(template.language);
      if (template.codingLanguage)
        setCodingLanguage(template.codingLanguage as CodingLanguage);
      if (template.discipline) {
        setDiscipline(template.discipline);
        setSpecialization(template.specialization ?? "");
      }
      const rubric = template.scorecardTemplate;
      if (rubric) {
        setRubricName(rubric.name);
        if (rubric.passThreshold !== undefined)
          setPassThreshold(String(rubric.passThreshold));
        if (rubric.minimumCriterionScore !== undefined)
          setMinimumCriterionScore(String(rubric.minimumCriterionScore));
        if (rubric.criteria.length > 0) setCriteria(rubric.criteria);
      }
    };
  const canSubmit =
    title.trim().length >= 2 &&
    description.trim().length > 0 &&
    stages.length > 0 &&
    normalizedWorkflowStages(workflowStages).length > 0 &&
    normalizedCriteria(criteria).length > 0 &&
    !submitting;
  const handleSubmit = async () => {
    if (!canSubmit) return;
    setError(null);
    setSubmitting(true);
    try {
      // Track hints are only sent when a Technical stage + discipline are
      // chosen. On edit, dropping the Technical stage just omits them (the
      // backend leaves prior values untouched) — harmless, since only the
      // Technical stage ever reads discipline/specialization.
      const payload = {
        title: title.trim(),
        companyName: companyName.trim() || undefined,
        location: location.trim() || undefined,
        workMode: workMode || undefined,
        skills: parseSkillList(skills),
        description: description.trim(),
        seniority,
        visibility,
        stages,
        language: language.trim() || undefined,
        ...(!isEdit && visibility === "PRIVATE"
          ? { invitedEmails: parseEmailList(invitedEmails) }
          : {}),
        ...expirationPayload(expirationOption, customExpiryDate),
        scorecardTemplate: {
          name: rubricName.trim() || `${title.trim()} scorecard`,
          passThreshold: boundedNumber(passThreshold, 0, 100, 70),
          minimumCriterionScore: boundedNumber(
            minimumCriterionScore,
            0,
            100,
            50,
          ),
          criteria: normalizedCriteria(criteria),
        },
        ...(hasCoding ? { codingLanguage } : {}),
        ...(hasTechnical && discipline ? { discipline } : {}),
        ...(hasTechnical && discipline && specialization
          ? { specialization }
          : {}),
        applicationWorkflow: {
          changeSummary: isEdit
            ? "Configured from job form update"
            : "Configured during job creation",
          stages: normalizedWorkflowStages(workflowStages),
        },
      };
      if (isEdit) {
        await updateJobAction(job.id, payload);
      } else {
        await createJobAction(payload);
      }
      router.push("/recruiter/jobs");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setSubmitting(false);
    }
  };
  return (
    <div className="flex flex-col gap-8">
      {" "}
      {/* Start from a template — create mode only */}{" "}
      {!isEdit && templates.length > 0 && (
        <div className="flex flex-col gap-2 rounded-sm border border-dashed border-border bg-muted/30 p-4">
          {" "}
          <Label htmlFor="template-picker">Start from a template</Label>{" "}
          <p className="text-xs text-muted-foreground">
            {" "}
            Pre-fill this form from a saved blueprint. You can still tweak every
            field before creating the posting.{" "}
          </p>{" "}
          <Select onValueChange={applyTemplate}>
            {" "}
            <SelectTrigger id="template-picker" className="w-full max-w-sm">
              {" "}
              <SelectValue placeholder="Choose a template…" />{" "}
            </SelectTrigger>{" "}
            <SelectContent>
              {" "}
              {templates.map((template) => (
                <SelectItem key={template.id} value={template.id}>
                  {" "}
                  {template.name}{" "}
                </SelectItem>
              ))}{" "}
            </SelectContent>{" "}
          </Select>{" "}
        </div>
      )}{" "}
      {/* Title */}{" "}
      <div className="flex flex-col gap-2">
        {" "}
        <Label htmlFor="title">Position title</Label>{" "}
        <Input
          id="title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Senior Frontend Engineer"
          maxLength={200}
        />{" "}
      </div>{" "}
      <div className="grid gap-4 md:grid-cols-[1fr_0.75fr]">
        <div className="flex flex-col gap-2">
          <Label htmlFor="company-name">Company name</Label>
          <Input
            id="company-name"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            placeholder="Supernova Labs"
            maxLength={160}
          />
          <p className="text-xs text-muted-foreground">
            Shown on candidate job cards. Leave blank to show only the role.
          </p>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="location">Location</Label>
          <Input
            id="location"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Istanbul, Turkey"
            maxLength={160}
          />
          <p className="text-xs text-muted-foreground">
            Candidate-facing city, country, region, or timezone label.
          </p>
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-[0.75fr_1fr]">
        <div className="flex flex-col gap-2">
          <Label>Work mode</Label>
          <Select
            value={workMode || "UNSPECIFIED"}
            onValueChange={(value) =>
              setWorkMode(value === "UNSPECIFIED" ? "" : (value as JobWorkMode))
            }
          >
            <SelectTrigger>
              <SelectValue placeholder="Choose work mode" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="UNSPECIFIED">Not specified</SelectItem>
              {WORK_MODE_OPTIONS.map((option) => (
                <SelectItem key={option} value={option}>
                  {JOB_WORK_MODE_LABELS[option]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="skills">Skills and keywords</Label>
          <Input
            id="skills"
            value={skills}
            onChange={(e) => setSkills(e.target.value)}
            placeholder="React, TypeScript, GraphQL"
          />
          <p className="text-xs text-muted-foreground">
            Used by candidate search and shown on public job cards.
          </p>
        </div>
      </div>
      <div className="grid gap-4">
        <div className="flex flex-col gap-2">
          <Label>Posting visibility</Label>
          <div className="grid grid-cols-2 gap-2">
            {(["PUBLIC", "PRIVATE"] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setVisibility(option)}
                className={cn(
                  "rounded-sm border px-3 py-2 text-left text-sm font-medium transition",
                  visibility === option
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-muted-foreground hover:border-foreground/30",
                )}
              >
                {option === "PUBLIC" ? "Public" : "Private"}
                <span className="mt-1 block text-xs font-normal opacity-80">
                  {option === "PUBLIC"
                    ? "Listed for candidates"
                    : "Invite-only apply"}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
      {!isEdit && visibility === "PRIVATE" && (
        <div className="flex flex-col gap-2 rounded-sm border border-border bg-muted/25 p-4">
          <Label htmlFor="invited-emails">Initial invited candidates</Label>
          <Textarea
            id="invited-emails"
            value={invitedEmails}
            onChange={(e) => setInvitedEmails(e.target.value)}
            placeholder="candidate@example.com, another@example.com"
            rows={3}
          />
          <p className="text-xs text-muted-foreground">
            Separate emails with commas, spaces, or new lines. Candidates must
            sign in with one of these emails to start a private posting.
          </p>
        </div>
      )}{" "}
      {/* Seniority */}{" "}
      <div className="flex flex-col gap-2">
        {" "}
        <Label>Seniority</Label>{" "}
        <div className="flex flex-wrap gap-2">
          {" "}
          {DIFFICULTY_OPTIONS.map((level) => (
            <button
              key={level}
              type="button"
              onClick={() => setSeniority(level)}
              className={cn(
                "rounded-sm border px-3 py-1.5 text-sm font-medium transition",
                seniority === level
                  ? "border-primary/60 bg-primary/10 text-primary"
                  : "border-border bg-card text-muted-foreground hover:border-primary/40",
              )}
            >
              {" "}
              {INTERVIEW_DIFFICULTY_LABELS[level]}{" "}
            </button>
          ))}{" "}
        </div>{" "}
      </div>{" "}
      {/* Stages */}{" "}
      <div className="flex flex-col gap-2">
        {" "}
        <Label>Interview stages</Label>{" "}
        <p className="text-xs text-muted-foreground">
          {" "}
          Candidates run these stages in order: HR, technical, AI usage, English
          proficiency, then live coding when selected. Pick at least one.{" "}
        </p>{" "}
        <div className="flex flex-wrap gap-2">
          {" "}
          {STAGE_OPTIONS.map((stage) => (
            <button
              key={stage}
              type="button"
              onClick={() => toggleStage(stage)}
              className={cn(
                "rounded-sm border px-3 py-1.5 text-sm font-medium transition",
                stages.includes(stage)
                  ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-700 dark:text-emerald-300"
                  : "border-border bg-card text-muted-foreground hover:border-emerald-400/30",
              )}
            >
              {" "}
              {INTERVIEW_CATEGORY_LABELS[stage]}{" "}
            </button>
          ))}{" "}
        </div>{" "}
      </div>{" "}
      {/* Application workflow */}{" "}
      <div className="flex flex-col gap-4 border border-border bg-card p-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
          <div className="flex flex-col gap-1">
            <Label className="flex items-center gap-1">
              Application workflow
              <InfoHint content="This is the candidate application process recruiters manage after a job is published. Changing it later creates a new workflow version for future applicants only." />
            </Label>
            <p className="max-w-3xl text-xs leading-5 text-muted-foreground">
              Configure candidate-visible stages, unlock rules, recruiter
              approval gates, reviewer ownership, and automatic assignments.
              Active applications keep the workflow version they started with.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setWorkflowStages(defaultWorkflowStages(stages))}
          >
            Sync from interview stages
          </Button>
        </div>

        <div className="flex flex-col gap-3">
          {workflowStages.map((stage, index) => (
            <div
              key={stage.localId}
              className="grid gap-4 border border-border bg-background p-4"
            >
              <div className="grid gap-3 lg:grid-cols-[170px_1fr_1fr_120px]">
                <div className="flex flex-col gap-2">
                  <Label>Stage type</Label>
                  <Select
                    value={stage.kind}
                    onValueChange={(value) =>
                      updateWorkflowStage(index, {
                        kind: value as ApplicationStageKind,
                        name:
                          stage.name.trim() ===
                          APPLICATION_STAGE_KIND_LABELS[stage.kind]
                            ? APPLICATION_STAGE_KIND_LABELS[
                                value as ApplicationStageKind
                              ]
                            : stage.name,
                      })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {APPLICATION_STAGE_KIND_OPTIONS.map((option) => (
                        <SelectItem key={option} value={option}>
                          {APPLICATION_STAGE_KIND_LABELS[option]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex flex-col gap-2">
                  <Label>Stage name</Label>
                  <Input
                    value={stage.name}
                    onChange={(event) =>
                      updateWorkflowStage(index, { name: event.target.value })
                    }
                    maxLength={120}
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <Label>Reviewer user id</Label>
                  <Input
                    value={stage.reviewerUserId}
                    onChange={(event) =>
                      updateWorkflowStage(index, {
                        reviewerUserId: event.target.value,
                      })
                    }
                    placeholder="Optional Clerk user id"
                    maxLength={128}
                  />
                </div>
                <div className="flex items-end justify-end gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => moveWorkflowStage(index, -1)}
                    disabled={index === 0}
                    aria-label="Move stage up"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => moveWorkflowStage(index, 1)}
                    disabled={index === workflowStages.length - 1}
                    aria-label="Move stage down"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() =>
                      setWorkflowStages((prev) =>
                        prev.filter((_, stageIndex) => stageIndex !== index),
                      )
                    }
                    disabled={workflowStages.length === 1}
                    aria-label="Remove application stage"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <div className="flex flex-col gap-2">
                  <Label>Unlock behavior</Label>
                  <Select
                    value={stage.unlockMode}
                    onValueChange={(value) =>
                      updateWorkflowStage(index, {
                        unlockMode: value as StageUnlockMode,
                      })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(
                        Object.keys(UNLOCK_MODE_LABELS) as StageUnlockMode[]
                      ).map((option) => (
                        <SelectItem key={option} value={option}>
                          {UNLOCK_MODE_LABELS[option]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex flex-col gap-2">
                  <Label>Progression rule</Label>
                  <Select
                    value={stage.progressionTrigger}
                    onValueChange={(value) =>
                      updateWorkflowStage(index, {
                        progressionTrigger: value as StageProgressionTrigger,
                      })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(
                        Object.keys(
                          PROGRESSION_TRIGGER_LABELS,
                        ) as StageProgressionTrigger[]
                      ).map((option) => (
                        <SelectItem key={option} value={option}>
                          {PROGRESSION_TRIGGER_LABELS[option]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <Label>Stage description</Label>
                <Textarea
                  value={stage.description}
                  onChange={(event) =>
                    updateWorkflowStage(index, {
                      description: event.target.value,
                    })
                  }
                  placeholder="Candidate-visible expectations for this stage."
                  rows={2}
                  maxLength={4000}
                />
              </div>

              <div className="border-t border-border pt-4">
                <label className="flex items-start gap-3 text-sm">
                  <input
                    type="checkbox"
                    checked={stage.assignmentEnabled}
                    onChange={(event) =>
                      updateWorkflowStage(index, {
                        assignmentEnabled: event.target.checked,
                        kind: event.target.checked ? "ASSIGNMENT" : stage.kind,
                        progressionTrigger: event.target.checked
                          ? "ON_APPROVAL"
                          : stage.progressionTrigger,
                      })
                    }
                    className="mt-1 h-4 w-4"
                  />
                  <span>
                    <span className="block font-medium">
                      Attach assignment template
                    </span>
                    <span className="mt-1 block text-xs leading-5 text-muted-foreground">
                      New applications receive this assignment automatically
                      with a deadline calculated from the application date.
                    </span>
                  </span>
                </label>

                {stage.assignmentEnabled && (
                  <div className="mt-4 grid gap-3">
                    <div className="grid gap-3 md:grid-cols-[1fr_140px_170px]">
                      <div className="flex flex-col gap-2">
                        <Label>Assignment title</Label>
                        <Input
                          value={stage.assignmentTitle}
                          onChange={(event) =>
                            updateWorkflowStage(index, {
                              assignmentTitle: event.target.value,
                            })
                          }
                          maxLength={160}
                        />
                      </div>
                      <div className="flex flex-col gap-2">
                        <Label>Deadline days</Label>
                        <Input
                          type="number"
                          min={1}
                          max={90}
                          value={stage.assignmentDeadlineDays}
                          onChange={(event) =>
                            updateWorkflowStage(index, {
                              assignmentDeadlineDays: event.target.value,
                            })
                          }
                        />
                      </div>
                      <div className="flex flex-col gap-2">
                        <Label>Submission type</Label>
                        <Select
                          value={stage.assignmentSubmissionMode}
                          onValueChange={(value) =>
                            updateWorkflowStage(index, {
                              assignmentSubmissionMode:
                                value as AssignmentSubmissionMode,
                            })
                          }
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {(
                              Object.keys(
                                SUBMISSION_MODE_LABELS,
                              ) as AssignmentSubmissionMode[]
                            ).map((option) => (
                              <SelectItem key={option} value={option}>
                                {SUBMISSION_MODE_LABELS[option]}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div className="flex flex-col gap-2">
                      <Label>Assignment description</Label>
                      <Textarea
                        value={stage.assignmentDescription}
                        onChange={(event) =>
                          updateWorkflowStage(index, {
                            assignmentDescription: event.target.value,
                          })
                        }
                        rows={3}
                        maxLength={8000}
                      />
                    </div>
                    <div className="grid gap-3 md:grid-cols-[1fr_170px_150px_140px]">
                      <div className="flex flex-col gap-2">
                        <Label>Requirements</Label>
                        <Input
                          value={stage.assignmentRequirements}
                          onChange={(event) =>
                            updateWorkflowStage(index, {
                              assignmentRequirements: event.target.value,
                            })
                          }
                          placeholder="Optional acceptance criteria"
                        />
                      </div>
                      <div className="flex flex-col gap-2">
                        <Label>Allowed extensions</Label>
                        <Input
                          value={stage.assignmentAllowedExtensions}
                          onChange={(event) =>
                            updateWorkflowStage(index, {
                              assignmentAllowedExtensions: event.target.value,
                            })
                          }
                          placeholder="pdf, zip"
                        />
                      </div>
                      <div className="flex flex-col gap-2">
                        <Label>Max file MB</Label>
                        <Input
                          type="number"
                          min={1}
                          max={50}
                          value={stage.assignmentMaxFileSizeMb}
                          onChange={(event) =>
                            updateWorkflowStage(index, {
                              assignmentMaxFileSizeMb: event.target.value,
                            })
                          }
                        />
                      </div>
                      <div className="flex flex-col gap-2">
                        <Label>Max revisions</Label>
                        <Input
                          type="number"
                          min={1}
                          max={10}
                          disabled={!stage.revisionsAllowed}
                          value={stage.maxRevisions}
                          onChange={(event) =>
                            updateWorkflowStage(index, {
                              maxRevisions: event.target.value,
                            })
                          }
                        />
                      </div>
                    </div>
                    <label className="flex items-center gap-2 text-sm text-muted-foreground">
                      <input
                        type="checkbox"
                        checked={stage.revisionsAllowed}
                        onChange={(event) =>
                          updateWorkflowStage(index, {
                            revisionsAllowed: event.target.checked,
                          })
                        }
                      />
                      Allow recruiter-requested revisions
                    </label>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        <Button
          type="button"
          variant="outline"
          className="w-fit gap-2"
          onClick={() =>
            setWorkflowStages((prev) => [
              ...prev,
              createWorkflowStageDraft("ASSIGNMENT", prev.length),
            ])
          }
        >
          <Plus className="h-4 w-4" /> Add application stage
        </Button>
      </div>
      {/* Job description */}{" "}
      <div className="flex flex-col gap-2">
        {" "}
        <Label htmlFor="description">Job description</Label>{" "}
        <Textarea
          id="description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Responsibilities, required skills, tech stack. Every stage uses this to tailor its questions."
          rows={8}
          maxLength={8000}
        />{" "}
      </div>{" "}
      {/* Spoken language */}{" "}
      <div className="flex flex-col gap-2">
        {" "}
        <Label htmlFor="language" className="flex items-center gap-1">
          {" "}
          Spoken language (voice stages){" "}
          <InfoHint content="The language the AI interviewer speaks during voice stages. Typed AI Usage and Coding stages are unaffected." />{" "}
        </Label>{" "}
        <Select value={language} onValueChange={setLanguage}>
          {" "}
          <SelectTrigger id="language" className="w-full max-w-xs">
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
      </div>{" "}
      {/* Expiration */}{" "}
      <div className="flex flex-col gap-2">
        {" "}
        <Label>Posting expiration</Label>{" "}
        <p className="text-xs text-muted-foreground">
          {" "}
          Expired links stay visible to recruiters but stop accepting new
          candidate pipelines.{" "}
        </p>{" "}
        <div className="flex flex-wrap gap-2">
          {" "}
          {EXPIRATION_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setExpirationOption(option.value)}
              className={cn(
                "rounded-sm border px-3 py-1.5 text-sm font-medium transition",
                expirationOption === option.value
                  ? "border-primary/60 bg-primary/10 text-primary"
                  : "border-border bg-card text-muted-foreground hover:border-primary/40",
              )}
            >
              {" "}
              {option.label}{" "}
            </button>
          ))}{" "}
        </div>{" "}
        {expirationOption === "custom" && (
          <Input
            type="date"
            value={customExpiryDate}
            onChange={(e) => setCustomExpiryDate(e.target.value)}
            className="max-w-xs"
          />
        )}{" "}
      </div>{" "}
      {/* Coding language — only when a coding stage is configured */}{" "}
      {hasCoding && (
        <div className="flex flex-col gap-2">
          {" "}
          <Label>Coding stage language</Label>{" "}
          <div className="flex flex-wrap gap-2">
            {" "}
            {CODING_LANGUAGE_OPTIONS.map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => setCodingLanguage(lang)}
                className={cn(
                  "rounded-sm border px-3 py-1.5 text-sm font-medium transition",
                  codingLanguage === lang
                    ? "border-primary/60 bg-primary/10 text-primary"
                    : "border-border bg-card text-muted-foreground hover:border-primary/40",
                )}
              >
                {" "}
                {CODING_LANGUAGE_LABELS[lang]}{" "}
              </button>
            ))}{" "}
          </div>{" "}
        </div>
      )}{" "}
      {/* Technical track hints — only when a technical stage is configured */}{" "}
      {hasTechnical && (
        <div className="flex flex-col gap-4">
          {" "}
          <div className="flex flex-col gap-2">
            {" "}
            <Label>Technical track (optional)</Label>{" "}
            <p className="text-xs text-muted-foreground">
              {" "}
              Force a discipline for the technical stage. Leave unset to let the
              plan generator infer it from the JD.{" "}
            </p>{" "}
            <div className="flex flex-wrap gap-2">
              {" "}
              {DISCIPLINES.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => {
                    setDiscipline((prev) => (prev === d ? "" : d));
                    setSpecialization("");
                  }}
                  className={cn(
                    "rounded-sm border px-3 py-1.5 text-xs font-medium transition",
                    discipline === d
                      ? "border-primary/60 bg-primary/10 text-primary"
                      : "border-border bg-card text-muted-foreground hover:border-primary/40",
                  )}
                >
                  {" "}
                  {DISCIPLINE_LABELS[d]}{" "}
                </button>
              ))}{" "}
            </div>{" "}
          </div>{" "}
          {discipline && (
            <div className="flex flex-col gap-2">
              {" "}
              <Label>Specialization (optional)</Label>{" "}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {" "}
                {specializationOptions.map((spec) => (
                  <button
                    key={spec}
                    type="button"
                    onClick={() =>
                      setSpecialization((prev) => (prev === spec ? "" : spec))
                    }
                    className={cn(
                      "rounded-sm border bg-card p-2.5 text-left text-sm transition",
                      specialization === spec
                        ? "border-primary/60 bg-primary/10 text-primary"
                        : "border-border text-muted-foreground hover:border-primary/40",
                    )}
                  >
                    {" "}
                    {SPECIALIZATION_LABELS[spec]}{" "}
                  </button>
                ))}{" "}
              </div>{" "}
            </div>
          )}{" "}
        </div>
      )}{" "}
      {/* Enterprise scorecard */}{" "}
      <div className="flex flex-col gap-4 rounded-sm border border-border bg-card/70 p-5">
        {" "}
        <div className="flex flex-col gap-1">
          {" "}
          <Label className="flex items-center gap-1">
            {" "}
            Scorecard template{" "}
            <InfoHint content="The rubric the AI grades this role against. Each criterion has a weight (share of the final score) and an optional knockout flag. Weights should add up to 100." />{" "}
          </Label>{" "}
          <p className="text-xs text-muted-foreground">
            {" "}
            Standardize how hiring teams review this role. Weights should add up
            to 100.{" "}
          </p>{" "}
        </div>{" "}
        <div className="grid gap-3 md:grid-cols-[1fr_140px_160px]">
          {" "}
          <div className="flex flex-col gap-2">
            {" "}
            <Label htmlFor="rubric-name">Rubric name</Label>{" "}
            <Input
              id="rubric-name"
              value={rubricName}
              onChange={(e) => setRubricName(e.target.value)}
              maxLength={120}
            />{" "}
          </div>{" "}
          <div className="flex flex-col gap-2">
            {" "}
            <Label htmlFor="pass-threshold" className="flex items-center gap-1">
              {" "}
              Pass score{" "}
              <InfoHint content="The minimum overall score (0–100) a candidate needs for this role to count as a pass." />{" "}
            </Label>{" "}
            <Input
              id="pass-threshold"
              type="number"
              min={0}
              max={100}
              value={passThreshold}
              onChange={(e) => setPassThreshold(e.target.value)}
            />{" "}
          </div>{" "}
          <div className="flex flex-col gap-2">
            {" "}
            <Label
              htmlFor="criterion-threshold"
              className="flex items-center gap-1"
            >
              {" "}
              Signal floor{" "}
              <InfoHint content="The minimum score any single criterion must reach. A candidate scoring below this on even one criterion is flagged, even if their overall score passes." />{" "}
            </Label>{" "}
            <Input
              id="criterion-threshold"
              type="number"
              min={0}
              max={100}
              value={minimumCriterionScore}
              onChange={(e) => setMinimumCriterionScore(e.target.value)}
            />{" "}
          </div>{" "}
        </div>{" "}
        <div className="flex flex-col gap-3">
          {" "}
          {criteria.map((criterion, index) => (
            <div
              key={index}
              className="grid gap-3 rounded-sm border border-border bg-background/40 p-3 lg:grid-cols-[1fr_88px_120px_40px]"
            >
              {" "}
              <div className="grid gap-2 md:grid-cols-[220px_1fr]">
                {" "}
                <Input
                  value={criterion.name}
                  onChange={(e) =>
                    updateCriterion(index, { name: e.target.value })
                  }
                  placeholder="Signal name"
                  maxLength={80}
                />{" "}
                <Input
                  value={criterion.description}
                  onChange={(e) =>
                    updateCriterion(index, { description: e.target.value })
                  }
                  placeholder="What good evidence looks like"
                  maxLength={600}
                />{" "}
              </div>{" "}
              <Input
                type="number"
                min={0}
                max={100}
                value={criterion.weight}
                onChange={(e) =>
                  updateCriterion(index, {
                    weight: boundedNumber(e.target.value, 0, 100, 0),
                  })
                }
                aria-label="Weight"
              />{" "}
              <button
                type="button"
                onClick={() =>
                  updateCriterion(index, { knockout: !criterion.knockout })
                }
                className={cn(
                  "rounded-sm border px-3 py-2 text-xs font-medium transition",
                  criterion.knockout
                    ? "border-red-400/40 bg-red-400/10 text-red-700 dark:text-red-300"
                    : "border-border text-muted-foreground hover:border-primary/40",
                )}
              >
                {" "}
                Knockout{" "}
              </button>{" "}
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() =>
                  setCriteria((prev) => prev.filter((_, i) => i !== index))
                }
                disabled={criteria.length === 1}
                aria-label="Remove criterion"
              >
                {" "}
                <Trash2 className="h-4 w-4" />
              </Button>{" "}
            </div>
          ))}{" "}
        </div>{" "}
        <div className="flex items-center justify-between gap-3">
          {" "}
          <p className="text-xs text-muted-foreground">
            {" "}
            Current weight total:{" "}
            {criteria.reduce((sum, c) => sum + c.weight, 0)}{" "}
          </p>{" "}
          <Button
            type="button"
            variant="outline"
            className="gap-2"
            onClick={() =>
              setCriteria((prev) => [
                ...prev,
                {
                  name: "New signal",
                  description: "Define what strong evidence looks like.",
                  weight: 0,
                },
              ])
            }
          >
            {" "}
            <Plus className="h-4 w-4" /> Add signal
          </Button>{" "}
        </div>{" "}
      </div>{" "}
      {/* Submit */}{" "}
      <Card className="flex flex-col gap-4 border-border bg-card p-6 sm:flex-row sm:items-center sm:justify-between">
        {" "}
        <div>
          {" "}
          <p className="text-sm text-muted-foreground">
            {" "}
            Candidates who open the link will run{" "}
          </p>{" "}
          <p className="mt-1 text-lg font-semibold text-foreground">
            {" "}
            {stages.length > 0
              ? stages.map((s) => INTERVIEW_CATEGORY_LABELS[s]).join(" · ")
              : "— pick at least one stage —"}{" "}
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
          onClick={handleSubmit}
          disabled={!canSubmit}
        >
          {" "}
          {submitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <ArrowRight className="h-4 w-4" />
          )}{" "}
          {submitting
            ? isEdit
              ? "Saving…"
              : "Creating…"
            : isEdit
              ? "Save changes"
              : "Create posting"}
        </Button>{" "}
      </Card>{" "}
    </div>
  );
  function updateCriterion(index: number, patch: Partial<ScorecardCriterion>) {
    setCriteria((prev) =>
      prev.map((criterion, i) =>
        i === index ? { ...criterion, ...patch } : criterion,
      ),
    );
  }
  function updateWorkflowStage(
    index: number,
    patch: Partial<WorkflowStageDraft>,
  ) {
    setWorkflowStages((prev) =>
      prev.map((stage, stageIndex) =>
        stageIndex === index ? { ...stage, ...patch } : stage,
      ),
    );
  }
  function moveWorkflowStage(index: number, direction: -1 | 1) {
    setWorkflowStages((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
  }
}

function defaultWorkflowStages(stages: JobStage[]): WorkflowStageDraft[] {
  const mapped = stages.map((stage) => workflowStageFromJobStage(stage));
  return [
    createWorkflowStageDraft("CV_SCREENING", 0, {
      unlockMode: "AVAILABLE_FROM_START",
      progressionTrigger: "ON_COMPLETION",
    }),
    ...mapped.map((stage, index) =>
      createWorkflowStageDraft(stage.kind, index + 1, {
        name: stage.name,
        unlockMode: index === 0 ? "AUTOMATIC" : "MANUAL",
        progressionTrigger: stage.progressionTrigger,
      }),
    ),
  ];
}

function workflowStageFromJobStage(stage: JobStage): {
  kind: ApplicationStageKind;
  name: string;
  progressionTrigger: StageProgressionTrigger;
} {
  if (stage === "HR") {
    return {
      kind: "HR_INTERVIEW",
      name: "HR Interview",
      progressionTrigger: "ON_COMPLETION",
    };
  }
  if (stage === "TECHNICAL") {
    return {
      kind: "TECHNICAL_INTERVIEW",
      name: "Technical Interview",
      progressionTrigger: "ON_COMPLETION",
    };
  }
  if (stage === "LIVE_CODING") {
    return {
      kind: "CODING_CHALLENGE",
      name: "Coding Challenge",
      progressionTrigger: "ON_COMPLETION",
    };
  }
  if (stage === "AI_USAGE") {
    return {
      kind: "CUSTOM",
      name: "AI Usage Assessment",
      progressionTrigger: "ON_COMPLETION",
    };
  }
  return {
    kind: "CUSTOM",
    name: "English Proficiency Assessment",
    progressionTrigger: "ON_COMPLETION",
  };
}

function createWorkflowStageDraft(
  kind: ApplicationStageKind,
  index: number,
  overrides: Partial<WorkflowStageDraft> = {},
): WorkflowStageDraft {
  const isAssignment = kind === "ASSIGNMENT";
  return {
    localId: `workflow-stage-${workflowLocalCounter++}`,
    kind,
    name: APPLICATION_STAGE_KIND_LABELS[kind],
    description: "",
    unlockMode: index === 0 ? "AVAILABLE_FROM_START" : "AUTOMATIC",
    progressionTrigger: isAssignment ? "ON_APPROVAL" : "ON_COMPLETION",
    reviewerUserId: "",
    assignmentEnabled: isAssignment,
    assignmentTitle: "Role case study",
    assignmentDescription:
      "Complete the case study and submit your work before the deadline.",
    assignmentRequirements: "",
    assignmentDeadlineDays: "7",
    assignmentSubmissionMode: "FILE_OR_LINK",
    assignmentAllowedExtensions: "pdf, zip",
    assignmentMaxFileSizeMb: "10",
    revisionsAllowed: false,
    maxRevisions: "1",
    ...overrides,
  };
}

function workflowStagesFromDefinitions(
  stages: ApplicationStage[],
): WorkflowStageDraft[] {
  return [...stages]
    .sort((a, b) => a.order - b.order)
    .map((stage, index) => {
      const template = stage.assignmentTemplate ?? null;
      const maxFileSizeMb = template?.maxFileSizeBytes
        ? Math.max(1, Math.round(template.maxFileSizeBytes / 1024 / 1024))
        : 10;
      return createWorkflowStageDraft(stage.kind, index, {
        name: stage.name,
        description: stage.description ?? "",
        unlockMode: stage.unlockMode,
        progressionTrigger: stage.progressionTrigger,
        reviewerUserId: stage.reviewerUserId ?? "",
        assignmentEnabled: template !== null,
        assignmentTitle: template?.title ?? "Role case study",
        assignmentDescription:
          template?.description ??
          "Complete the case study and submit your work before the deadline.",
        assignmentRequirements: template?.requirements ?? "",
        assignmentDeadlineDays: String(template?.deadlineOffsetDays ?? 7),
        assignmentSubmissionMode: template?.submissionMode ?? "FILE_OR_LINK",
        assignmentAllowedExtensions: (
          template?.allowedExtensions ?? ["pdf", "zip"]
        ).join(", "),
        assignmentMaxFileSizeMb: String(maxFileSizeMb),
        revisionsAllowed: template?.revisionsAllowed ?? false,
        maxRevisions: String(template?.maxRevisions ?? 1),
      });
    });
}

function normalizedWorkflowStages(
  stages: WorkflowStageDraft[],
): ApplicationStageDefinitionInput[] {
  return stages
    .map((stage): ApplicationStageDefinitionInput | null => {
      const name = stage.name.trim();
      if (name.length < 2) return null;
      const assignmentTemplate =
        stage.assignmentEnabled && stage.assignmentTitle.trim().length >= 2
          ? {
              title: stage.assignmentTitle.trim(),
              description:
                stage.assignmentDescription.trim() ||
                "Complete the assignment and submit it before the deadline.",
              requirements: stage.assignmentRequirements.trim() || null,
              deadlineOffsetDays: boundedNumber(
                stage.assignmentDeadlineDays,
                1,
                90,
                7,
              ),
              submissionMode: stage.assignmentSubmissionMode,
              allowedExtensions: parseExtensionList(
                stage.assignmentAllowedExtensions,
              ),
              maxFileSizeBytes:
                boundedNumber(stage.assignmentMaxFileSizeMb, 1, 50, 10) *
                1024 *
                1024,
              revisionsAllowed: stage.revisionsAllowed,
              maxRevisions: stage.revisionsAllowed
                ? boundedNumber(stage.maxRevisions, 1, 10, 1)
                : null,
            }
          : null;
      return {
        kind: stage.kind,
        name,
        description: stage.description.trim() || null,
        unlockMode: stage.unlockMode,
        progressionTrigger: stage.progressionTrigger,
        reviewerUserId: stage.reviewerUserId.trim() || null,
        assignmentTemplate,
      };
    })
    .filter(
      (stage): stage is ApplicationStageDefinitionInput => stage !== null,
    );
}
function expirationPayload(option: ExpirationOption, customDate: string) {
  if (option === "none") {
    return { expiresAt: null };
  }
  if (option === "custom") {
    return customDate
      ? { expiresAt: new Date(`${customDate}T23:59:59.999`).toISOString() }
      : {};
  }
  return { expirationPreset: option };
}
function boundedNumber(
  value: string | number,
  min: number,
  max: number,
  fallback: number,
) {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(min, Math.min(max, Math.round(parsed)));
}
function normalizedCriteria(criteria: ScorecardCriterion[]) {
  return criteria
    .map((criterion) => ({
      name: criterion.name.trim(),
      description: criterion.description.trim(),
      weight: boundedNumber(criterion.weight, 0, 100, 0),
      knockout: Boolean(criterion.knockout),
    }))
    .filter((criterion) => criterion.name.length >= 2 && criterion.description);
}

function parseEmailList(value: string): string[] {
  return Array.from(
    new Set(
      value
        .split(/[\s,;]+/)
        .map((email) => email.trim().toLowerCase())
        .filter(Boolean),
    ),
  );
}

function parseSkillList(value: string): string[] {
  return Array.from(
    new Set(
      value
        .split(/[\n,;]+/)
        .map((skill) => skill.trim())
        .filter(Boolean),
    ),
  ).slice(0, 30);
}

function parseExtensionList(value: string): string[] {
  const parsed = Array.from(
    new Set(
      value
        .split(/[\s,;]+/)
        .map((extension) => extension.trim().replace(/^\./, "").toLowerCase())
        .filter(Boolean),
    ),
  ).slice(0, 12);
  return parsed.length > 0 ? parsed : ["pdf", "zip"];
}
