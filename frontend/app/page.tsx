import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  BrainCircuit,
  BriefcaseBusiness,
  Code2,
  FileText,
  Gauge,
  Mic,
  PlayCircle,
  Sparkles,
  Target,
  Users,
} from "lucide-react";

const proofPoints = [
  {
    icon: Mic,
    label: "Live AI interviews",
    text: "Candidates answer role-specific technical prompts in a voice-first interview flow.",
  },
  {
    icon: FileText,
    label: "CV claim verification",
    text: "The platform compares resume claims against real answers and interview evidence.",
  },
  {
    icon: BarChart3,
    label: "Decision-ready reports",
    text: "Scorecards, skill radar, growth gaps, and summaries are structured for action.",
  },
];

const metrics = [
  { label: "Interview modes", value: "4" },
  { label: "Score dimensions", value: "12+" },
  { label: "Setup time", value: "<5m" },
];

const workflow = [
  {
    icon: FileText,
    title: "Profile and CV context",
    text: "Candidates define target roles, tech stack, project history, and upload a resume for analysis.",
  },
  {
    icon: BrainCircuit,
    title: "Adaptive interview session",
    text: "Karworks generates questions around the candidate's background, seniority, and selected interview mode.",
  },
  {
    icon: Gauge,
    title: "Evidence scorecard",
    text: "Results turn into clear CV, interview, delivery, skill, and overall signals.",
  },
];

const productModules = [
  {
    icon: Code2,
    title: "Technical and live coding",
    text: "Run focused technical rounds or coding sessions with structured post-interview feedback.",
  },
  {
    icon: Target,
    title: "Career readiness dashboard",
    text: "Track profile completeness, resume quality, interview history, and score progression.",
  },
  {
    icon: BriefcaseBusiness,
    title: "Recruiter-grade evaluation",
    text: "Translate candidate sessions into defensible scorecards teams can review quickly.",
  },
  {
    icon: Users,
    title: "Candidate and company flows",
    text: "Separate onboarding paths keep practice workflows and hiring workflows clean.",
  },
];

const reportRows = [
  ["CV strength", "82", "Verified"],
  ["Interview signal", "76", "Strong"],
  ["Delivery", "68", "Developing"],
  ["Overall readiness", "79", "Hireable"],
] as const;

export default function LandingPage() {
  return (
    <main className="min-h-screen overflow-hidden bg-zinc-950 text-zinc-50">
      <div className="pointer-events-none fixed inset-0">
        <div className="absolute -left-32 top-20 h-80 w-80 rounded-full bg-emerald-500/10 blur-3xl" />
        <div className="absolute right-[-10%] top-1/3 h-96 w-96 rounded-full bg-blue-500/10 blur-3xl" />
        <div className="absolute inset-0 kw-grid-bg opacity-70" />
      </div>

      <div className="relative mx-auto flex min-h-screen w-full max-w-[1500px] flex-col px-4 py-6 sm:px-6 lg:px-8">
        <header className="flex items-center justify-between rounded-2xl border border-white/10 bg-zinc-950/70 px-4 py-3 shadow-[0_24px_90px_rgb(0_0_0_/_0.24)] backdrop-blur-xl">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/[0.06] text-emerald-300">
              <BrainCircuit className="h-5 w-5" />
            </div>
            <span className="text-base font-semibold tracking-tight">
              karworks
            </span>
          </Link>

          <nav className="hidden items-center gap-6 text-sm text-zinc-400 md:flex">
            <a href="#platform" className="transition-colors hover:text-white">
              Platform
            </a>
            <a href="#workflow" className="transition-colors hover:text-white">
              Workflow
            </a>
            <a href="#reports" className="transition-colors hover:text-white">
              Reports
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/sign-in"
              className="rounded-lg px-3 py-2 text-sm font-medium text-zinc-400 transition-colors hover:bg-white/[0.05] hover:text-white"
            >
              Sign in
            </Link>
            <Link
              href="/sign-up"
              className="hidden rounded-lg bg-emerald-400 px-3 py-2 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-300 sm:inline-flex"
            >
              Get started
            </Link>
          </div>
        </header>

        <section className="flex flex-1 flex-col py-12 lg:py-16">
          <div className="grid gap-12 lg:grid-cols-[minmax(0,1.04fr)_minmax(420px,0.72fr)] lg:items-center">
            <div className="min-w-0">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-zinc-300">
                <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
                AI interview intelligence for candidates and hiring teams
              </div>

              <h1 className="mt-7 max-w-6xl text-5xl font-semibold leading-[0.95] tracking-tight text-white sm:text-6xl lg:text-7xl">
                Turn technical interviews into{" "}
                <span className="text-emerald-300">usable evidence.</span>
              </h1>

              <p className="mt-7 max-w-3xl text-base leading-7 text-zinc-400 sm:text-lg">
                Karworks connects profile context, CV claims, live answers, and
                post-interview scoring into one clean review flow. Candidates
                practise with purpose; teams get a signal they can actually use.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/sign-up"
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-emerald-400 px-5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-300"
                >
                  Create free workspace
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/sign-in"
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-5 text-sm font-semibold text-zinc-100 transition hover:bg-white/[0.07]"
                >
                  <PlayCircle className="h-4 w-4" />
                  Continue to dashboard
                </Link>
              </div>
            </div>

            <div className="relative">
              <div className="absolute inset-x-8 -top-8 h-28 rounded-full bg-emerald-400/15 blur-3xl" />
              <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-zinc-900/80 p-5 shadow-[0_32px_140px_rgb(0_0_0_/_0.38)] backdrop-blur-xl">
                <div className="flex items-center justify-between border-b border-white/10 pb-4">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-[0.18em] text-zinc-500">
                      Session signal
                    </p>
                    <p className="mt-1 text-sm font-semibold text-white">
                      Frontend engineer interview
                    </p>
                  </div>
                  <span className="rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-1 text-xs font-semibold text-emerald-300">
                    Ready
                  </span>
                </div>

                <div className="grid gap-5 py-6 sm:grid-cols-[180px_1fr] sm:items-center">
                  <div className="mx-auto flex h-40 w-40 items-center justify-center rounded-full border border-emerald-400/20 bg-[radial-gradient(circle_at_center,rgba(52,211,153,0.22),rgba(24,24,27,0.2)_58%,rgba(24,24,27,0.72))]">
                    <div className="text-center">
                      <p className="text-5xl font-semibold tracking-tight text-white">
                        79
                      </p>
                      <p className="mt-1 text-xs uppercase tracking-[0.18em] text-emerald-300">
                        overall
                      </p>
                    </div>
                  </div>
                  <div className="space-y-4">
                    {reportRows.slice(0, 3).map(([label, score, status]) => (
                      <div key={label}>
                        <div className="mb-2 flex items-center justify-between gap-4">
                          <span className="text-sm text-zinc-300">
                            {label}
                          </span>
                          <span className="text-xs text-zinc-500">
                            {score} · {status}
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-white/[0.06]">
                          <div
                            className="h-full rounded-full bg-emerald-300"
                            style={{ width: `${score}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                  <p className="text-sm font-medium text-white">
                    Recommended next step
                  </p>
                  <p className="mt-2 text-sm leading-6 text-zinc-400">
                    Re-run the React round with more system design depth and
                    stronger examples around production debugging.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-12 rounded-2xl border border-white/10 bg-white/[0.035] px-5 py-4">
            <div className="grid gap-5 md:grid-cols-3 md:divide-x md:divide-white/10">
              {proofPoints.map((point) => (
                <div key={point.label} className="flex gap-3 md:px-3">
                  <point.icon className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" />
                  <div>
                    <p className="text-sm font-semibold text-white">
                      {point.label}
                    </p>
                    <p className="mt-1 text-sm leading-6 text-zinc-500">
                      {point.text}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <section
            id="platform"
            className="mt-20 grid gap-8 lg:grid-cols-[0.82fr_1.18fr] lg:items-start"
          >
            <SectionHeading
              eyebrow="Platform"
              title="A quieter workspace for higher-confidence decisions"
              text="The product is organized around the work that happens before, during, and after the interview. Fewer surfaces, clearer signals, and no generic chat clutter."
            />
            <div className="rounded-3xl border border-white/10 bg-card/70 p-2">
              <div className="grid gap-1 md:grid-cols-2">
                {productModules.map((module) => (
                  <div
                    key={module.title}
                    className="group rounded-2xl p-5 transition hover:bg-white/[0.035]"
                  >
                    <div className="flex items-start gap-4">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-emerald-400/20 bg-emerald-400/10 text-emerald-300">
                        <module.icon className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-base font-semibold text-white">
                          {module.title}
                        </p>
                        <p className="mt-2 text-sm leading-6 text-zinc-400">
                          {module.text}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section
            id="workflow"
            className="mt-20 rounded-3xl border border-white/10 bg-zinc-900/55 p-6 sm:p-8"
          >
            <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:items-center">
              <SectionHeading
                eyebrow="Workflow"
                title="One continuous path from context to coaching"
                text="The experience avoids switching between separate tools. Each step adds context that makes the next one more useful."
              />
              <div className="relative grid gap-6 md:grid-cols-3">
                <div className="absolute left-6 right-6 top-5 hidden h-px bg-white/10 md:block" />
                {workflow.map((step, index) => (
                  <div key={step.title} className="relative">
                    <div className="mb-5 flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-zinc-950 text-emerald-300">
                      <step.icon className="h-5 w-5" />
                    </div>
                    <span className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-600">
                      Step 0{index + 1}
                    </span>
                    <p className="mt-3 text-base font-semibold text-white">
                      {step.title}
                    </p>
                    <p className="mt-2 text-sm leading-6 text-zinc-400">
                      {step.text}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section
            id="reports"
            className="mt-20 grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-center"
          >
            <div className="rounded-3xl border border-white/10 bg-card/80 p-6 shadow-[0_28px_120px_rgb(0_0_0_/_0.24)] sm:p-8">
              <div className="mb-8 flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-white">
                    Readiness snapshot
                  </p>
                  <p className="mt-1 text-xs text-zinc-500">
                    Structured output for candidates and reviewers
                  </p>
                </div>
                <BarChart3 className="h-5 w-5 text-emerald-300" />
              </div>
              <div className="space-y-5">
                {reportRows.map(([label, score, status]) => (
                  <div key={label}>
                    <div className="mb-2 flex items-center justify-between gap-4">
                      <span className="text-sm text-zinc-300">{label}</span>
                      <span className="text-xs text-zinc-500">
                        {score} · {status}
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-white/[0.06]">
                      <div
                        className="h-full rounded-full bg-emerald-300"
                        style={{ width: `${score}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <SectionHeading
              eyebrow="Reporting"
              title="Scorecards that explain the signal"
              text="Each report separates resume quality, demonstrated interview strength, communication, and overall readiness so the next action is obvious."
            />
          </section>

          <div className="mt-16 grid gap-4 border-y border-white/10 py-8 sm:grid-cols-3">
            {metrics.map((metric) => (
              <div key={metric.label}>
                <p className="text-4xl font-semibold tracking-tight text-white">
                  {metric.value}
                </p>
                <p className="mt-2 text-xs uppercase tracking-[0.18em] text-zinc-500">
                  {metric.label}
                </p>
              </div>
            ))}
          </div>
        </section>

        <footer className="border-t border-white/10 py-6 text-xs text-zinc-500">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span>© 2026 Karworks Labs</span>
            <div className="flex flex-wrap items-center gap-4">
              <Link href="/sign-up" className="hover:text-zinc-300">
                Get started
              </Link>
              <Link href="/sign-in" className="hover:text-zinc-300">
                Sign in
              </Link>
              <span className="inline-flex items-center gap-1.5 text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                All systems operational
              </span>
            </div>
          </div>
        </footer>
      </div>
    </main>
  );
}

function SectionHeading({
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
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-300">
        {eyebrow}
      </p>
      <h2 className="mt-3 max-w-2xl text-3xl font-semibold tracking-tight text-white sm:text-4xl">
        {title}
      </h2>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-400">
        {text}
      </p>
    </div>
  );
}
