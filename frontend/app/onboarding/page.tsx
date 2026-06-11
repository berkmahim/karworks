"use client";
import { useTransition } from "react";
import {
  ArrowRight,
  BrainCircuit,
  Briefcase,
  CheckCircle2,
  FileText,
  Radio,
  UserCheck,
} from "lucide-react";
import { setUserRole } from "@/app/actions/onboarding";
export default function OnboardingPage() {
  const [isPending, startTransition] = useTransition();
  const handleSelect = (role: "CANDIDATE" | "RECRUITER") => {
    startTransition(async () => {
      await setUserRole(role);
    });
  };
  return (
    <main className="relative min-h-screen overflow-hidden bg-background px-4 py-6 text-foreground sm:px-6 lg:px-10">
      {" "}
      <div
        aria-hidden
        className="kw-grid-bg pointer-events-none absolute inset-0"
      />{" "}
      <div className="relative z-10 mx-auto grid min-h-[calc(100vh-3rem)] w-full max-w-6xl overflow-hidden rounded-sm border border-border bg-background/55 lg:grid-cols-[0.9fr_1.1fr]">
        {" "}
        <section className="relative hidden flex-col justify-between border-r border-border p-8 lg:flex">
          {" "}
          <div>
            {" "}
            <div className="flex items-center gap-3">
              {" "}
              <div className="flex h-10 w-10 items-center justify-center rounded-sm border border-primary/25 bg-primary/10 text-primary">
                {" "}
                <BrainCircuit className="h-5 w-5" />{" "}
              </div>{" "}
              <div>
                {" "}
                <p className="text-sm font-semibold text-foreground">
                  {" "}
                  karworks{" "}
                </p>{" "}
                <p className="text-xs text-muted-foreground">
                  {" "}
                  Identity setup{" "}
                </p>{" "}
              </div>{" "}
            </div>{" "}
            <div className="mt-16 max-w-md">
              {" "}
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-border bg-muted/40 px-3 py-1 text-xs text-muted-foreground">
                {" "}
                <Radio className="h-3.5 w-3.5 text-primary" /> One route, two
                workspaces{" "}
              </div>{" "}
              <h1 className="text-5xl font-semibold leading-[0.96] tracking-tight">
                {" "}
                Choose the workspace that matches your job to be done.{" "}
              </h1>{" "}
              <p className="mt-6 text-sm leading-6 text-muted-foreground">
                {" "}
                Karworks separates candidate practice from recruiter review so
                every dashboard, report, and call to action starts with the
                right context.{" "}
              </p>{" "}
            </div>{" "}
          </div>{" "}
          <div className="grid gap-3">
            {" "}
            {[
              ["Profile", "Role-specific setup and routing"],
              ["Evaluation", "Relevant interviews and reports"],
              ["Workspace", "Focused navigation after sign-in"],
            ].map(([label, text]) => (
              <div
                key={label}
                className="flex items-start gap-3 rounded-sm border border-border bg-muted/40 p-4"
              >
                {" "}
                <CheckCircle2 className="mt-0.5 h-4 w-4 text-primary" />{" "}
                <div>
                  {" "}
                  <p className="text-sm font-medium">{label}</p>{" "}
                  <p className="mt-1 text-xs text-muted-foreground">
                    {text}
                  </p>{" "}
                </div>{" "}
              </div>
            ))}{" "}
          </div>{" "}
        </section>{" "}
        <section className="flex flex-col justify-center p-5 sm:p-8 lg:p-10">
          {" "}
          <div className="mx-auto w-full max-w-2xl">
            {" "}
            <div className="mb-8 lg:hidden">
              {" "}
              <div className="flex h-12 w-12 items-center justify-center rounded-sm border border-primary/25 bg-primary/10 ">
                {" "}
                <BrainCircuit className="w-6 h-6 text-primary" />{" "}
              </div>{" "}
            </div>{" "}
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
              {" "}
              Account mode{" "}
            </p>{" "}
            <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
              {" "}
              Welcome to karworks{" "}
            </h2>{" "}
            <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">
              {" "}
              Tell us how you&apos;ll be using the platform. This decides your
              first dashboard, onboarding checklist, and interview/reporting
              defaults.{" "}
            </p>{" "}
            <div className="mt-8 grid gap-4">
              {" "}
              <button
                onClick={() => handleSelect("CANDIDATE")}
                disabled={isPending}
                className="group relative grid gap-5 rounded-sm border border-primary/30 bg-primary/10 p-5 text-left transition-all duration-200 hover:border-primary/60 hover:bg-primary/[0.14] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:grid-cols-[auto_1fr_auto]"
              >
                {" "}
                <div className="flex h-11 w-11 items-center justify-center rounded-sm border border-primary/20 bg-primary/10 transition-colors group-hover:bg-primary/15">
                  {" "}
                  <UserCheck className="w-5 h-5 text-primary" />{" "}
                </div>{" "}
                <div className="flex flex-col gap-1">
                  {" "}
                  <span className="text-lg font-semibold text-foreground">
                    {" "}
                    I&apos;m a Candidate{" "}
                  </span>{" "}
                  <span className="text-sm leading-relaxed text-muted-foreground">
                    {" "}
                    Practice AI-assisted interviews, get real-time feedback, and
                    sharpen your skills for your next role.{" "}
                  </span>{" "}
                  <div className="mt-4 grid gap-2 text-xs text-muted-foreground sm:grid-cols-3">
                    {" "}
                    <span className="rounded-md border border-border bg-black/20 px-2 py-1">
                      {" "}
                      AI practice{" "}
                    </span>{" "}
                    <span className="rounded-md border border-border bg-black/20 px-2 py-1">
                      {" "}
                      CV review{" "}
                    </span>{" "}
                    <span className="rounded-md border border-border bg-black/20 px-2 py-1">
                      {" "}
                      Scorecards{" "}
                    </span>{" "}
                  </div>{" "}
                </div>{" "}
                <ArrowRight className="hidden h-5 w-5 self-center text-primary transition group-hover:translate-x-0.5 sm:block" />{" "}
              </button>{" "}
              <button
                onClick={() => handleSelect("RECRUITER")}
                disabled={isPending}
                className="group relative grid gap-5 rounded-sm border border-border bg-card/70 p-5 text-left transition-all duration-200 hover:border-zinc-400/45 hover:bg-card disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400/70 sm:grid-cols-[auto_1fr_auto]"
              >
                {" "}
                <div className="flex h-11 w-11 items-center justify-center rounded-sm border border-zinc-400/20 bg-zinc-500/10 transition-colors group-hover:bg-zinc-500/15">
                  {" "}
                  <Briefcase className="w-5 h-5 text-zinc-700 dark:text-zinc-300" />{" "}
                </div>{" "}
                <div className="flex flex-col gap-1">
                  {" "}
                  <span className="text-lg font-semibold text-foreground">
                    {" "}
                    I&apos;m a Recruiter{" "}
                  </span>{" "}
                  <span className="text-sm leading-relaxed text-muted-foreground">
                    {" "}
                    Post roles, let the AI screen candidates autonomously, and
                    review ranked scorecards at your pace.{" "}
                  </span>{" "}
                  <div className="mt-4 grid gap-2 text-xs text-muted-foreground sm:grid-cols-3">
                    {" "}
                    <span className="rounded-md border border-border bg-black/20 px-2 py-1">
                      {" "}
                      Job briefs{" "}
                    </span>{" "}
                    <span className="rounded-md border border-border bg-black/20 px-2 py-1">
                      {" "}
                      Talent pool{" "}
                    </span>{" "}
                    <span className="rounded-md border border-border bg-black/20 px-2 py-1">
                      {" "}
                      Reports{" "}
                    </span>{" "}
                  </div>{" "}
                </div>{" "}
                <ArrowRight className="hidden h-5 w-5 self-center text-zinc-700 dark:text-zinc-300 transition group-hover:translate-x-0.5 sm:block" />{" "}
              </button>{" "}
            </div>{" "}
            <div className="mt-6 rounded-sm border border-border bg-black/20 p-4">
              {" "}
              <div className="flex items-start gap-3">
                {" "}
                <FileText className="mt-0.5 h-4 w-4 text-primary" />{" "}
                <p className="text-xs leading-5 text-muted-foreground">
                  {" "}
                  You can update profile details later. The selected account
                  mode controls protected routing and dashboard
                  permissions.{" "}
                </p>{" "}
              </div>{" "}
            </div>{" "}
            {isPending && (
              <p className="mt-5 text-sm text-muted-foreground ">
                {" "}
                Setting up your account...{" "}
              </p>
            )}{" "}
          </div>{" "}
        </section>{" "}
      </div>{" "}
    </main>
  );
}
