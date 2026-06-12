"use client";
import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  BrainCircuit,
  BriefcaseBusiness,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Code2,
  FileText,
  Gauge,
  Languages,
  LineChart,
  Mic,
  Moon,
  PlayCircle,
  Radar,
  ShieldCheck,
  ListChecks,
  Sun,
  Target,
  Timer,
  Users,
  Workflow,
} from "lucide-react";
import { ThemeToggle } from "@/components/layout/theme-toggle";
type Audience =
  | "candidate"
  | "recruiter"; /** * The marketing landing UI. Client component (audience toggle state); only * rendered for signed-out visitors — app/page.tsx redirects authenticated * users to /auth/redirect before this mounts. */
export function LandingContent() {
  const [audience, setAudience] = useState<Audience>("candidate");
  return (
    <main className="min-h-screen overflow-hidden bg-background text-foreground">
      {" "}
      <div className="pointer-events-none fixed inset-0 kw-grid-bg opacity-35" />{" "}
      <div className="relative mx-auto flex min-h-screen w-full max-w-[1540px] flex-col px-4 py-6 sm:px-6 lg:px-8">
        {" "}
        <LandingHeader audience={audience} setAudience={setAudience} />{" "}
        {audience === "candidate" ? (
          <CandidateHomepage />
        ) : (
          <RecruiterHomepage />
        )}{" "}
        <LandingFooter audience={audience} setAudience={setAudience} />{" "}
      </div>{" "}
    </main>
  );
}
function LandingHeader({
  audience,
  setAudience,
}: {
  audience: Audience;
  setAudience: (audience: Audience) => void;
}) {
  return (
    <header className="sticky top-4 z-30 grid gap-3 rounded-sm border border-border bg-background/85 px-4 py-3  md:grid-cols-[1fr_auto_1fr] md:items-center">
      {" "}
      <div className="flex items-center justify-between gap-3 md:justify-start">
        {" "}
        <Link href="/" className="flex items-center gap-3">
          {" "}
          <div className="flex h-9 w-9 items-center justify-center rounded-sm border border-border bg-muted text-primary">
            {" "}
            <BrainCircuit className="h-5 w-5" />{" "}
          </div>{" "}
          <span className="text-base font-semibold tracking-tight">
            karworks
          </span>{" "}
        </Link>{" "}
        <div className="md:hidden">
          {" "}
          <ThemeToggle />{" "}
        </div>{" "}
      </div>{" "}
      <div
        className="grid rounded-sm border border-border bg-muted/50 p-1 text-sm font-semibold sm:w-fit sm:grid-cols-2 md:justify-self-center"
        aria-label="Homepage audience selector"
      >
        {" "}
        {(["candidate", "recruiter"] as const).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setAudience(item)}
            className={[
              "rounded-sm px-4 py-2 text-center capitalize transition-colors",
              audience === item
                ? "bg-background text-foreground "
                : "text-muted-foreground hover:text-foreground",
            ].join(" ")}
            aria-pressed={audience === item}
          >
            {" "}
            {item}{" "}
          </button>
        ))}{" "}
      </div>{" "}
      <div className="flex items-center justify-between gap-2 md:justify-end">
        {" "}
        <nav className="hidden items-center gap-5 text-sm text-muted-foreground lg:flex">
          {" "}
          <a
            href="#experience"
            className="transition-colors hover:text-foreground"
          >
            {" "}
            Experience{" "}
          </a>{" "}
          <a
            href="#outcomes"
            className="transition-colors hover:text-foreground"
          >
            {" "}
            Outcomes{" "}
          </a>{" "}
          <a href="#flow" className="transition-colors hover:text-foreground">
            {" "}
            Flow{" "}
          </a>{" "}
        </nav>{" "}
        <div className="hidden md:block">
          {" "}
          <ThemeToggle />{" "}
        </div>{" "}
        <Link
          href="/sign-in"
          className="rounded-sm px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          {" "}
          Sign in{" "}
        </Link>{" "}
        <Link
          href="/sign-up"
          className="hidden rounded-sm bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 sm:inline-flex"
        >
          {" "}
          Get started{" "}
        </Link>{" "}
      </div>{" "}
    </header>
  );
}
function CandidateHomepage() {
  return (
    <div className="flex-1">
      {" "}
      <section className="grid gap-8 py-10 lg:grid-cols-[0.92fr_1.08fr] lg:items-stretch lg:py-14">
        {" "}
        <div className="flex min-h-[620px] flex-col justify-between rounded-sm border border-border bg-card/70 p-6  sm:p-8 lg:p-10">
          {" "}
          <div>
            {" "}
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary">
              {" "}
              <ListChecks className="h-3.5 w-3.5" /> Candidate practice
              studio{" "}
            </div>{" "}
            <h1 className="mt-8 max-w-4xl text-5xl font-semibold leading-[0.95] tracking-tight sm:text-6xl lg:text-7xl">
              {" "}
              Train like the interview already started.{" "}
            </h1>{" "}
            <p className="mt-7 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
              {" "}
              Karworks gives candidates a guided rehearsal space: profile-aware
              interviews, live coding, replay intelligence, CV evidence checks,
              and a learning plan after every session.{" "}
            </p>{" "}
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              {" "}
              <Link
                href="/sign-up"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-sm bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90"
              >
                {" "}
                Start practicing <ArrowRight className="h-4 w-4" />{" "}
              </Link>{" "}
              <Link
                href="/sign-in"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-sm border border-border bg-background px-5 text-sm font-semibold transition hover:bg-muted"
              >
                {" "}
                <PlayCircle className="h-4 w-4" /> Continue session{" "}
              </Link>{" "}
            </div>{" "}
          </div>{" "}
          <div className="mt-12 grid gap-3 sm:grid-cols-3">
            {" "}
            {[
              ["18 min", "typical practice loop"],
              ["TR / EN", "spoken interview modes"],
              ["12+", "score dimensions"],
            ].map(([value, label]) => (
              <div key={label} className="border-t border-border pt-4">
                {" "}
                <p className="text-3xl font-semibold tracking-tight">
                  {value}
                </p>{" "}
                <p className="mt-1 text-xs uppercase tracking-[0.16em] text-muted-foreground">
                  {" "}
                  {label}{" "}
                </p>{" "}
              </div>
            ))}{" "}
          </div>{" "}
        </div>{" "}
        <CandidateSessionBoard />{" "}
      </section>{" "}
      <section id="experience" className="py-12">
        {" "}
        <div className="grid gap-5 lg:grid-cols-[0.65fr_1.35fr] lg:items-start">
          {" "}
          <SectionIntro
            eyebrow="Practice path"
            title="A candidate-first journey, not a recruiter dashboard in disguise."
            text="The candidate surface is organized around personal confidence: what to prepare, how the interview is going, and what to improve next."
          />{" "}
          <div className="grid gap-4 md:grid-cols-3">
            {" "}
            <JourneyCard
              icon={FileText}
              step="01"
              title="Profile evidence"
              text="Upload a CV, define target roles, and turn claims into interview-ready proof."
            />{" "}
            <JourneyCard
              icon={Mic}
              step="02"
              title="Live rehearsal"
              text="Run voice interviews that follow a structured plan and wait for complete answers."
            />{" "}
            <JourneyCard
              icon={LineChart}
              step="03"
              title="Learning loop"
              text="Review replay notes, skill gaps, benchmarks, and a practical plan for the next attempt."
            />{" "}
          </div>{" "}
        </div>{" "}
      </section>{" "}
      <section id="outcomes" className="py-12">
        {" "}
        <div className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr] lg:items-stretch">
          {" "}
          <div className="rounded-sm border border-border bg-card/70 p-5 sm:p-7">
            {" "}
            <div className="mb-6 flex items-center justify-between gap-4">
              {" "}
              <div>
                {" "}
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
                  {" "}
                  Personal learning plan{" "}
                </p>{" "}
                <h2 className="mt-2 text-3xl font-semibold tracking-tight">
                  {" "}
                  What the candidate sees after an interview{" "}
                </h2>{" "}
              </div>{" "}
              <Gauge className="hidden h-6 w-6 text-primary sm:block" />{" "}
            </div>{" "}
            <div className="grid gap-4 md:grid-cols-[0.85fr_1.15fr]">
              {" "}
              <div className="rounded-sm border border-border bg-background/70 p-5">
                {" "}
                <p className="text-sm font-semibold">Readiness score</p>{" "}
                <div className="mt-6 flex aspect-square items-center justify-center rounded-full border border-primary/20 bg-primary/10">
                  {" "}
                  <div className="text-center">
                    {" "}
                    <p className="text-6xl font-semibold tracking-tight">
                      79
                    </p>{" "}
                    <p className="mt-1 text-xs uppercase tracking-[0.18em] text-primary">
                      {" "}
                      hireable{" "}
                    </p>{" "}
                  </div>{" "}
                </div>{" "}
              </div>{" "}
              <div className="space-y-3">
                {" "}
                {[
                  [
                    "Strengthen architecture examples",
                    "Use one production incident and one scaling decision.",
                  ],
                  [
                    "Improve answer endings",
                    "Close technical answers with tradeoffs and impact.",
                  ],
                  [
                    "Repeat live coding",
                    "Focus on edge cases before optimizing.",
                  ],
                ].map(([title, text]) => (
                  <div
                    key={title}
                    className="rounded-sm border border-border bg-background/70 p-4"
                  >
                    {" "}
                    <p className="flex items-center gap-2 text-sm font-semibold">
                      {" "}
                      <CheckCircle2 className="h-4 w-4 text-primary" />{" "}
                      {title}{" "}
                    </p>{" "}
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">
                      {" "}
                      {text}{" "}
                    </p>{" "}
                  </div>
                ))}{" "}
              </div>{" "}
            </div>{" "}
          </div>{" "}
          <div className="grid gap-4">
            {" "}
            <FeatureStrip
              icon={Languages}
              title="Turkish interviews"
              text="Speak naturally in Turkish while technical terms stay precise."
            />{" "}
            <FeatureStrip
              icon={Code2}
              title="Coding practice"
              text="Run problems with tests, harnesses, and score feedback."
            />{" "}
            <FeatureStrip
              icon={Radar}
              title="Benchmarking"
              text="Compare progression against similar target roles."
            />{" "}
          </div>{" "}
        </div>{" "}
      </section>{" "}
      <CandidateFlow />{" "}
    </div>
  );
}
function CandidateSessionBoard() {
  return (
    <div className="grid gap-5 lg:grid-cols-[0.72fr_1fr]">
      {" "}
      <div className="rounded-sm border border-border bg-card/80 p-5 ">
        {" "}
        <div className="flex items-center justify-between">
          {" "}
          <p className="text-sm font-semibold">Today&apos;s rehearsal</p>{" "}
          <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            {" "}
            Live{" "}
          </span>{" "}
        </div>{" "}
        <div className="mt-8 flex justify-center">
          {" "}
          <div className="relative flex h-56 w-56 items-center justify-center rounded-full border border-primary/20 bg-primary/10">
            {" "}
            <div className="absolute inset-8 rounded-full border border-primary/20" />{" "}
            <Mic className="h-16 w-16 text-primary" />{" "}
          </div>{" "}
        </div>{" "}
        <div className="mt-8 rounded-sm border border-border bg-background/70 p-4">
          {" "}
          <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
            {" "}
            Current prompt{" "}
          </p>{" "}
          <p className="mt-2 text-lg font-semibold leading-snug">
            {" "}
            Explain one tradeoff you made while designing a backend
            service.{" "}
          </p>{" "}
          <div className="mt-5 grid grid-cols-2 gap-3 text-sm">
            {" "}
            <span className="rounded-sm bg-muted px-3 py-2">
              Answer window: open
            </span>{" "}
            <span className="rounded-sm bg-muted px-3 py-2">
              Follow-up: paused
            </span>{" "}
          </div>{" "}
        </div>{" "}
      </div>{" "}
      <div className="grid gap-5">
        {" "}
        <div className="rounded-sm border border-border bg-card/80 p-5 ">
          {" "}
          <div className="flex items-center justify-between">
            {" "}
            <div>
              {" "}
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
                {" "}
                Session timeline{" "}
              </p>{" "}
              <p className="mt-2 text-2xl font-semibold tracking-tight">
                {" "}
                Structured rounds, visible progress{" "}
              </p>{" "}
            </div>{" "}
            <Timer className="h-6 w-6 text-primary" />{" "}
          </div>{" "}
          <div className="mt-6 space-y-4">
            {" "}
            {[
              ["Intro", "Complete", "100%"],
              ["Architecture", "In progress", "64%"],
              ["Data layer", "Next", "0%"],
              ["Live coding", "Queued", "0%"],
            ].map(([round, status, width]) => (
              <div key={round}>
                {" "}
                <div className="mb-2 flex items-center justify-between text-sm">
                  {" "}
                  <span className="font-medium">{round}</span>{" "}
                  <span className="text-muted-foreground">{status}</span>{" "}
                </div>{" "}
                <div className="h-2 overflow-hidden rounded-full bg-muted">
                  {" "}
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width }}
                  />{" "}
                </div>{" "}
              </div>
            ))}{" "}
          </div>{" "}
        </div>{" "}
        <div className="grid gap-5 md:grid-cols-2">
          {" "}
          <MiniPanel
            icon={ClipboardCheck}
            title="CV claim check"
            value="6 verified"
          />{" "}
          <MiniPanel
            icon={Moon}
            title="Practice mode"
            value="Quiet room"
          />{" "}
        </div>{" "}
      </div>{" "}
    </div>
  );
}
function CandidateFlow() {
  return (
    <section id="flow" className="py-12">
      {" "}
      <div className="rounded-sm border border-border bg-card/70 p-6 sm:p-8">
        {" "}
        <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:items-center">
          {" "}
          <SectionIntro
            eyebrow="Flow"
            title="The page feels like a personal training product because the workflow is personal."
            text="Candidate pages avoid hiring operations language and focus on preparation, confidence, and repeatable improvement."
          />{" "}
          <div className="grid gap-3 sm:grid-cols-2">
            {" "}
            {[
              "Pick target role and seniority",
              "Connect CV evidence to questions",
              "Practice voice and coding rounds",
              "Replay weak answer moments",
              "Receive a learning plan",
              "Track benchmark movement",
            ].map((item) => (
              <div
                key={item}
                className="flex items-center gap-3 rounded-sm border border-border bg-background/70 p-4 text-sm font-medium"
              >
                {" "}
                <CheckCircle2 className="h-4 w-4 text-primary" /> {item}{" "}
              </div>
            ))}{" "}
          </div>{" "}
        </div>{" "}
      </div>{" "}
    </section>
  );
}
function RecruiterHomepage() {
  return (
    <div className="flex-1">
      {" "}
      <section className="py-10 lg:py-14">
        {" "}
        <div className="grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
          {" "}
          <div className="rounded-sm border border-border bg-card/70 p-6  sm:p-8 lg:p-10">
            {" "}
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary">
              {" "}
              <BriefcaseBusiness className="h-3.5 w-3.5" /> Recruiter operating
              system{" "}
            </div>{" "}
            <h1 className="mt-8 max-w-4xl text-5xl font-semibold leading-[0.95] tracking-tight sm:text-6xl lg:text-7xl">
              {" "}
              Run job-specific interview pipelines with evidence.{" "}
            </h1>{" "}
            <p className="mt-7 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
              {" "}
              Karworks helps recruiting teams create structured interviews,
              invite candidates, compare stage evidence, collaborate on
              decisions, and export branded scorecards for stakeholders.{" "}
            </p>{" "}
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              {" "}
              <Link
                href="/sign-up"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-sm bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90"
              >
                {" "}
                Create recruiter workspace{" "}
                <ArrowRight className="h-4 w-4" />{" "}
              </Link>{" "}
              <Link
                href="/sign-in"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-sm border border-border bg-background px-5 text-sm font-semibold transition hover:bg-muted"
              >
                {" "}
                <Users className="h-4 w-4" /> Sign in to team{" "}
              </Link>{" "}
            </div>{" "}
          </div>{" "}
          <RecruiterOpsBoard />{" "}
        </div>{" "}
      </section>{" "}
      <section id="experience" className="py-12">
        {" "}
        <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr] lg:items-stretch">
          {" "}
          <RecruiterPipelineBoard />{" "}
          <div className="rounded-sm border border-border bg-card/70 p-6 sm:p-8">
            {" "}
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
              {" "}
              Enterprise controls{" "}
            </p>{" "}
            <h2 className="mt-3 text-3xl font-semibold tracking-tight">
              {" "}
              Built for repeatable team decisions{" "}
            </h2>{" "}
            <div className="mt-8 space-y-4">
              {" "}
              <FeatureStrip
                icon={ShieldCheck}
                title="Tenant isolation"
                text="Jobs, candidates, scorecards, exports, and audit logs are scoped by organization."
              />{" "}
              <FeatureStrip
                icon={CalendarClock}
                title="Job expiry"
                text="Shared links can close automatically or be extended from the posting table."
              />{" "}
              <FeatureStrip
                icon={FileText}
                title="Branded exports"
                text="Single and bulk scorecards are ready for hiring packets."
              />{" "}
            </div>{" "}
          </div>{" "}
        </div>{" "}
      </section>{" "}
      <section id="outcomes" className="py-12">
        {" "}
        <div className="grid gap-5 lg:grid-cols-[0.72fr_1.28fr]">
          {" "}
          <SectionIntro
            eyebrow="Review surface"
            title="A recruiting homepage should feel like an operations command center."
            text="The recruiter experience uses pipeline language, team controls, governance, and side-by-side evidence instead of personal practice content."
          />{" "}
          <div className="grid gap-4 md:grid-cols-2">
            {" "}
            <RecruiterMetric
              title="Candidates reviewed"
              value="128"
              trend="+18% this month"
            />{" "}
            <RecruiterMetric
              title="Avg. review time"
              value="9m"
              trend="42% faster shortlist"
            />{" "}
            <RecruiterMetric
              title="Exported scorecards"
              value="36"
              trend="stakeholder-ready PDFs"
            />{" "}
            <RecruiterMetric
              title="Active postings"
              value="12"
              trend="4 close this week"
            />{" "}
          </div>{" "}
        </div>{" "}
      </section>{" "}
      <RecruiterFlow />{" "}
    </div>
  );
}
function RecruiterOpsBoard() {
  return (
    <div className="grid gap-5">
      {" "}
      <div className="rounded-sm border border-border bg-card/80 p-5 ">
        {" "}
        <div className="flex flex-wrap items-center justify-between gap-4">
          {" "}
          <div>
            {" "}
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
              {" "}
              Senior frontend engineer{" "}
            </p>{" "}
            <p className="mt-2 text-2xl font-semibold tracking-tight">
              {" "}
              Hiring pipeline snapshot{" "}
            </p>{" "}
          </div>{" "}
          <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            {" "}
            3 ready for panel{" "}
          </span>{" "}
        </div>{" "}
        <div className="mt-6 grid gap-3 md:grid-cols-4">
          {" "}
          {[
            ["Applied", "42"],
            ["Completed", "18"],
            ["Shortlist", "6"],
            ["Advanced", "3"],
          ].map(([label, value]) => (
            <div
              key={label}
              className="rounded-sm border border-border bg-background/70 p-4"
            >
              {" "}
              <p className="text-3xl font-semibold tracking-tight">
                {value}
              </p>{" "}
              <p className="mt-1 text-xs uppercase tracking-[0.16em] text-muted-foreground">
                {" "}
                {label}{" "}
              </p>{" "}
            </div>
          ))}{" "}
        </div>{" "}
      </div>{" "}
      <div className="grid gap-5 md:grid-cols-[1.05fr_0.95fr]">
        {" "}
        <div className="rounded-sm border border-border bg-card/80 p-5">
          {" "}
          <p className="text-sm font-semibold">Candidate comparison</p>{" "}
          <div className="mt-6 space-y-4">
            {" "}
            {[
              ["Aylin K.", "91", "Shortlisted"],
              ["Berk M.", "84", "Advanced"],
              ["Can D.", "78", "New"],
            ].map(([name, score, status]) => (
              <div key={name} className="flex items-center gap-4">
                {" "}
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                  {" "}
                  {name.slice(0, 1)}{" "}
                </div>{" "}
                <div className="min-w-0 flex-1">
                  {" "}
                  <div className="flex items-center justify-between gap-3">
                    {" "}
                    <p className="truncate text-sm font-semibold">
                      {name}
                    </p>{" "}
                    <span className="text-sm font-semibold">{score}</span>{" "}
                  </div>{" "}
                  <p className="text-xs text-muted-foreground">{status}</p>{" "}
                </div>{" "}
              </div>
            ))}{" "}
          </div>{" "}
        </div>{" "}
        <div className="rounded-sm border border-border bg-card/80 p-5">
          {" "}
          <p className="text-sm font-semibold">Signal mix</p>{" "}
          <div className="mt-6 space-y-5">
            {" "}
            {[
              ["Technical", "88%"],
              ["Communication", "74%"],
              ["Coding", "82%"],
              ["CV evidence", "91%"],
            ].map(([label, width]) => (
              <div key={label}>
                {" "}
                <div className="mb-2 flex justify-between text-sm">
                  {" "}
                  <span>{label}</span>{" "}
                  <span className="text-muted-foreground">{width}</span>{" "}
                </div>{" "}
                <div className="h-2 overflow-hidden rounded-full bg-muted">
                  {" "}
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width }}
                  />{" "}
                </div>{" "}
              </div>
            ))}{" "}
          </div>{" "}
        </div>{" "}
      </div>{" "}
    </div>
  );
}
function RecruiterPipelineBoard() {
  const columns = [
    { title: "New", items: ["Nehir A.", "Kaan T.", "Selin G."] },
    { title: "Shortlisted", items: ["Aylin K.", "Mert Y."] },
    { title: "Advanced", items: ["Berk M."] },
  ];
  return (
    <div className="rounded-sm border border-border bg-card/70 p-5 sm:p-7">
      {" "}
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        {" "}
        <div>
          {" "}
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
            {" "}
            Review board{" "}
          </p>{" "}
          <h2 className="mt-2 text-3xl font-semibold tracking-tight">
            {" "}
            Candidate pipeline, scorecards, and team decisions in one place{" "}
          </h2>{" "}
        </div>{" "}
        <Workflow className="h-6 w-6 text-primary" />{" "}
      </div>{" "}
      <div className="grid gap-4 md:grid-cols-3">
        {" "}
        {columns.map((column) => (
          <div
            key={column.title}
            className="rounded-sm border border-border bg-background/70 p-4"
          >
            {" "}
            <div className="mb-4 flex items-center justify-between">
              {" "}
              <p className="text-sm font-semibold">{column.title}</p>{" "}
              <span className="rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">
                {" "}
                {column.items.length}{" "}
              </span>{" "}
            </div>{" "}
            <div className="space-y-3">
              {" "}
              {column.items.map((item, index) => (
                <div
                  key={item}
                  className="rounded-sm border border-border bg-card p-3"
                >
                  {" "}
                  <div className="flex items-center justify-between gap-3">
                    {" "}
                    <p className="text-sm font-semibold">{item}</p>{" "}
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />{" "}
                  </div>{" "}
                  <p className="mt-2 text-xs text-muted-foreground">
                    {" "}
                    Score {91 - index * 7} · {index + 2} notes{" "}
                  </p>{" "}
                </div>
              ))}{" "}
            </div>{" "}
          </div>
        ))}{" "}
      </div>{" "}
    </div>
  );
}
function RecruiterFlow() {
  return (
    <section id="flow" className="py-12">
      {" "}
      <div className="rounded-sm border border-border bg-card/70 p-6 sm:p-8">
        {" "}
        <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:items-center">
          {" "}
          <SectionIntro
            eyebrow="Flow"
            title="From job description to defensible hiring packet."
            text="Recruiter pages are built around shared links, org-scoped evidence, collaboration, export, and auditability."
          />{" "}
          <div className="grid gap-4 md:grid-cols-4">
            {" "}
            <OpsStep
              icon={BriefcaseBusiness}
              title="Post"
              text="Create job-linked stages."
            />{" "}
            <OpsStep
              icon={Users}
              title="Invite"
              text="Share links or bulk send."
            />{" "}
            <OpsStep
              icon={BarChart3}
              title="Compare"
              text="Rank with stage evidence."
            />{" "}
            <OpsStep
              icon={ShieldCheck}
              title="Decide"
              text="Export and audit."
            />{" "}
          </div>{" "}
        </div>{" "}
      </div>{" "}
    </section>
  );
}
function LandingFooter({
  audience,
  setAudience,
}: {
  audience: Audience;
  setAudience: (audience: Audience) => void;
}) {
  return (
    <footer className="border-t border-border py-6 text-xs text-muted-foreground">
      {" "}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {" "}
        <span>© 2026 Karworks Labs</span>{" "}
        <div className="flex flex-wrap items-center gap-4">
          {" "}
          {(["candidate", "recruiter"] as const).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setAudience(item)}
              className={
                audience === item ? "text-foreground" : "hover:text-foreground"
              }
            >
              {" "}
              {item === "candidate" ? "Candidate" : "Recruiter"}{" "}
            </button>
          ))}{" "}
          <Link href="/sign-up" className="hover:text-foreground">
            {" "}
            Get started{" "}
          </Link>{" "}
          <Link href="/sign-in" className="hover:text-foreground">
            {" "}
            Sign in{" "}
          </Link>{" "}
          <Link href="/legal/privacy" className="hover:text-foreground">
            Privacy
          </Link>{" "}
          <Link href="/legal/terms" className="hover:text-foreground">
            Terms
          </Link>{" "}
          <Link href="/legal/ai-disclosure" className="hover:text-foreground">
            AI disclosure
          </Link>{" "}
          <span className="inline-flex items-center gap-1.5 text-primary">
            {" "}
            <span className="h-1.5 w-1.5 rounded-full bg-primary" /> All systems
            operational{" "}
          </span>{" "}
        </div>{" "}
      </div>{" "}
    </footer>
  );
}
function SectionIntro({
  eyebrow,
  title,
  text,
}: {
  eyebrow: string;
  title: string;
  text: string;
}) {
  return (
    <div>
      {" "}
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
        {" "}
        {eyebrow}{" "}
      </p>{" "}
      <h2 className="mt-3 max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">
        {" "}
        {title}{" "}
      </h2>{" "}
      <p className="mt-4 max-w-2xl text-sm leading-6 text-muted-foreground">
        {" "}
        {text}{" "}
      </p>{" "}
    </div>
  );
}
function JourneyCard({
  icon: Icon,
  step,
  title,
  text,
}: {
  icon: typeof Target;
  step: string;
  title: string;
  text: string;
}) {
  return (
    <div className="rounded-[1.5rem] border border-border bg-card/70 p-5">
      {" "}
      <div className="flex items-center justify-between">
        {" "}
        <div className="flex h-10 w-10 items-center justify-center rounded-sm bg-primary/10 text-primary">
          {" "}
          <Icon className="h-5 w-5" />{" "}
        </div>{" "}
        <span className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          {" "}
          {step}{" "}
        </span>{" "}
      </div>{" "}
      <p className="mt-6 text-lg font-semibold">{title}</p>{" "}
      <p className="mt-2 text-sm leading-6 text-muted-foreground">
        {text}
      </p>{" "}
    </div>
  );
}
function FeatureStrip({
  icon: Icon,
  title,
  text,
}: {
  icon: typeof Target;
  title: string;
  text: string;
}) {
  return (
    <div className="rounded-sm border border-border bg-card/70 p-5">
      {" "}
      <div className="flex gap-4">
        {" "}
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm bg-primary/10 text-primary">
          {" "}
          <Icon className="h-5 w-5" />{" "}
        </div>{" "}
        <div>
          {" "}
          <p className="text-sm font-semibold">{title}</p>{" "}
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            {text}
          </p>{" "}
        </div>{" "}
      </div>{" "}
    </div>
  );
}
function MiniPanel({
  icon: Icon,
  title,
  value,
}: {
  icon: typeof Target;
  title: string;
  value: string;
}) {
  return (
    <div className="rounded-[1.5rem] border border-border bg-card/80 p-5">
      {" "}
      <Icon className="h-5 w-5 text-primary" />{" "}
      <p className="mt-5 text-sm text-muted-foreground">{title}</p>{" "}
      <p className="mt-1 text-2xl font-semibold tracking-tight">{value}</p>{" "}
    </div>
  );
}
function RecruiterMetric({
  title,
  value,
  trend,
}: {
  title: string;
  value: string;
  trend: string;
}) {
  return (
    <div className="rounded-[1.5rem] border border-border bg-card/70 p-5">
      {" "}
      <div className="flex items-center justify-between gap-4">
        {" "}
        <p className="text-sm font-semibold">{title}</p>{" "}
        <Sun className="h-4 w-4 text-primary" />{" "}
      </div>{" "}
      <p className="mt-6 text-4xl font-semibold tracking-tight">{value}</p>{" "}
      <p className="mt-2 text-sm text-muted-foreground">{trend}</p>{" "}
    </div>
  );
}
function OpsStep({
  icon: Icon,
  title,
  text,
}: {
  icon: typeof Target;
  title: string;
  text: string;
}) {
  return (
    <div className="rounded-sm border border-border bg-background/70 p-4">
      {" "}
      <Icon className="h-5 w-5 text-primary" />{" "}
      <p className="mt-5 text-base font-semibold">{title}</p>{" "}
      <p className="mt-2 text-sm leading-6 text-muted-foreground">
        {text}
      </p>{" "}
    </div>
  );
}
