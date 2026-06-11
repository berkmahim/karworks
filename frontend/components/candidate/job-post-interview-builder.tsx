"use client";
import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import {
  ArrowRight,
  BriefcaseBusiness,
  CheckCircle2,
  ClipboardList,
  Loader2,
  Pencil,
  Radar,
  Route,
  ListChecks,
  Target,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { InfoHint } from "@/components/ui/info-hint";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  createCandidateJobPost,
  renameCandidateJobPost,
  startCandidateJobPostInterview,
  type CandidateJobPost,
} from "@/lib/api";
interface JobPostInterviewBuilderProps {
  initialPosts: CandidateJobPost[];
}
export function JobPostInterviewBuilder({
  initialPosts,
}: JobPostInterviewBuilderProps) {
  const router = useRouter();
  const { getToken } = useAuth();
  const [posts, setPosts] = useState(initialPosts);
  const [selectedId, setSelectedId] = useState(initialPosts[0]?.id ?? null);
  const [name, setName] = useState("");
  const [sourceText, setSourceText] = useState("");
  const [busy, setBusy] = useState<"analyze" | "start" | "rename" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const selected = useMemo(
    () => posts.find((post) => post.id === selectedId) ?? posts[0] ?? null,
    [posts, selectedId],
  );
  async function requireToken() {
    const token = await getToken();
    if (!token) throw new Error("You need to sign in again.");
    return token;
  }
  async function handleAnalyze(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBusy("analyze");
    try {
      const token = await requireToken();
      const created = await createCandidateJobPost(token, {
        name: name.trim() || undefined,
        sourceText,
      });
      setPosts((current) => [created, ...current]);
      setSelectedId(created.id);
      setName("");
      setSourceText("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not analyze post.");
    } finally {
      setBusy(null);
    }
  }
  async function handleRename(post: CandidateJobPost, nextName: string) {
    const trimmed = nextName.trim();
    if (!trimmed || trimmed === post.name) return;
    setError(null);
    setBusy("rename");
    try {
      const token = await requireToken();
      const updated = await renameCandidateJobPost(token, post.id, trimmed);
      setPosts((current) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not rename post.");
    } finally {
      setBusy(null);
    }
  }
  async function handleStart(post: CandidateJobPost) {
    setError(null);
    setBusy("start");
    try {
      const token = await requireToken();
      const result = await startCandidateJobPostInterview(token, post.id);
      setPosts((current) =>
        current.map((item) =>
          item.id === result.jobPost.id ? result.jobPost : item,
        ),
      );
      router.push(`/interview/sequential/${result.interview.id}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not start interview.",
      );
      setBusy(null);
    }
  }
  return (
    <div className="flex flex-col gap-6">
      {" "}
      <section className="relative overflow-hidden rounded-sm border border-border bg-card/80 p-6 sm:p-8">
        {" "}
        <div className="relative grid gap-8 xl:grid-cols-[1.05fr_0.95fr] xl:items-end">
          {" "}
          <div>
            {" "}
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-border bg-muted/40 px-3 py-1 text-xs font-medium text-muted-foreground">
              {" "}
              <BriefcaseBusiness className="h-3.5 w-3.5 text-primary" /> Job
              Post Interview Builder{" "}
            </div>{" "}
            <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
              {" "}
              Turn any job post into a role-specific interview plan.{" "}
            </h1>{" "}
            <p className="mt-4 max-w-2xl text-sm leading-6 text-muted-foreground">
              {" "}
              Paste a LinkedIn, Indeed, or company careers posting. Karworks
              extracts the requirements, maps your fit, builds a preparation
              roadmap, and starts an AI interview grounded in that exact
              role.{" "}
            </p>{" "}
          </div>{" "}
          <div className="grid gap-3 rounded-sm border border-border bg-background/60 p-4">
            {" "}
            <SignalRow
              icon={<Target className="h-4 w-4" />}
              label="JD-specific questions"
              text="The pasted post is passed into the interview and scoring pipeline."
            />{" "}
            <SignalRow
              icon={<Radar className="h-4 w-4" />}
              label="Fit and gap analysis"
              text="Saved posts keep match score, missing skills, and prep tasks."
            />{" "}
            <SignalRow
              icon={<Route className="h-4 w-4" />}
              label="Reusable history"
              text="Rename, revisit, and restart tailored interviews any time."
            />{" "}
          </div>{" "}
        </div>{" "}
      </section>{" "}
      {error ? (
        <div className="rounded-sm border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {" "}
          {error}{" "}
        </div>
      ) : null}{" "}
      <section className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
        {" "}
        <Card className="self-start">
          {" "}
          <CardHeader>
            {" "}
            <CardTitle className="flex items-center gap-2">
              {" "}
              <ClipboardList className="h-4 w-4 text-primary" /> Paste a job
              post{" "}
            </CardTitle>{" "}
          </CardHeader>{" "}
          <CardContent>
            {" "}
            <form className="grid gap-4" onSubmit={handleAnalyze}>
              {" "}
              <div className="grid gap-2">
                {" "}
                <Label
                  htmlFor="custom-job-name"
                  className="flex items-center gap-1"
                >
                  {" "}
                  Saved name{" "}
                  <InfoHint content="An optional label so you can find this analysis later. If you leave it blank, we'll generate one from the job title." />{" "}
                </Label>{" "}
                <Input
                  id="custom-job-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Frontend Engineer at Acme"
                  maxLength={120}
                />{" "}
              </div>{" "}
              <div className="grid gap-2">
                {" "}
                <Label
                  htmlFor="custom-job-text"
                  className="flex items-center gap-1"
                >
                  {" "}
                  Full job description{" "}
                  <InfoHint content="Paste the entire posting — responsibilities, requirements, and tech stack. The more complete it is, the more accurate the extracted skills, fit score, and interview questions." />{" "}
                </Label>{" "}
                <Textarea
                  id="custom-job-text"
                  value={sourceText}
                  onChange={(event) => setSourceText(event.target.value)}
                  placeholder="Paste the full job post here..."
                  className="min-h-[360px] resize-y leading-6"
                  maxLength={20000}
                />{" "}
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  {" "}
                  <span>Minimum 80 characters for analysis.</span>{" "}
                  <span>
                    {sourceText.length.toLocaleString()} / 20,000
                  </span>{" "}
                </div>{" "}
              </div>{" "}
              <Button
                type="submit"
                size="lg"
                disabled={busy === "analyze" || sourceText.trim().length < 80}
              >
                {" "}
                {busy === "analyze" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ListChecks className="h-4 w-4" />
                )}{" "}
                Analyze and save
              </Button>{" "}
            </form>{" "}
          </CardContent>{" "}
        </Card>{" "}
        <div className="grid gap-4">
          {" "}
          <div>
            {" "}
            <h2 className="flex items-center gap-1 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              {" "}
              Saved job-post interviews{" "}
              <InfoHint content="Every posting you've analyzed is saved here with its fit score. Click one to review the breakdown and start (or restart) a tailored interview." />{" "}
            </h2>{" "}
            <p className="mt-1 text-xs text-muted-foreground">
              {" "}
              Select a saved post to review extracted requirements, prep gaps,
              and start a tailored pipeline.{" "}
            </p>{" "}
          </div>{" "}
          <div className="grid gap-3">
            {" "}
            {posts.length === 0 ? (
              <EmptyHistory />
            ) : (
              posts.map((post) => (
                <button
                  key={post.id}
                  type="button"
                  onClick={() => setSelectedId(post.id)}
                  className={
                    selected?.id === post.id
                      ? "rounded-sm border border-primary/40 bg-primary/5 p-4 text-left transition"
                      : "rounded-sm border border-border bg-card/70 p-4 text-left transition hover:bg-muted/40"
                  }
                >
                  {" "}
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    {" "}
                    <div className="min-w-0">
                      {" "}
                      <p className="truncate text-sm font-medium text-foreground">
                        {" "}
                        {post.name}{" "}
                      </p>{" "}
                      <p className="mt-1 text-xs text-muted-foreground">
                        {" "}
                        {post.companyName ?? "Company not detected"} ·{" "}
                        {post.seniority.toLowerCase()} · updated{" "}
                        {new Date(post.updatedAt).toLocaleDateString()}{" "}
                      </p>{" "}
                    </div>{" "}
                    <Badge
                      variant={post.matchScore >= 70 ? "default" : "outline"}
                    >
                      {" "}
                      {post.matchScore}% fit{" "}
                    </Badge>{" "}
                  </div>{" "}
                </button>
              ))
            )}{" "}
          </div>{" "}
        </div>{" "}
      </section>{" "}
      {selected ? (
        <section className="grid gap-6 xl:grid-cols-[0.85fr_1.15fr]">
          {" "}
          <Card>
            {" "}
            <CardHeader>
              {" "}
              <CardTitle>Interview brief</CardTitle>{" "}
            </CardHeader>{" "}
            <CardContent className="grid gap-4">
              {" "}
              <RenameField
                key={selected.id}
                post={selected}
                busy={busy === "rename"}
                onRename={handleRename}
              />{" "}
              <div className="grid gap-3 text-sm">
                {" "}
                <InfoRow
                  label="Job title"
                  value={selected.jobTitle ?? "Not detected"}
                />{" "}
                <InfoRow
                  label="Company"
                  value={selected.companyName ?? "Not detected"}
                />{" "}
                <InfoRow label="Seniority" value={selected.seniority} />{" "}
                <InfoRow
                  label="Languages"
                  value={
                    selected.languageRequirements.length > 0
                      ? selected.languageRequirements.join(", ")
                      : "Not specified"
                  }
                />{" "}
              </div>{" "}
              <div className="rounded-sm border border-border bg-muted/30 p-4">
                {" "}
                <div className="flex items-center justify-between gap-3">
                  {" "}
                  <div>
                    {" "}
                    <p className="flex items-center gap-1 text-xs uppercase tracking-[0.18em] text-muted-foreground">
                      {" "}
                      Match score{" "}
                      <InfoHint content="How well your saved profile (tech stack and target role) lines up with this posting's requirements, from 0–100%. Higher means fewer skill gaps to close." />{" "}
                    </p>{" "}
                    <p className="mt-1 text-3xl font-semibold text-foreground">
                      {" "}
                      {selected.matchScore}%{" "}
                    </p>{" "}
                  </div>{" "}
                  <div className="h-16 w-16 rounded-full border-4 border-primary/30 bg-primary/10" />{" "}
                </div>{" "}
                <div className="mt-4 h-2 overflow-hidden rounded-full bg-muted">
                  {" "}
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${selected.matchScore}%` }}
                  />{" "}
                </div>{" "}
                <p className="mt-3 text-sm leading-6 text-muted-foreground">
                  {" "}
                  {selected.fitSummary}{" "}
                </p>{" "}
              </div>{" "}
              <Button
                size="lg"
                onClick={() => handleStart(selected)}
                disabled={busy === "start"}
              >
                {" "}
                {busy === "start" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ArrowRight className="h-4 w-4" />
                )}{" "}
                Start tailored interview
              </Button>{" "}
              {selected.lastSequentialInterviewId ? (
                <Button variant="outline" asChild>
                  <a
                    href={`/interview/sequential/${selected.lastSequentialInterviewId}`}
                  >
                    {" "}
                    Open latest interview{" "}
                  </a>
                </Button>
              ) : null}{" "}
            </CardContent>{" "}
          </Card>{" "}
          <div className="grid gap-4">
            {" "}
            <AnalysisBlock
              title="Required skills"
              items={selected.requiredSkills}
              hint="Skills the posting lists as must-haves. These carry the most weight in your match score."
            />{" "}
            <AnalysisBlock
              title="Nice-to-have skills"
              items={selected.niceToHaveSkills}
              hint="Bonus skills the posting mentions as preferred but not required."
            />{" "}
            <AnalysisBlock
              title="Technologies/tools"
              items={selected.technologies}
              hint="Specific languages, frameworks, and tools detected in the posting."
            />{" "}
            <AnalysisBlock
              title="Interview focus areas"
              items={selected.interviewFocusAreas}
              hint="The areas the tailored interview should deliberately test, based on missing requirements, responsibilities, tools, and soft-skill signals."
            />{" "}
            <AnalysisBlock
              title="Soft-skill expectations"
              items={selected.softSkills}
              hint="Non-technical qualities the posting emphasizes, such as communication, ownership, or leadership."
            />{" "}
            <RoadmapBlock items={selected.preparationRoadmap} />{" "}
            <GapBlock items={selected.skillGaps} />{" "}
          </div>{" "}
        </section>
      ) : null}{" "}
    </div>
  );
}
function SignalRow({
  icon,
  label,
  text,
}: {
  icon: ReactNode;
  label: string;
  text: string;
}) {
  return (
    <div className="grid grid-cols-[auto_1fr] gap-3">
      {" "}
      <span className="mt-0.5 flex h-8 w-8 items-center justify-center rounded-sm border border-primary/20 bg-primary/10 text-primary">
        {" "}
        {icon}{" "}
      </span>{" "}
      <span>
        {" "}
        <span className="block text-sm font-medium text-foreground">
          {label}
        </span>{" "}
        <span className="mt-0.5 block text-xs leading-5 text-muted-foreground">
          {" "}
          {text}{" "}
        </span>{" "}
      </span>{" "}
    </div>
  );
}
function EmptyHistory() {
  return (
    <div className="rounded-sm border border-dashed border-border bg-card/60 p-8 text-center">
      {" "}
      <ListChecks className="mx-auto h-8 w-8 text-primary" />{" "}
      <p className="mt-3 text-sm font-medium text-foreground">
        {" "}
        No saved job posts yet{" "}
      </p>{" "}
      <p className="mt-1 text-xs text-muted-foreground">
        {" "}
        Paste your first posting to create a job-specific interview plan.{" "}
      </p>{" "}
    </div>
  );
}
function RenameField({
  post,
  busy,
  onRename,
}: {
  post: CandidateJobPost;
  busy: boolean;
  onRename: (post: CandidateJobPost, name: string) => Promise<void>;
}) {
  const [value, setValue] = useState(post.name);
  return (
    <form
      className="flex gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        void onRename(post, value);
      }}
    >
      {" "}
      <Input
        aria-label="Saved interview name"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        maxLength={120}
      />{" "}
      <Button
        type="submit"
        variant="outline"
        disabled={busy || value.length < 2}
      >
        {" "}
        {busy ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Pencil className="h-4 w-4" />
        )}{" "}
        Rename
      </Button>{" "}
    </form>
  );
}
function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-border pb-2 last:border-0">
      {" "}
      <span className="text-muted-foreground">{label}</span>{" "}
      <span className="text-right font-medium text-foreground">
        {value}
      </span>{" "}
    </div>
  );
}
function AnalysisBlock({
  title,
  items,
  hint,
}: {
  title: string;
  items: string[];
  hint?: ReactNode;
}) {
  return (
    <div className="rounded-sm border border-border bg-card/70 p-4">
      {" "}
      <h3 className="flex items-center gap-1.5 text-sm font-medium text-foreground">
        {" "}
        {title}{" "}
        {hint ? (
          <InfoHint content={hint} label={`About ${title}`} />
        ) : null}{" "}
      </h3>{" "}
      <div className="mt-3 flex flex-wrap gap-2">
        {" "}
        {items.length > 0 ? (
          items.map((item) => (
            <Badge key={item} variant="outline" className="capitalize">
              {" "}
              {item}{" "}
            </Badge>
          ))
        ) : (
          <p className="text-xs text-muted-foreground">
            No explicit signal found.
          </p>
        )}{" "}
      </div>{" "}
    </div>
  );
}
function RoadmapBlock({ items }: { items: string[] }) {
  return (
    <div className="rounded-sm border border-border bg-card/70 p-4">
      {" "}
      <h3 className="flex items-center gap-1.5 text-sm font-medium text-foreground">
        {" "}
        Preparation roadmap{" "}
        <InfoHint content="A suggested, ordered study plan to close the gap between your profile and this role before you interview." />{" "}
      </h3>{" "}
      <ol className="mt-3 grid gap-2">
        {" "}
        {items.map((item, index) => (
          <li key={item} className="grid grid-cols-[auto_1fr] gap-3 text-sm">
            {" "}
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
              {" "}
              {index + 1}{" "}
            </span>{" "}
            <span className="leading-6 text-muted-foreground">{item}</span>{" "}
          </li>
        ))}{" "}
      </ol>{" "}
    </div>
  );
}
function GapBlock({ items }: { items: string[] }) {
  return (
    <div className="rounded-sm border border-border bg-card/70 p-4">
      {" "}
      <h3 className="flex items-center gap-1.5 text-sm font-medium text-foreground">
        {" "}
        Skill gap analysis{" "}
        <InfoHint content="Required skills from the posting that aren't yet in your saved profile tech stack — the areas worth focusing your prep on." />{" "}
      </h3>{" "}
      <div className="mt-3 grid gap-2">
        {" "}
        {items.length > 0 ? (
          items.map((item) => (
            <div key={item} className="flex items-center gap-2 text-sm">
              {" "}
              <CheckCircle2 className="h-4 w-4 text-primary" />{" "}
              <span className="text-muted-foreground">{item}</span>{" "}
            </div>
          ))
        ) : (
          <p className="text-xs text-muted-foreground">
            {" "}
            No major gaps detected from your saved profile tech stack.{" "}
          </p>
        )}{" "}
      </div>{" "}
    </div>
  );
}
