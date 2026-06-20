import Link from "next/link";
import type { CSSProperties } from "react";
import { ThemeToggle } from "@/components/layout/theme-toggle";

/**
 * Public landing page.
 *
 * This version is intentionally more product-led than the previous editorial
 * page: the hero visual behaves like a compact interview studio, the motion is
 * tied to transcript/audio/evidence objects, and the color accents are scoped
 * landing tokens rather than app-wide action colors.
 */

const serif = { fontFamily: "var(--font-display-serif)" } as const;

type Accent = "blue" | "coral" | "amber";

interface FeatureBlock {
  title: string;
  text: string;
  accent: Accent;
  rows: Array<[string, string]>;
}

const disciplineTrack = [
  "Voice interview",
  "Live coding",
  "Rubric scoring",
  "Transcript replay",
  "Candidate roadmap",
  "Recruiter evidence",
  "Job-fit report",
  "Human review",
];

const features: FeatureBlock[] = [
  {
    title: "Practice against the job, not a generic prompt.",
    text: "Paste a job post, upload a CV, or choose a full pipeline. Karworks turns the target role into a structured interview plan with evidence attached to every answer.",
    accent: "blue",
    rows: [
      ["Input", "CV + target role"],
      ["Interview", "Voice, coding, English"],
      ["Output", "Skill gaps + next plan"],
    ],
  },
  {
    title: "Give recruiters material they can actually defend.",
    text: "Each candidate record carries stage progress, scored rubrics, transcript moments, assignment history, reviewer notes, and exports that separate evidence from final human judgment.",
    accent: "coral",
    rows: [
      ["Pipeline", "Configured per job"],
      ["Review", "Scorecard + timestamp"],
      ["Decision", "Human-owned trail"],
    ],
  },
];

const testimonials = [
  {
    role: "Software candidate",
    quote:
      "The report did not just say I was weak at system design. It showed the exact answer where I lost structure and gave me a repeat plan for the next session.",
    source: "Backend candidate, Istanbul",
  },
  {
    role: "Technical recruiter",
    quote:
      "The best part is that reviewers can challenge the score with the transcript open. It feels like evidence, not a mysterious ranking.",
    source: "Technical recruiter, B2B SaaS",
  },
  {
    role: "Engineering lead",
    quote:
      "We use it as calibration before panel interviews. Candidates arrive warmer, and the team has a shared language for what good looks like.",
    source: "Engineering manager, remote-first team",
  },
];

const waveform = [
  22, 48, 34, 72, 42, 88, 28, 62, 96, 52, 38, 76, 44, 90, 32, 68, 40, 82, 56,
  30, 74, 46, 94, 58, 36, 70, 50, 86,
];

export function LandingContent({ fontClass }: { fontClass?: string }) {
  return (
    <main
      className={`kw-landing min-h-screen overflow-hidden bg-background text-foreground antialiased transition-colors ${fontClass ?? ""}`}
    >
      <div className="mx-auto w-full max-w-[1240px] px-5 sm:px-8">
        <Masthead />
        <Hero />
      </div>
      <MotionBand />
      <div className="mx-auto w-full max-w-[1240px] px-5 sm:px-8">
        <ExperienceSection />
        <ProofSection />
        <Testimonials />
        <ClosingCta />
      </div>
      <Colophon />
    </main>
  );
}

function Masthead() {
  return (
    <header className="grid grid-cols-[1fr_auto] items-center gap-5 border-b border-border py-5 lg:grid-cols-[1fr_auto_1fr]">
      <Link href="/" className="group flex items-baseline gap-2.5">
        <span className="font-mono text-[13px] font-semibold uppercase tracking-[0.32em] text-foreground">
          Karworks
        </span>
        <span className="hidden font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground sm:inline">
          Interview evidence system
        </span>
      </Link>
      <nav className="hidden items-center gap-6 justify-self-center font-mono text-[11px] uppercase tracking-[0.18em] lg:flex">
        <a
          href="#experience"
          className="text-muted-foreground transition-colors hover:text-foreground"
        >
          Experience
        </a>
        <a
          href="#evidence"
          className="text-muted-foreground transition-colors hover:text-foreground"
        >
          Evidence
        </a>
        <a
          href="#testimonials"
          className="text-muted-foreground transition-colors hover:text-foreground"
        >
          Notes
        </a>
      </nav>
      <div className="flex items-center justify-end gap-3 font-mono text-[11px] uppercase tracking-[0.18em]">
        <ThemeToggle />
        <Link
          href="/sign-in"
          className="hidden text-muted-foreground transition-colors hover:text-foreground sm:inline"
        >
          Sign in
        </Link>
        <Link
          href="/sign-up"
          className="border border-foreground bg-foreground px-3.5 py-2 text-background transition-colors hover:bg-background hover:text-foreground"
        >
          Start
        </Link>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <section className="relative grid min-h-[760px] gap-12 py-14 lg:grid-cols-[0.92fr_1.08fr] lg:items-center lg:py-20">
      <div className="relative z-10 max-w-2xl">
        <div className="inline-flex items-center border border-border bg-card">
          <span className="h-9 w-2 bg-[var(--kw-landing-blue)]" />
          <span className="px-3 font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
            Candidate growth / recruiter evidence
          </span>
        </div>
        <h1
          style={serif}
          className="mt-7 text-[clamp(3.25rem,8.5vw,7.4rem)] font-normal leading-[0.9] tracking-[-0.025em]"
        >
          Train for the
          <span className="block text-[color:var(--kw-landing-blue)]">
            interview.
          </span>
          Prove the signal.
        </h1>
        <p className="mt-8 max-w-xl text-[1.08rem] leading-7 text-muted-foreground">
          Karworks turns interviews into a focused practice loop for candidates
          and a structured evidence record for hiring teams. Voice, code,
          job-fit analysis, scorecards, and replayable proof live in one flow.
        </p>
        <div className="mt-9 flex flex-wrap items-center gap-4">
          <Link
            href="/sign-up"
            className="inline-flex h-12 items-center border border-foreground bg-foreground px-5 text-sm font-medium text-background transition-colors hover:bg-background hover:text-foreground"
          >
            Build my interview plan
          </Link>
          <a
            href="#experience"
            className="inline-flex h-12 items-center border border-border bg-card px-5 text-sm font-medium text-foreground transition-colors hover:border-foreground"
          >
            See how it works
          </a>
        </div>
        <HeroMetrics />
      </div>
      <InterviewStudio />
    </section>
  );
}

function HeroMetrics() {
  const metrics: Array<[string, string, Accent]> = [
    ["Voice", "TR / EN interviews", "blue"],
    ["Code", "Runnable test cases", "coral"],
    ["Review", "Human decision trail", "amber"],
  ];

  return (
    <div className="mt-10 grid max-w-2xl gap-px border border-border bg-border sm:grid-cols-3">
      {metrics.map(([label, value, accent]) => (
        <div key={label} className="bg-card p-4">
          <div
            className={`mb-4 h-1 w-12 ${accentClass(accent, "background")}`}
          />
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            {label}
          </p>
          <p className="mt-2 text-sm font-medium text-foreground">{value}</p>
        </div>
      ))}
    </div>
  );
}

function InterviewStudio() {
  return (
    <div className="kw-studio-stage relative min-h-[620px] lg:min-h-[700px]">
      <div className="absolute left-[4%] top-[6%] h-28 w-28 border border-border bg-[var(--kw-landing-amber-soft)]" />
      <div className="absolute right-[2%] top-[17%] h-40 w-16 bg-[var(--kw-landing-coral)]" />
      <div className="absolute bottom-[11%] left-[8%] h-16 w-48 border border-border bg-card" />

      <div className="kw-studio-orbit absolute left-1/2 top-1/2 h-[440px] w-[440px] -translate-x-1/2 -translate-y-1/2">
        <StudioPanel
          className="left-0 top-8 w-[310px]"
          accent="blue"
          label="Live question"
          depth="front"
        >
          <p
            style={serif}
            className="text-[2.2rem] font-normal leading-[1.02] tracking-[-0.01em]"
          >
            Explain the trade-off before you choose the architecture.
          </p>
          <div className="mt-6 flex h-20 items-end gap-[5px] border-t border-border pt-4">
            {waveform.slice(0, 18).map((height, index) => (
              <span
                key={index}
                className="kw-wave-bar w-full flex-1 bg-foreground"
                style={waveStyle(index, height)}
              />
            ))}
          </div>
        </StudioPanel>

        <StudioPanel
          className="right-0 top-28 w-[300px]"
          accent="coral"
          label="Code execution"
          depth="middle"
        >
          <div className="space-y-2 font-mono text-[11px] leading-5">
            <p>
              <span className="text-muted-foreground">01</span>{" "}
              <span>normalize(input)</span>
            </p>
            <p>
              <span className="text-muted-foreground">02</span>{" "}
              <span>run public tests</span>
            </p>
            <p>
              <span className="text-muted-foreground">03</span>{" "}
              <span className="text-[color:var(--kw-landing-coral)]">
                attach result to scorecard
              </span>
            </p>
          </div>
          <div className="mt-5 grid grid-cols-3 gap-px bg-border text-center font-mono text-[10px] uppercase">
            <span className="bg-card py-2">Pass</span>
            <span className="bg-card py-2">Edge</span>
            <span className="bg-card py-2">Trace</span>
          </div>
        </StudioPanel>

        <StudioPanel
          className="bottom-4 left-16 w-[340px]"
          accent="amber"
          label="Evidence packet"
          depth="back"
        >
          <div className="grid gap-px bg-border">
            {[
              ["Communication", "timestamp 08:12"],
              ["System design", "rubric row 04"],
              ["Confidence", "answer window"],
            ].map(([skill, source]) => (
              <div
                key={skill}
                className="grid grid-cols-[1fr_auto] bg-card p-3"
              >
                <span className="text-sm font-medium">{skill}</span>
                <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                  {source}
                </span>
              </div>
            ))}
          </div>
        </StudioPanel>
      </div>

      <div className="absolute inset-x-0 bottom-0 border border-border bg-card p-4">
        <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-center">
          <p className="text-sm leading-6 text-muted-foreground">
            Motion is not decorative here: transcript rhythm, execution state,
            and review evidence are shown as connected interview artifacts.
          </p>
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-foreground">
            Voice + code + replay
          </span>
        </div>
      </div>
    </div>
  );
}

function StudioPanel({
  className,
  accent,
  label,
  depth,
  children,
}: {
  className: string;
  accent: Accent;
  label: string;
  depth: "front" | "middle" | "back";
  children: React.ReactNode;
}) {
  return (
    <div
      className={`absolute border border-foreground bg-card p-5 ${className} ${depthClass(
        depth,
      )}`}
    >
      <div className="mb-5 flex items-center justify-between gap-4">
        <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
          {label}
        </span>
        <span className={`h-2 w-10 ${accentClass(accent, "background")}`} />
      </div>
      {children}
    </div>
  );
}

function MotionBand() {
  const items = [...disciplineTrack, ...disciplineTrack];
  return (
    <div className="overflow-hidden border-y border-border bg-foreground py-4 text-background">
      <div className="kw-marquee-track">
        {items.map((item, index) => (
          <span
            key={`${item}-${index}`}
            className="mx-8 shrink-0 whitespace-nowrap font-mono text-[11px] uppercase tracking-[0.24em]"
          >
            {item}
            <span className="ml-8 text-[color:var(--kw-landing-amber)]">/</span>
          </span>
        ))}
      </div>
    </div>
  );
}

function ExperienceSection() {
  return (
    <section id="experience" className="py-20 lg:py-28">
      <div className="grid gap-12 lg:grid-cols-[0.36fr_0.64fr] lg:gap-16">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-muted-foreground">
            Product experience
          </p>
          <h2
            style={serif}
            className="mt-5 text-[clamp(2.5rem,5vw,4.8rem)] font-normal leading-[0.95] tracking-[-0.02em]"
          >
            Two sides of the same signal.
          </h2>
          <p className="mt-6 text-base leading-7 text-muted-foreground">
            Candidates need a room that feels calm and useful. Recruiters need a
            record that survives review. The landing should show both without
            pretending the AI is the final decision-maker.
          </p>
        </div>
        <div className="grid gap-6">
          {features.map((feature, index) => (
            <FeatureCard key={feature.title} feature={feature} index={index} />
          ))}
        </div>
      </div>
    </section>
  );
}

function FeatureCard({
  feature,
  index,
}: {
  feature: FeatureBlock;
  index: number;
}) {
  return (
    <article className="group grid overflow-hidden border border-border bg-card lg:grid-cols-[0.52fr_0.48fr]">
      <div className="p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <span
            className={`h-3 w-3 ${accentClass(feature.accent, "background")}`}
          />
          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            0{index + 1}
          </span>
        </div>
        <h3
          style={serif}
          className="mt-7 max-w-xl text-[clamp(2rem,4vw,3.4rem)] font-normal leading-[1.02] tracking-[-0.01em]"
        >
          {feature.title}
        </h3>
        <p className="mt-5 max-w-xl text-base leading-7 text-muted-foreground">
          {feature.text}
        </p>
      </div>
      <div className="border-t border-border bg-muted/50 p-6 lg:border-l lg:border-t-0">
        <div className="grid h-full content-center gap-px bg-border">
          {feature.rows.map(([label, value]) => (
            <div
              key={label}
              className="grid grid-cols-[6.5rem_1fr] items-center bg-card px-4 py-4"
            >
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                {label}
              </span>
              <span className="text-sm font-medium text-foreground">
                {value}
              </span>
            </div>
          ))}
        </div>
      </div>
    </article>
  );
}

function ProofSection() {
  return (
    <section id="evidence" className="border-t border-border py-20 lg:py-28">
      <div className="grid gap-10 lg:grid-cols-[0.58fr_0.42fr] lg:items-start">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-muted-foreground">
            Evidence, not vibes
          </p>
          <h2
            style={serif}
            className="mt-5 max-w-3xl text-[clamp(2.5rem,5vw,4.9rem)] font-normal leading-[0.95] tracking-[-0.02em]"
          >
            A report that remembers where the signal came from.
          </h2>
        </div>
        <p className="text-base leading-7 text-muted-foreground lg:pt-12">
          Every score should be explainable. The interface connects a rubric row
          to the answer, transcript timestamp, coding result, reviewer note, and
          final human decision.
        </p>
      </div>
      <div className="mt-12 grid gap-px border border-border bg-border lg:grid-cols-4">
        {[
          ["01", "Transcript", "Replay the answer and pause pattern."],
          ["02", "Rubric", "See which behavior changed the score."],
          ["03", "Code", "Attach execution traces to the live task."],
          ["04", "Decision", "Keep the final call human-owned."],
        ].map(([step, title, text], index) => (
          <article key={step} className="bg-card p-6">
            <div
              className={`mb-10 h-1 w-16 ${accentClass(
                index === 1 ? "blue" : index === 2 ? "coral" : "amber",
                "background",
              )}`}
            />
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
              {step}
            </p>
            <h3 className="mt-4 text-xl font-semibold tracking-tight">
              {title}
            </h3>
            <p className="mt-4 text-sm leading-6 text-muted-foreground">
              {text}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}

function Testimonials() {
  return (
    <section
      id="testimonials"
      className="border-t border-border py-20 lg:py-28"
    >
      <div className="mb-10 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-muted-foreground">
            Field notes
          </p>
          <h2
            style={serif}
            className="mt-5 text-[clamp(2.4rem,5vw,4.5rem)] font-normal leading-[0.96] tracking-[-0.02em]"
          >
            What good users should feel.
          </h2>
        </div>
        <p className="max-w-md text-sm leading-6 text-muted-foreground">
          These quotes are product-direction copy for the landing page, written
          around the outcomes Karworks is meant to deliver.
        </p>
      </div>
      <div className="grid gap-px border border-border bg-border lg:grid-cols-3">
        {testimonials.map((item, index) => (
          <figure key={item.source} className="bg-card p-6 sm:p-8">
            <div
              className={`mb-8 h-1 w-16 ${accentClass(
                index === 0 ? "blue" : index === 1 ? "coral" : "amber",
                "background",
              )}`}
            />
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
              {item.role}
            </p>
            <blockquote className="mt-5 text-lg leading-8 text-foreground">
              "{item.quote}"
            </blockquote>
            <figcaption className="mt-8 font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
              {item.source}
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

function ClosingCta() {
  return (
    <section className="py-20 text-center sm:py-28">
      <p className="font-mono text-[11px] uppercase tracking-[0.26em] text-muted-foreground">
        Start with one target role
      </p>
      <h2
        style={serif}
        className="mx-auto mt-6 max-w-4xl text-[clamp(2.7rem,6vw,5.4rem)] font-normal leading-[0.95] tracking-[-0.02em]"
      >
        Build a practice loop that turns into evidence.
      </h2>
      <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
        <Link
          href="/sign-up"
          className="inline-flex h-12 items-center border border-foreground bg-foreground px-6 text-sm font-medium text-background transition-colors hover:bg-background hover:text-foreground"
        >
          Create your account
        </Link>
        <Link
          href="/sign-in"
          className="inline-flex h-12 items-center border border-border bg-card px-6 text-sm font-medium text-foreground transition-colors hover:border-foreground"
        >
          Sign in
        </Link>
      </div>
    </section>
  );
}

function Colophon() {
  return (
    <footer className="border-t border-border bg-muted">
      <div className="mx-auto flex w-full max-w-[1240px] flex-col gap-6 px-5 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <div>
          <p className="font-mono text-[13px] font-semibold uppercase tracking-[0.32em]">
            Karworks
          </p>
          <p className="mt-2 max-w-sm text-xs leading-5 text-muted-foreground">
            Interview practice, job-fit reports, and hiring evidence for
            technical teams.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
          <Link
            href="/legal/privacy"
            className="transition-colors hover:text-foreground"
          >
            Privacy
          </Link>
          <Link
            href="/legal/terms"
            className="transition-colors hover:text-foreground"
          >
            Terms
          </Link>
          <Link
            href="/legal/ai-disclosure"
            className="transition-colors hover:text-foreground"
          >
            AI disclosure
          </Link>
          <span>2026</span>
        </div>
      </div>
    </footer>
  );
}

function accentClass(accent: Accent, target: "background" | "text") {
  if (target === "background") {
    if (accent === "blue") return "bg-[var(--kw-landing-blue)]";
    if (accent === "coral") return "bg-[var(--kw-landing-coral)]";
    return "bg-[var(--kw-landing-amber)]";
  }

  if (accent === "blue") return "text-[color:var(--kw-landing-blue)]";
  if (accent === "coral") return "text-[color:var(--kw-landing-coral)]";
  return "text-[color:var(--kw-landing-amber)]";
}

function depthClass(depth: "front" | "middle" | "back") {
  if (depth === "front") return "kw-depth-front";
  if (depth === "middle") return "kw-depth-middle";
  return "kw-depth-back";
}

function waveStyle(index: number, height: number): CSSProperties {
  return {
    "--i": index,
    height: `${height}%`,
    opacity: index % 5 === 0 ? 0.95 : 0.48,
  } as CSSProperties;
}
