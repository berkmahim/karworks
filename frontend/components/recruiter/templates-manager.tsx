"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ClipboardCheck,
  FileText,
  Loader2,
  Mail,
  MessageSquareText,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import {
  DataPanel,
  DataPanelHeader,
  DataPanelTitle,
} from "@/components/ui/data-display";
import { cn } from "@/lib/utils";
import {
  createAiUsageScenarioAction,
  createEmailTemplateAction,
  createEnglishMcqQuestionAction,
  createJobTemplateAction,
  createQuestionBankItemAction,
  deleteAiUsageScenarioAction,
  deleteEmailTemplateAction,
  deleteEnglishMcqQuestionAction,
  deleteJobTemplateAction,
  deleteQuestionBankItemAction,
  updateAiUsageScenarioAction,
  updateEmailTemplateAction,
  updateEnglishMcqQuestionAction,
  updateJobTemplateAction,
  updateQuestionBankItemAction,
} from "@/app/actions/templates";
import {
  type AiUsageScenarioKind,
  type AuthoredAiUsageScenario,
  type AuthoredEnglishMcqQuestion,
  CODING_LANGUAGE_LABELS,
  DISCIPLINE_LABELS,
  INTERVIEW_CATEGORY_LABELS,
  INTERVIEW_DIFFICULTY_LABELS,
  SPECIALIZATIONS_BY_DISCIPLINE,
  SPECIALIZATION_LABELS,
  type CodingLanguage,
  type Discipline,
  type EmailTemplate,
  type InterviewCategory,
  type InterviewDifficulty,
  type JobStage,
  type JobTemplate,
  type QuestionBankItem,
  type RecruiterCommunicationType,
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
const CODING_LANGUAGE_OPTIONS: CodingLanguage[] = [
  "javascript",
  "typescript",
  "python",
  "java",
  "go",
  "csharp",
  "cpp",
];
const DISCIPLINES: Discipline[] = [
  "FRONTEND",
  "BACKEND",
  "FULLSTACK",
  "MOBILE",
  "DEVOPS",
  "DATA",
];
const QUESTION_CATEGORIES: InterviewCategory[] = [
  "HR",
  "TECHNICAL",
  "AI_USAGE",
  "ENGLISH_PROFICIENCY",
  "LIVE_CODING",
];
const EMAIL_TEMPLATE_TYPES: RecruiterCommunicationType[] = [
  "INVITE",
  "REMINDER",
  "ADVANCE",
  "REJECT",
  "CUSTOM",
];
const EMAIL_TEMPLATE_TYPE_LABELS: Record<RecruiterCommunicationType, string> = {
  INVITE: "Invite",
  REMINDER: "Reminder",
  ADVANCE: "Advance",
  REJECT: "Reject",
  CUSTOM: "Custom",
};
const EMAIL_TEMPLATE_TOKENS = [
  "{{jobTitle}}",
  "{{candidateEmail}}",
  "{{link}}",
];
const AI_USAGE_KIND_LABELS: Record<AiUsageScenarioKind, string> = {
  PROMPT_AUTHORING: "Prompt authoring",
  BUG_GUIDANCE: "Bug guidance",
};
const AI_USAGE_KIND_OPTIONS: AiUsageScenarioKind[] = [
  "PROMPT_AUTHORING",
  "BUG_GUIDANCE",
];
type Tab =
  | "templates"
  | "questions"
  | "emails"
  | "assessments"; /** * Recruiter management surface for reusable job-posting blueprints and the * interview question bank. Two tabs share a layout; each is a list with * create/edit dialogs and inline delete. All writes route through server * actions that re-validate `/recruiter/templates`. */
export function TemplatesManager({
  templates,
  questions,
  emailTemplates,
  aiUsageScenarios,
  englishQuestions,
}: {
  templates: JobTemplate[];
  questions: QuestionBankItem[];
  emailTemplates: EmailTemplate[];
  aiUsageScenarios: AuthoredAiUsageScenario[];
  englishQuestions: AuthoredEnglishMcqQuestion[];
}) {
  const [tab, setTab] = useState<Tab>("templates");
  return (
    <div className="flex flex-col gap-6">
      {" "}
      <div className="flex flex-wrap gap-2">
        {" "}
        <TabButton
          active={tab === "templates"}
          onClick={() => setTab("templates")}
          icon={<FileText className="h-4 w-4" />}
          label="Job templates"
          count={templates.length}
        />{" "}
        <TabButton
          active={tab === "questions"}
          onClick={() => setTab("questions")}
          icon={<MessageSquareText className="h-4 w-4" />}
          label="Question bank"
          count={questions.length}
        />{" "}
        <TabButton
          active={tab === "emails"}
          onClick={() => setTab("emails")}
          icon={<Mail className="h-4 w-4" />}
          label="Email templates"
          count={emailTemplates.length}
        />{" "}
        <TabButton
          active={tab === "assessments"}
          onClick={() => setTab("assessments")}
          icon={<ClipboardCheck className="h-4 w-4" />}
          label="Assessments"
          count={aiUsageScenarios.length + englishQuestions.length}
        />{" "}
      </div>{" "}
      {tab === "templates" ? (
        <JobTemplatesPanel templates={templates} />
      ) : tab === "questions" ? (
        <QuestionBankPanel questions={questions} />
      ) : tab === "emails" ? (
        <EmailTemplatesPanel templates={emailTemplates} />
      ) : (
        <AssessmentContentPanel
          aiUsageScenarios={aiUsageScenarios}
          englishQuestions={englishQuestions}
        />
      )}{" "}
    </div>
  );
}
function TabButton({
  active,
  onClick,
  icon,
  label,
  count,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  count: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "inline-flex items-center gap-2 rounded-sm border px-3.5 py-2 text-sm font-medium transition",
        active
          ? "border-primary/60 bg-primary/10 text-primary"
          : "border-border bg-card text-muted-foreground hover:border-primary/40",
      )}
    >
      {" "}
      {icon} {label}{" "}
      <span className="rounded-full bg-muted/70 px-1.5 text-xs text-muted-foreground">
        {" "}
        {count}{" "}
      </span>{" "}
    </button>
  );
}
// ── Job templates ─────────────────────────────────────────────────────────
function JobTemplatesPanel({ templates }: { templates: JobTemplate[] }) {
  const [editing, setEditing] = useState<JobTemplate | null>(null);
  const [creating, setCreating] = useState(false);
  return (
    <DataPanel>
      {" "}
      <DataPanelHeader className="flex flex-row items-center justify-between gap-3">
        {" "}
        <DataPanelTitle
          eyebrow="Reusable"
          title="Job templates"
          description="Blueprints recruiters merge into the create-job form."
          hint="Saved presets for new postings — seniority, interview stages, language, and rubric. Pick one when creating a job to pre-fill the form instead of starting blank."
        />{" "}
        <Button className="gap-2" onClick={() => setCreating(true)}>
          {" "}
          <Plus className="h-4 w-4" /> New template
        </Button>{" "}
      </DataPanelHeader>{" "}
      {templates.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-5 w-5" />}
          title="No templates yet"
          description="Create a template to pre-fill the seniority, stages, and rubric on new postings."
        />
      ) : (
        <ul className="divide-y divide-border border-t border-border">
          {" "}
          {templates.map((template) => (
            <li
              key={template.id}
              className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
            >
              {" "}
              <div className="min-w-0">
                {" "}
                <p className="font-medium text-foreground">
                  {template.name}
                </p>{" "}
                <p className="mt-0.5 truncate text-sm text-muted-foreground">
                  {" "}
                  {template.title || "No default title"}{" "}
                </p>{" "}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {" "}
                  {template.seniority && (
                    <Badge variant="outline">
                      {" "}
                      {INTERVIEW_DIFFICULTY_LABELS[template.seniority]}{" "}
                    </Badge>
                  )}{" "}
                  {template.stages.map((stage) => (
                    <Badge key={stage} variant="secondary">
                      {" "}
                      {INTERVIEW_CATEGORY_LABELS[stage]}{" "}
                    </Badge>
                  ))}{" "}
                  {template.scorecardTemplate && (
                    <Badge variant="outline">Rubric</Badge>
                  )}{" "}
                </div>{" "}
              </div>{" "}
              <div className="flex shrink-0 items-center gap-1.5">
                {" "}
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  aria-label={`Edit ${template.name}`}
                  onClick={() => setEditing(template)}
                >
                  {" "}
                  <Pencil className="h-4 w-4" />
                </Button>{" "}
                <DeleteButton
                  label={`Delete ${template.name}`}
                  onConfirm={() => deleteJobTemplateAction(template.id)}
                />{" "}
              </div>{" "}
            </li>
          ))}{" "}
        </ul>
      )}{" "}
      {creating && <JobTemplateDialog onClose={() => setCreating(false)} />}{" "}
      {editing && (
        <JobTemplateDialog
          template={editing}
          onClose={() => setEditing(null)}
        />
      )}{" "}
    </DataPanel>
  );
}
function JobTemplateDialog({
  template,
  onClose,
}: {
  template?: JobTemplate;
  onClose: () => void;
}) {
  const router = useRouter();
  const isEdit = template !== undefined;
  const [name, setName] = useState(template?.name ?? "");
  const [title, setTitle] = useState(template?.title ?? "");
  const [description, setDescription] = useState(template?.description ?? "");
  const [seniority, setSeniority] = useState<InterviewDifficulty | "">(
    template?.seniority ?? "",
  );
  const [stages, setStages] = useState<JobStage[]>(template?.stages ?? []);
  const [language, setLanguage] = useState(template?.language ?? "");
  const [codingLanguage, setCodingLanguage] = useState<CodingLanguage | "">(
    (template?.codingLanguage as CodingLanguage | undefined) ?? "",
  );
  const [discipline, setDiscipline] = useState<Discipline | "">(
    template?.discipline ?? "",
  );
  const [specialization, setSpecialization] = useState<Specialization | "">(
    template?.specialization ?? "",
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const specializationOptions = useMemo(
    () => (discipline ? SPECIALIZATIONS_BY_DISCIPLINE[discipline] : []),
    [discipline],
  );
  const canSubmit = name.trim().length >= 2 && !submitting;
  const toggleStage = (stage: JobStage) =>
    setStages((prev) =>
      prev.includes(stage) ? prev.filter((s) => s !== stage) : [...prev, stage],
    );
  const handleSubmit = async () => {
    if (!canSubmit) return;
    setError(null);
    setSubmitting(true);
    // Only stages that are present gate the track / coding fields.
    const hasCoding = stages.includes("LIVE_CODING");
    const hasTechnical = stages.includes("TECHNICAL");
    const codingValue = hasCoding && codingLanguage ? codingLanguage : null;
    const disciplineValue = hasTechnical && discipline ? discipline : null;
    const specializationValue =
      hasTechnical && discipline && specialization ? specialization : null;
    try {
      if (template) {
        // PATCH: send `null` to clear a nullable field.
        await updateJobTemplateAction(template.id, {
          name: name.trim(),
          title: title.trim() || null,
          description: description.trim() || null,
          seniority: seniority || null,
          stages,
          language: language.trim() || null,
          codingLanguage: codingValue,
          discipline: disciplineValue,
          specialization: specializationValue,
        });
      } else {
        // POST: omit empties so the create payload stays minimal.
        await createJobTemplateAction({
          name: name.trim(),
          ...(title.trim() ? { title: title.trim() } : {}),
          ...(description.trim() ? { description: description.trim() } : {}),
          ...(seniority ? { seniority } : {}),
          stages,
          ...(language.trim() ? { language: language.trim() } : {}),
          ...(codingValue ? { codingLanguage: codingValue } : {}),
          ...(disciplineValue ? { discipline: disciplineValue } : {}),
          ...(specializationValue
            ? { specialization: specializationValue }
            : {}),
        });
      }
      router.refresh();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setSubmitting(false);
    }
  };
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      {" "}
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        {" "}
        <DialogHeader>
          {" "}
          <DialogTitle>
            {" "}
            {isEdit ? "Edit template" : "New job template"}{" "}
          </DialogTitle>{" "}
          <DialogDescription>
            {" "}
            Defaults the create-job form merges in. Only the name is
            required.{" "}
          </DialogDescription>{" "}
        </DialogHeader>{" "}
        <div className="flex flex-col gap-4">
          {" "}
          <Field label="Template name" htmlFor="tpl-name">
            {" "}
            <Input
              id="tpl-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Senior Frontend (EU)"
              maxLength={120}
            />{" "}
          </Field>{" "}
          <Field label="Default job title" htmlFor="tpl-title">
            {" "}
            <Input
              id="tpl-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Senior Frontend Engineer"
              maxLength={200}
            />{" "}
          </Field>{" "}
          <Field label="Default description" htmlFor="tpl-desc">
            {" "}
            <Textarea
              id="tpl-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              maxLength={8000}
            />{" "}
          </Field>{" "}
          <Field label="Default seniority">
            {" "}
            <div className="flex flex-wrap gap-2">
              {" "}
              {DIFFICULTY_OPTIONS.map((level) => (
                <Chip
                  key={level}
                  active={seniority === level}
                  onClick={() =>
                    setSeniority((prev) => (prev === level ? "" : level))
                  }
                >
                  {" "}
                  {INTERVIEW_DIFFICULTY_LABELS[level]}{" "}
                </Chip>
              ))}{" "}
            </div>{" "}
          </Field>{" "}
          <Field label="Default stages">
            {" "}
            <div className="flex flex-wrap gap-2">
              {" "}
              {STAGE_OPTIONS.map((stage) => (
                <Chip
                  key={stage}
                  active={stages.includes(stage)}
                  onClick={() => toggleStage(stage)}
                  tone="emerald"
                >
                  {" "}
                  {INTERVIEW_CATEGORY_LABELS[stage]}{" "}
                </Chip>
              ))}{" "}
            </div>{" "}
          </Field>{" "}
          <Field label="Spoken language" htmlFor="tpl-language">
            {" "}
            <Select
              value={language || "none"}
              onValueChange={(v) => setLanguage(v === "none" ? "" : v)}
            >
              {" "}
              <SelectTrigger id="tpl-language">
                {" "}
                <SelectValue placeholder="No default" />{" "}
              </SelectTrigger>{" "}
              <SelectContent>
                {" "}
                <SelectItem value="none">No default</SelectItem>{" "}
                {LANGUAGE_OPTIONS.map((opt) => (
                  <SelectItem key={opt} value={opt}>
                    {" "}
                    {opt}{" "}
                  </SelectItem>
                ))}{" "}
              </SelectContent>{" "}
            </Select>{" "}
          </Field>{" "}
          {stages.includes("LIVE_CODING") && (
            <Field label="Coding stage language">
              {" "}
              <div className="flex flex-wrap gap-2">
                {" "}
                {CODING_LANGUAGE_OPTIONS.map((lang) => (
                  <Chip
                    key={lang}
                    active={codingLanguage === lang}
                    onClick={() =>
                      setCodingLanguage((prev) => (prev === lang ? "" : lang))
                    }
                  >
                    {" "}
                    {CODING_LANGUAGE_LABELS[lang]}{" "}
                  </Chip>
                ))}{" "}
              </div>{" "}
            </Field>
          )}{" "}
          {stages.includes("TECHNICAL") && (
            <Field label="Technical track">
              {" "}
              <div className="flex flex-wrap gap-2">
                {" "}
                {DISCIPLINES.map((d) => (
                  <Chip
                    key={d}
                    active={discipline === d}
                    onClick={() => {
                      setDiscipline((prev) => (prev === d ? "" : d));
                      setSpecialization("");
                    }}
                  >
                    {" "}
                    {DISCIPLINE_LABELS[d]}{" "}
                  </Chip>
                ))}{" "}
              </div>{" "}
              {discipline && (
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {" "}
                  {specializationOptions.map((spec) => (
                    <Chip
                      key={spec}
                      active={specialization === spec}
                      onClick={() =>
                        setSpecialization((prev) => (prev === spec ? "" : spec))
                      }
                    >
                      {" "}
                      {SPECIALIZATION_LABELS[spec]}{" "}
                    </Chip>
                  ))}{" "}
                </div>
              )}{" "}
            </Field>
          )}{" "}
          {error && (
            <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
          )}{" "}
          <div className="flex justify-end gap-2">
            {" "}
            <Button variant="outline" onClick={onClose} disabled={submitting}>
              {" "}
              Cancel
            </Button>{" "}
            <Button
              className="gap-2"
              onClick={handleSubmit}
              disabled={!canSubmit}
            >
              {" "}
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}{" "}
              {isEdit ? "Save changes" : "Create template"}
            </Button>{" "}
          </div>{" "}
        </div>{" "}
      </DialogContent>{" "}
    </Dialog>
  );
}
// ── Email templates ─────────────────────────────────────────────────────────
function EmailTemplatesPanel({ templates }: { templates: EmailTemplate[] }) {
  const [editing, setEditing] = useState<EmailTemplate | null>(null);
  const [creating, setCreating] = useState(false);
  return (
    <DataPanel>
      {" "}
      <DataPanelHeader className="flex flex-row items-center justify-between gap-3">
        {" "}
        <DataPanelTitle
          eyebrow="Reusable"
          title="Email templates"
          description="Plain-text candidate emails with token substitution and org defaults."
          hint="Saved candidate emails (invite, reminder, advance, reject). Tokens like {{jobTitle}} are filled in automatically when sent. Mark one per purpose as the default."
        />{" "}
        <Button className="gap-2" onClick={() => setCreating(true)}>
          {" "}
          <Plus className="h-4 w-4" /> New email
        </Button>{" "}
      </DataPanelHeader>{" "}
      <div className="border-t border-border px-6 py-4">
        {" "}
        <p className="text-sm leading-6 text-muted-foreground">
          {" "}
          Available tokens:{" "}
          {EMAIL_TEMPLATE_TOKENS.map((token) => (
            <code
              key={token}
              className="mx-1 rounded-md border border-border bg-muted px-1.5 py-0.5 text-xs text-foreground"
            >
              {" "}
              {token}{" "}
            </code>
          ))}{" "}
        </p>{" "}
      </div>{" "}
      {templates.length === 0 ? (
        <EmptyState
          icon={<Mail className="h-5 w-5" />}
          title="No email templates yet"
          description="Create an invite, reminder, or status-update template so candidate communication stays consistent."
        />
      ) : (
        <ul className="divide-y divide-border border-t border-border">
          {" "}
          {templates.map((template) => (
            <li
              key={template.id}
              className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-start sm:justify-between"
            >
              {" "}
              <div className="min-w-0">
                {" "}
                <div className="flex flex-wrap items-center gap-2">
                  {" "}
                  <p className="font-medium text-foreground">
                    {template.name}
                  </p>{" "}
                  <Badge variant="secondary">
                    {" "}
                    {EMAIL_TEMPLATE_TYPE_LABELS[template.type]}{" "}
                  </Badge>{" "}
                  {template.isDefault && (
                    <Badge variant="outline">Default</Badge>
                  )}{" "}
                </div>{" "}
                <p className="mt-1 truncate text-sm text-foreground/80">
                  {" "}
                  {template.subject}{" "}
                </p>{" "}
                <p className="mt-1 line-clamp-2 text-sm leading-6 text-muted-foreground">
                  {" "}
                  {template.body}{" "}
                </p>{" "}
              </div>{" "}
              <div className="flex shrink-0 items-center gap-1.5">
                {" "}
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  aria-label={`Edit ${template.name}`}
                  onClick={() => setEditing(template)}
                >
                  {" "}
                  <Pencil className="h-4 w-4" />
                </Button>{" "}
                <DeleteButton
                  label={`Delete ${template.name}`}
                  onConfirm={() => deleteEmailTemplateAction(template.id)}
                />{" "}
              </div>{" "}
            </li>
          ))}{" "}
        </ul>
      )}{" "}
      {creating && <EmailTemplateDialog onClose={() => setCreating(false)} />}{" "}
      {editing && (
        <EmailTemplateDialog
          template={editing}
          onClose={() => setEditing(null)}
        />
      )}{" "}
    </DataPanel>
  );
}
function EmailTemplateDialog({
  template,
  onClose,
}: {
  template?: EmailTemplate;
  onClose: () => void;
}) {
  const router = useRouter();
  const isEdit = template !== undefined;
  const [type, setType] = useState<RecruiterCommunicationType>(
    template?.type ?? "INVITE",
  );
  const [name, setName] = useState(template?.name ?? "");
  const [subject, setSubject] = useState(template?.subject ?? "");
  const [body, setBody] = useState(template?.body ?? "");
  const [isDefault, setIsDefault] = useState(template?.isDefault ?? false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canSubmit =
    name.trim().length >= 2 &&
    subject.trim().length >= 2 &&
    body.trim().length >= 1 &&
    !submitting;
  const preview = useMemo(
    () =>
      body
        .replaceAll("{{jobTitle}}", "Frontend Engineer")
        .replaceAll("{{candidateEmail}}", "candidate@example.com")
        .replaceAll("{{link}}", "https://karworks.ai/interview"),
    [body],
  );
  const handleSubmit = async () => {
    if (!canSubmit) return;
    setError(null);
    setSubmitting(true);
    try {
      if (template) {
        await updateEmailTemplateAction(template.id, {
          name: name.trim(),
          subject: subject.trim(),
          body: body.trim(),
          isDefault,
        });
      } else {
        await createEmailTemplateAction({
          type,
          name: name.trim(),
          subject: subject.trim(),
          body: body.trim(),
          isDefault,
        });
      }
      router.refresh();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setSubmitting(false);
    }
  };
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      {" "}
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        {" "}
        <DialogHeader>
          {" "}
          <DialogTitle>
            {" "}
            {isEdit ? "Edit email template" : "New email template"}{" "}
          </DialogTitle>{" "}
          <DialogDescription>
            {" "}
            Plain-text candidate copy. Unknown tokens render as empty text when
            sent.{" "}
          </DialogDescription>{" "}
        </DialogHeader>{" "}
        <div className="grid gap-5 lg:grid-cols-[1fr_0.85fr]">
          {" "}
          <div className="flex flex-col gap-4">
            {" "}
            <Field label="Purpose" htmlFor="email-type">
              {" "}
              <Select
                value={type}
                onValueChange={(v) => setType(v as RecruiterCommunicationType)}
                disabled={isEdit}
              >
                {" "}
                <SelectTrigger id="email-type">
                  {" "}
                  <SelectValue />{" "}
                </SelectTrigger>{" "}
                <SelectContent>
                  {" "}
                  {EMAIL_TEMPLATE_TYPES.map((option) => (
                    <SelectItem key={option} value={option}>
                      {" "}
                      {EMAIL_TEMPLATE_TYPE_LABELS[option]}{" "}
                    </SelectItem>
                  ))}{" "}
                </SelectContent>{" "}
              </Select>{" "}
            </Field>{" "}
            <Field label="Template name" htmlFor="email-name">
              {" "}
              <Input
                id="email-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Default invite"
                maxLength={120}
              />{" "}
            </Field>{" "}
            <Field label="Subject" htmlFor="email-subject">
              {" "}
              <Input
                id="email-subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Interview invitation: {{jobTitle}}"
                maxLength={200}
              />{" "}
            </Field>{" "}
            <Field label="Body" htmlFor="email-body">
              {" "}
              <Textarea
                id="email-body"
                value={body}
                onChange={(e) => setBody(e.target.value)}
                rows={8}
                maxLength={8000}
                placeholder="Hi {{candidateEmail}},&#10;&#10;Please complete the interview for {{jobTitle}}: {{link}}"
              />{" "}
            </Field>{" "}
            <label className="flex items-start gap-3 rounded-sm border border-border bg-card px-3 py-3 text-sm text-foreground">
              {" "}
              <input
                type="checkbox"
                checked={isDefault}
                onChange={(e) => setIsDefault(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-border"
              />{" "}
              <span>
                {" "}
                <span className="block font-medium">
                  {" "}
                  Make this the default for{" "}
                  {EMAIL_TEMPLATE_TYPE_LABELS[type].toLowerCase()} emails{" "}
                </span>{" "}
                <span className="mt-1 block text-muted-foreground">
                  {" "}
                  Only one default template can exist for each purpose.{" "}
                </span>{" "}
              </span>{" "}
            </label>{" "}
            {error && (
              <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
            )}{" "}
            <div className="flex justify-end gap-2">
              {" "}
              <Button variant="outline" onClick={onClose} disabled={submitting}>
                {" "}
                Cancel
              </Button>{" "}
              <Button
                className="gap-2"
                onClick={handleSubmit}
                disabled={!canSubmit}
              >
                {" "}
                {submitting && (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )}{" "}
                {isEdit ? "Save changes" : "Create email"}
              </Button>{" "}
            </div>{" "}
          </div>{" "}
          <aside className="rounded-sm border border-border bg-muted/30 p-4">
            {" "}
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              {" "}
              Preview{" "}
            </p>{" "}
            <p className="mt-3 text-sm font-medium text-foreground">
              {" "}
              {subject
                .replaceAll("{{jobTitle}}", "Frontend Engineer")
                .replaceAll("{{candidateEmail}}", "candidate@example.com")
                .replaceAll("{{link}}", "https://karworks.ai/interview") ||
                "Subject preview"}{" "}
            </p>{" "}
            <div className="mt-4 whitespace-pre-wrap rounded-sm border border-border bg-background p-3 text-sm leading-6 text-muted-foreground">
              {" "}
              {preview || "Body preview"}{" "}
            </div>{" "}
            <div className="mt-4 flex flex-wrap gap-1.5">
              {" "}
              {EMAIL_TEMPLATE_TOKENS.map((token) => (
                <Badge key={token} variant="outline">
                  {" "}
                  {token}{" "}
                </Badge>
              ))}{" "}
            </div>{" "}
          </aside>{" "}
        </div>{" "}
      </DialogContent>{" "}
    </Dialog>
  );
}
// ── Question bank ────────────────────────────────────────────────────────────
function QuestionBankPanel({ questions }: { questions: QuestionBankItem[] }) {
  const [editing, setEditing] = useState<QuestionBankItem | null>(null);
  const [creating, setCreating] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<InterviewCategory | "">(
    "",
  );
  const [search, setSearch] = useState("");
  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return questions.filter((q) => {
      if (categoryFilter && q.category !== categoryFilter) return false;
      if (needle && !q.prompt.toLowerCase().includes(needle)) return false;
      return true;
    });
  }, [questions, categoryFilter, search]);
  return (
    <DataPanel>
      {" "}
      <DataPanelHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {" "}
        <DataPanelTitle
          eyebrow="Reusable"
          title="Question bank"
          description="A library of prompts interviewers can pull into stages."
          hint="A reusable library of interview prompts, tagged by stage and seniority. Interviewers pull from it so they never start a stage from a blank page. Reviewer notes stay internal."
        />{" "}
        <Button className="gap-2" onClick={() => setCreating(true)}>
          {" "}
          <Plus className="h-4 w-4" /> New question
        </Button>{" "}
      </DataPanelHeader>{" "}
      <div className="flex flex-col gap-3 border-t border-border px-6 py-4 sm:flex-row sm:items-center">
        {" "}
        <div className="relative flex-1">
          {" "}
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />{" "}
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search prompts…"
            className="pl-9"
            aria-label="Search questions"
          />{" "}
        </div>{" "}
        <Select
          value={categoryFilter || "all"}
          onValueChange={(v) =>
            setCategoryFilter(v === "all" ? "" : (v as InterviewCategory))
          }
        >
          {" "}
          <SelectTrigger className="sm:w-48" aria-label="Filter by stage">
            {" "}
            <SelectValue />{" "}
          </SelectTrigger>{" "}
          <SelectContent>
            {" "}
            <SelectItem value="all">All stages</SelectItem>{" "}
            {QUESTION_CATEGORIES.map((cat) => (
              <SelectItem key={cat} value={cat}>
                {" "}
                {INTERVIEW_CATEGORY_LABELS[cat]}{" "}
              </SelectItem>
            ))}{" "}
          </SelectContent>{" "}
        </Select>{" "}
      </div>{" "}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<MessageSquareText className="h-5 w-5" />}
          title={questions.length === 0 ? "No questions yet" : "No matches"}
          description={
            questions.length === 0
              ? "Add reusable prompts so interviewers don't start from a blank page."
              : "Try a different search or stage filter."
          }
        />
      ) : (
        <ul className="divide-y divide-border border-t border-border">
          {" "}
          {filtered.map((q) => (
            <li
              key={q.id}
              className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-start sm:justify-between"
            >
              {" "}
              <div className="min-w-0">
                {" "}
                <p className="text-sm font-medium text-foreground">
                  {" "}
                  {q.prompt}{" "}
                </p>{" "}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {" "}
                  <Badge variant="secondary">
                    {" "}
                    {INTERVIEW_CATEGORY_LABELS[q.category]}{" "}
                  </Badge>{" "}
                  {q.difficulty && (
                    <Badge variant="outline">
                      {" "}
                      {INTERVIEW_DIFFICULTY_LABELS[q.difficulty]}{" "}
                    </Badge>
                  )}{" "}
                  {q.tags.map((tag) => (
                    <Badge key={tag} variant="ghost">
                      {" "}
                      {tag}{" "}
                    </Badge>
                  ))}{" "}
                </div>{" "}
              </div>{" "}
              <div className="flex shrink-0 items-center gap-1.5">
                {" "}
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  aria-label="Edit question"
                  onClick={() => setEditing(q)}
                >
                  {" "}
                  <Pencil className="h-4 w-4" />
                </Button>{" "}
                <DeleteButton
                  label="Delete question"
                  onConfirm={() => deleteQuestionBankItemAction(q.id)}
                />{" "}
              </div>{" "}
            </li>
          ))}{" "}
        </ul>
      )}{" "}
      {creating && <QuestionDialog onClose={() => setCreating(false)} />}{" "}
      {editing && (
        <QuestionDialog item={editing} onClose={() => setEditing(null)} />
      )}{" "}
    </DataPanel>
  );
}
function QuestionDialog({
  item,
  onClose,
}: {
  item?: QuestionBankItem;
  onClose: () => void;
}) {
  const router = useRouter();
  const isEdit = item !== undefined;
  const [prompt, setPrompt] = useState(item?.prompt ?? "");
  const [category, setCategory] = useState<InterviewCategory>(
    item?.category ?? "TECHNICAL",
  );
  const [difficulty, setDifficulty] = useState<InterviewDifficulty | "">(
    item?.difficulty ?? "",
  );
  const [tagsInput, setTagsInput] = useState((item?.tags ?? []).join(", "));
  const [notes, setNotes] = useState(item?.notes ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canSubmit = prompt.trim().length >= 4 && !submitting;
  const parsedTags = useMemo(
    () =>
      Array.from(
        new Set(
          tagsInput
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean),
        ),
      ).slice(0, 20),
    [tagsInput],
  );
  const handleSubmit = async () => {
    if (!canSubmit) return;
    setError(null);
    setSubmitting(true);
    try {
      if (isEdit) {
        await updateQuestionBankItemAction(item.id, {
          prompt: prompt.trim(),
          category,
          difficulty: difficulty || null,
          tags: parsedTags,
          notes: notes.trim() || null,
        });
      } else {
        await createQuestionBankItemAction({
          prompt: prompt.trim(),
          category,
          ...(difficulty ? { difficulty } : {}),
          tags: parsedTags,
          ...(notes.trim() ? { notes: notes.trim() } : {}),
        });
      }
      router.refresh();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setSubmitting(false);
    }
  };
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      {" "}
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        {" "}
        <DialogHeader>
          {" "}
          <DialogTitle>
            {isEdit ? "Edit question" : "New question"}
          </DialogTitle>{" "}
          <DialogDescription>
            {" "}
            Reusable interview prompt. Notes stay internal — never shown to
            candidates.{" "}
          </DialogDescription>{" "}
        </DialogHeader>{" "}
        <div className="flex flex-col gap-4">
          {" "}
          <Field label="Prompt" htmlFor="q-prompt">
            {" "}
            <Textarea
              id="q-prompt"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={3}
              maxLength={2000}
              placeholder="Walk me through how you would design a rate limiter."
            />{" "}
          </Field>{" "}
          <Field label="Stage" htmlFor="q-category">
            {" "}
            <Select
              value={category}
              onValueChange={(v) => setCategory(v as InterviewCategory)}
            >
              {" "}
              <SelectTrigger id="q-category">
                {" "}
                <SelectValue />{" "}
              </SelectTrigger>{" "}
              <SelectContent>
                {" "}
                {QUESTION_CATEGORIES.map((cat) => (
                  <SelectItem key={cat} value={cat}>
                    {" "}
                    {INTERVIEW_CATEGORY_LABELS[cat]}{" "}
                  </SelectItem>
                ))}{" "}
              </SelectContent>{" "}
            </Select>{" "}
          </Field>{" "}
          <Field label="Target seniority">
            {" "}
            <div className="flex flex-wrap gap-2">
              {" "}
              {DIFFICULTY_OPTIONS.map((level) => (
                <Chip
                  key={level}
                  active={difficulty === level}
                  onClick={() =>
                    setDifficulty((prev) => (prev === level ? "" : level))
                  }
                >
                  {" "}
                  {INTERVIEW_DIFFICULTY_LABELS[level]}{" "}
                </Chip>
              ))}{" "}
            </div>{" "}
          </Field>{" "}
          <Field label="Tags (comma-separated)" htmlFor="q-tags">
            {" "}
            <Input
              id="q-tags"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="system-design, backend"
            />{" "}
            {parsedTags.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {" "}
                {parsedTags.map((tag) => (
                  <Badge key={tag} variant="ghost">
                    {" "}
                    {tag}{" "}
                  </Badge>
                ))}{" "}
              </div>
            )}{" "}
          </Field>{" "}
          <Field label="Reviewer notes" htmlFor="q-notes">
            {" "}
            <Textarea
              id="q-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              maxLength={4000}
              placeholder="Ideal-answer guidance for the interviewer."
            />{" "}
          </Field>{" "}
          {error && (
            <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
          )}{" "}
          <div className="flex justify-end gap-2">
            {" "}
            <Button variant="outline" onClick={onClose} disabled={submitting}>
              {" "}
              Cancel
            </Button>{" "}
            <Button
              className="gap-2"
              onClick={handleSubmit}
              disabled={!canSubmit}
            >
              {" "}
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}{" "}
              {isEdit ? "Save changes" : "Create question"}
            </Button>{" "}
          </div>{" "}
        </div>{" "}
      </DialogContent>{" "}
    </Dialog>
  );
}
// ── Assessment content ──────────────────────────────────────────────────────
function AssessmentContentPanel({
  aiUsageScenarios,
  englishQuestions,
}: {
  aiUsageScenarios: AuthoredAiUsageScenario[];
  englishQuestions: AuthoredEnglishMcqQuestion[];
}) {
  const [editingAi, setEditingAi] = useState<AuthoredAiUsageScenario | null>(
    null,
  );
  const [creatingAi, setCreatingAi] = useState(false);
  const [editingEnglish, setEditingEnglish] =
    useState<AuthoredEnglishMcqQuestion | null>(null);
  const [creatingEnglish, setCreatingEnglish] = useState(false);

  return (
    <DataPanel>
      <DataPanelHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <DataPanelTitle
          eyebrow="Authored"
          title="Typed assessment content"
          description="Org-owned AI Usage scenarios and English MCQ questions."
          hint="Curated platform content remains available automatically. Authored rows are added to the same selection pool for your organization's candidate pipelines."
        />
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            className="gap-2"
            onClick={() => setCreatingAi(true)}
          >
            <Plus className="h-4 w-4" /> AI scenario
          </Button>
          <Button className="gap-2" onClick={() => setCreatingEnglish(true)}>
            <Plus className="h-4 w-4" /> English MCQ
          </Button>
        </div>
      </DataPanelHeader>

      <div className="grid border-t border-border lg:grid-cols-2">
        <section className="border-b border-border lg:border-b-0 lg:border-r">
          <div className="border-b border-border px-6 py-4">
            <h3 className="text-sm font-semibold text-foreground">
              AI Usage scenarios
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Typed tasks that measure prompt framing, iteration, and
              validation.
            </p>
          </div>
          {aiUsageScenarios.length === 0 ? (
            <EmptyState
              icon={<ClipboardCheck className="h-5 w-5" />}
              title="No AI scenarios yet"
              description="Create a scenario to extend the AI Usage assessment beyond the curated set."
            />
          ) : (
            <ul className="divide-y divide-border">
              {aiUsageScenarios.map((scenario) => (
                <li
                  key={scenario.id}
                  className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground">
                      {scenario.title}
                    </p>
                    <p className="mt-1 line-clamp-2 text-sm leading-6 text-muted-foreground">
                      {scenario.brief}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <Badge variant="secondary">
                        {AI_USAGE_KIND_LABELS[scenario.kind]}
                      </Badge>
                      <Badge variant="outline">
                        {INTERVIEW_DIFFICULTY_LABELS[scenario.difficulty]}
                      </Badge>
                      <Badge variant="ghost">
                        {scenario.tasks.length} task
                        {scenario.tasks.length === 1 ? "" : "s"}
                      </Badge>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      aria-label={`Edit ${scenario.title}`}
                      onClick={() => setEditingAi(scenario)}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <DeleteButton
                      label={`Delete ${scenario.title}`}
                      onConfirm={() => deleteAiUsageScenarioAction(scenario.id)}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <div className="border-b border-border px-6 py-4">
            <h3 className="text-sm font-semibold text-foreground">
              English MCQ questions
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Written English checks paired with the required spoken assessment.
            </p>
          </div>
          {englishQuestions.length === 0 ? (
            <EmptyState
              icon={<MessageSquareText className="h-5 w-5" />}
              title="No English MCQs yet"
              description="Add organization-specific technical-English questions for the MCQ step."
            />
          ) : (
            <ul className="divide-y divide-border">
              {englishQuestions.map((question) => (
                <li
                  key={question.id}
                  className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground">
                      {question.prompt}
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Correct: {question.options[question.correctIndex] ?? "—"}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {question.skill && (
                        <Badge variant="secondary">{question.skill}</Badge>
                      )}
                      {question.difficulty && (
                        <Badge variant="outline">
                          {INTERVIEW_DIFFICULTY_LABELS[question.difficulty]}
                        </Badge>
                      )}
                      <Badge variant="ghost">
                        {question.options.length} options
                      </Badge>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      aria-label="Edit English question"
                      onClick={() => setEditingEnglish(question)}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <DeleteButton
                      label="Delete English question"
                      onConfirm={() =>
                        deleteEnglishMcqQuestionAction(question.id)
                      }
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {creatingAi && (
        <AiUsageScenarioDialog onClose={() => setCreatingAi(false)} />
      )}
      {editingAi && (
        <AiUsageScenarioDialog
          scenario={editingAi}
          onClose={() => setEditingAi(null)}
        />
      )}
      {creatingEnglish && (
        <EnglishQuestionDialog onClose={() => setCreatingEnglish(false)} />
      )}
      {editingEnglish && (
        <EnglishQuestionDialog
          question={editingEnglish}
          onClose={() => setEditingEnglish(null)}
        />
      )}
    </DataPanel>
  );
}

function tasksToText(tasks: AuthoredAiUsageScenario["tasks"]): string {
  return tasks.map((task) => `${task.id} | ${task.prompt}`).join("\n");
}

function parseTasks(text: string): AuthoredAiUsageScenario["tasks"] {
  return text
    .split("\n")
    .map((line, index) => {
      const trimmed = line.trim();
      if (!trimmed) return null;
      const separatorIndex = trimmed.indexOf("|");
      if (separatorIndex === -1) {
        return {
          id: `task-${index + 1}`,
          prompt: trimmed,
        };
      }
      const id = trimmed.slice(0, separatorIndex).trim() || `task-${index + 1}`;
      const prompt = trimmed.slice(separatorIndex + 1).trim();
      if (!prompt) return null;
      return { id, prompt };
    })
    .filter(
      (task): task is AuthoredAiUsageScenario["tasks"][number] => task !== null,
    );
}

function AiUsageScenarioDialog({
  scenario,
  onClose,
}: {
  scenario?: AuthoredAiUsageScenario;
  onClose: () => void;
}) {
  const router = useRouter();
  const isEdit = scenario !== undefined;
  const [title, setTitle] = useState(scenario?.title ?? "");
  const [brief, setBrief] = useState(scenario?.brief ?? "");
  const [kind, setKind] = useState<AiUsageScenarioKind>(
    scenario?.kind ?? "PROMPT_AUTHORING",
  );
  const [difficulty, setDifficulty] = useState<InterviewDifficulty>(
    scenario?.difficulty ?? "MID",
  );
  const [tasksText, setTasksText] = useState(
    scenario
      ? tasksToText(scenario.tasks)
      : "context | Write the initial prompt.",
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const tasks = useMemo(() => parseTasks(tasksText), [tasksText]);
  const canSubmit =
    title.trim().length >= 4 &&
    brief.trim().length >= 20 &&
    tasks.length > 0 &&
    !submitting;

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setError(null);
    setSubmitting(true);
    try {
      const payload = {
        title: title.trim(),
        brief: brief.trim(),
        kind,
        difficulty,
        tasks,
      };
      if (scenario) {
        await updateAiUsageScenarioAction(scenario.id, payload);
      } else {
        await createAiUsageScenarioAction(payload);
      }
      router.refresh();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setSubmitting(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {isEdit ? "Edit AI Usage scenario" : "New AI Usage scenario"}
          </DialogTitle>
          <DialogDescription>
            Candidate-facing typed tasks. Use one task per line: id | prompt.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <Field label="Title" htmlFor="ai-title">
            <Input
              id="ai-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={160}
              placeholder="Refactor a brittle interview room"
            />
          </Field>
          <Field label="Brief" htmlFor="ai-brief">
            <Textarea
              id="ai-brief"
              value={brief}
              onChange={(e) => setBrief(e.target.value)}
              rows={4}
              maxLength={4000}
              placeholder="Give the candidate a realistic AI-assistant workflow to navigate."
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Scenario kind" htmlFor="ai-kind">
              <Select
                value={kind}
                onValueChange={(v) => setKind(v as AiUsageScenarioKind)}
              >
                <SelectTrigger id="ai-kind">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {AI_USAGE_KIND_OPTIONS.map((option) => (
                    <SelectItem key={option} value={option}>
                      {AI_USAGE_KIND_LABELS[option]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Target seniority" htmlFor="ai-difficulty">
              <Select
                value={difficulty}
                onValueChange={(v) => setDifficulty(v as InterviewDifficulty)}
              >
                <SelectTrigger id="ai-difficulty">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DIFFICULTY_OPTIONS.map((option) => (
                    <SelectItem key={option} value={option}>
                      {INTERVIEW_DIFFICULTY_LABELS[option]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>
          <Field label="Tasks" htmlFor="ai-tasks">
            <Textarea
              id="ai-tasks"
              value={tasksText}
              onChange={(e) => setTasksText(e.target.value)}
              rows={6}
              placeholder="context | Write the initial prompt.&#10;validation | Explain how you would verify the AI output."
            />
            <p className="text-xs text-muted-foreground">
              Parsed tasks: {tasks.length}. Each line may be either "id |
              prompt" or just a prompt.
            </p>
          </Field>
          {error && (
            <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose} disabled={submitting}>
              Cancel
            </Button>
            <Button
              className="gap-2"
              onClick={handleSubmit}
              disabled={!canSubmit}
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {isEdit ? "Save changes" : "Create scenario"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function EnglishQuestionDialog({
  question,
  onClose,
}: {
  question?: AuthoredEnglishMcqQuestion;
  onClose: () => void;
}) {
  const router = useRouter();
  const isEdit = question !== undefined;
  const [prompt, setPrompt] = useState(question?.prompt ?? "");
  const [optionsText, setOptionsText] = useState(
    question?.options.join("\n") ?? "Option A\nOption B",
  );
  const [correctIndex, setCorrectIndex] = useState(
    String(question?.correctIndex ?? 0),
  );
  const [skill, setSkill] = useState(question?.skill ?? "");
  const [difficulty, setDifficulty] = useState<InterviewDifficulty | "">(
    question?.difficulty ?? "",
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const options = useMemo(
    () =>
      optionsText
        .split("\n")
        .map((option) => option.trim())
        .filter(Boolean)
        .slice(0, 6),
    [optionsText],
  );
  const parsedCorrectIndex = Number.parseInt(correctIndex, 10);
  const canSubmit =
    prompt.trim().length >= 8 &&
    options.length >= 2 &&
    Number.isInteger(parsedCorrectIndex) &&
    parsedCorrectIndex >= 0 &&
    parsedCorrectIndex < options.length &&
    !submitting;

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setError(null);
    setSubmitting(true);
    try {
      const payload = {
        prompt: prompt.trim(),
        options,
        correctIndex: parsedCorrectIndex,
        skill: skill.trim() || undefined,
        difficulty: difficulty || null,
      };
      if (question) {
        await updateEnglishMcqQuestionAction(question.id, payload);
      } else {
        await createEnglishMcqQuestionAction(payload);
      }
      router.refresh();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setSubmitting(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {isEdit ? "Edit English MCQ" : "New English MCQ"}
          </DialogTitle>
          <DialogDescription>
            Written English questions are used after the required spoken step.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <Field label="Prompt" htmlFor="english-prompt">
            <Textarea
              id="english-prompt"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={3}
              maxLength={2000}
              placeholder="Choose the clearest way to explain a technical trade-off."
            />
          </Field>
          <Field label="Options" htmlFor="english-options">
            <Textarea
              id="english-options"
              value={optionsText}
              onChange={(e) => setOptionsText(e.target.value)}
              rows={6}
              placeholder="One answer option per line."
            />
            <p className="text-xs text-muted-foreground">
              Parsed options: {options.length}. The correct index is zero-based.
            </p>
          </Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Correct index" htmlFor="english-correct-index">
              <Input
                id="english-correct-index"
                inputMode="numeric"
                value={correctIndex}
                onChange={(e) => setCorrectIndex(e.target.value)}
              />
            </Field>
            <Field label="Skill" htmlFor="english-skill">
              <Input
                id="english-skill"
                value={skill}
                onChange={(e) => setSkill(e.target.value)}
                placeholder="Technical vocabulary"
              />
            </Field>
            <Field label="Seniority" htmlFor="english-difficulty">
              <Select
                value={difficulty || "none"}
                onValueChange={(v) =>
                  setDifficulty(v === "none" ? "" : (v as InterviewDifficulty))
                }
              >
                <SelectTrigger id="english-difficulty">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Any</SelectItem>
                  {DIFFICULTY_OPTIONS.map((option) => (
                    <SelectItem key={option} value={option}>
                      {INTERVIEW_DIFFICULTY_LABELS[option]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>
          {error && (
            <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose} disabled={submitting}>
              Cancel
            </Button>
            <Button
              className="gap-2"
              onClick={handleSubmit}
              disabled={!canSubmit}
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {isEdit ? "Save changes" : "Create question"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
// ── Shared primitives ────────────────────────────────────────────────────────
function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      {" "}
      <Label htmlFor={htmlFor}>{label}</Label> {children}{" "}
    </div>
  );
}
function Chip({
  active,
  onClick,
  tone = "primary",
  children,
}: {
  active: boolean;
  onClick: () => void;
  tone?: "primary" | "emerald";
  children: React.ReactNode;
}) {
  const activeCls =
    tone === "emerald"
      ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-700 dark:text-emerald-300"
      : "border-primary/60 bg-primary/10 text-primary";
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-sm border px-3 py-1.5 text-xs font-medium transition",
        active
          ? activeCls
          : "border-border bg-card text-muted-foreground hover:border-primary/40",
      )}
    >
      {" "}
      {children}{" "}
    </button>
  );
}
function EmptyState({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="grid min-h-[220px] place-items-center border-t border-border px-6 py-12 text-center">
      {" "}
      <div className="max-w-md">
        {" "}
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-sm border border-primary/25 bg-primary/10 text-primary">
          {" "}
          {icon}{" "}
        </div>{" "}
        <h2 className="mt-4 text-lg font-semibold text-foreground">{title}</h2>{" "}
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          {" "}
          {description}{" "}
        </p>{" "}
      </div>{" "}
    </div>
  );
}
function DeleteButton({
  label,
  onConfirm,
}: {
  label: string;
  onConfirm: () => Promise<void>;
}) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const handleDelete = async () => {
    setBusy(true);
    try {
      await onConfirm();
      router.refresh();
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  };
  if (confirming) {
    return (
      <div className="flex items-center gap-1">
        {" "}
        <Button
          variant="destructive"
          size="sm"
          onClick={handleDelete}
          disabled={busy}
        >
          {" "}
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Delete"}
        </Button>{" "}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setConfirming(false)}
          disabled={busy}
        >
          {" "}
          Cancel
        </Button>{" "}
      </div>
    );
  }
  return (
    <Button
      variant="ghost"
      size="icon"
      className="h-8 w-8 text-muted-foreground hover:text-red-600 dark:hover:text-red-400"
      aria-label={label}
      onClick={() => setConfirming(true)}
    >
      {" "}
      <Trash2 className="h-4 w-4" />
    </Button>
  );
}
