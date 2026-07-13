"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  motion,
  useScroll,
  useSpring,
  useTransform,
  useInView,
} from "framer-motion";
import {
  Mic,
  Code2,
  FileText,
  Play,
  BarChart3,
  Languages,
  ArrowRight,
  Check,
  Shield,
  Zap,
  Star,
  Menu,
  X,
  Sparkles,
  Quote,
  Clock,
  TrendingUp,
} from "lucide-react";
import { ThemeToggle } from "@/components/layout/theme-toggle";

/**
 * Public landing page — premium SaaS direction.
 *
 * Visual: gradient orbs, dotted grid, glass surfaces, a floating product
 * mockup with soft shadow, bento-grid features with mini visuals, count-up
 * stats, and a gradient CTA. Motion: framer-motion scroll reveals, hero
 * stagger, parallax on the mockup, and a scroll-progress bar. Theme-aware
 * via semantic tokens + scoped landing accent (blue/violet).
 */

const serif = { fontFamily: "var(--font-display-serif)" } as const;

const navLinks = [
  { href: "#features", label: "Features" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#evidence", label: "Evidence" },
  { href: "#testimonials", label: "Testimonials" },
];

const trustItems = [
  { icon: Mic, label: "Voice", value: "TR & EN interviews" },
  { icon: Code2, label: "Code", value: "Runnable test cases" },
  { icon: Shield, label: "Review", value: "Human decision trail" },
];

const features = [
  {
    icon: Mic,
    title: "Voice interviews",
    text: "Real-time voice interviews in Turkish and English, scored against the job's rubric — not a generic prompt.",
    visual: "waveform" as const,
    span: "lg:col-span-3",
  },
  {
    icon: Code2,
    title: "Live coding",
    text: "Runnable test cases with execution traces attached to the scorecard, not a screenshot.",
    visual: "code" as const,
    span: "lg:col-span-3",
  },
  {
    icon: FileText,
    title: "AI scorecards",
    text: "Each answer gets a rubric score with a transcript timestamp. Reviewers can challenge any number.",
    visual: "rubric" as const,
    span: "lg:col-span-2",
  },
  {
    icon: BarChart3,
    title: "Job-fit reports",
    text: "Paste a job post, get a structured interview plan and a fit report before the panel.",
    visual: "chart" as const,
    span: "lg:col-span-2",
  },
  {
    icon: Languages,
    title: "English proficiency",
    text: "CEFR-level spoken assessment backed by evidence, not just a label.",
    visual: "level" as const,
    span: "lg:col-span-2",
  },
];

const steps = [
  {
    icon: Sparkles,
    title: "Paste a job post or CV",
    text: "Karworks builds a structured interview plan from the target role — voice, coding, and English stages.",
  },
  {
    icon: Mic,
    title: "Run a real interview",
    text: "Talk to the AI interviewer in voice, write code in a live editor, and answer English prompts — all recorded.",
  },
  {
    icon: FileText,
    title: "Get a defensible scorecard",
    text: "Every score links to a transcript moment, code trace, and rubric row. The final decision stays human-owned.",
  },
];

const stats = [
  { to: 10000, suffix: "+", label: "Interviews scored" },
  { to: 500, suffix: "+", label: "Hiring teams" },
  { to: 98, suffix: "%", label: "Evidence coverage" },
  { to: 49, suffix: "/50", label: "Candidate rating", divide: true },
];

const testimonials = [
  {
    role: "Software candidate",
    quote:
      "It didn't just say I was weak at system design. It showed the exact answer where I lost structure and gave me a repeat plan for the next session.",
    source: "Backend candidate, Istanbul",
  },
  {
    role: "Technical recruiter",
    quote:
      "Reviewers can challenge the score with the transcript open. It feels like evidence, not a mysterious ranking.",
    source: "Technical recruiter, B2B SaaS",
  },
  {
    role: "Engineering lead",
    quote:
      "We use it as calibration before panel interviews. Candidates arrive warmer, and the team has a shared language for what good looks like.",
    source: "Engineering manager, remote-first",
  },
];

const evidenceSteps = [
  {
    n: "01",
    title: "Transcript",
    text: "Replay the exact answer and pause pattern behind a score.",
  },
  {
    n: "02",
    title: "Rubric",
    text: "See which behavior moved the number, not just the number.",
  },
  {
    n: "03",
    title: "Code",
    text: "Attach execution traces to the live task, not a screenshot.",
  },
  {
    n: "04",
    title: "Decision",
    text: "Keep the final call human-owned and auditable.",
  },
];

const waveform = [
  18, 34, 52, 28, 64, 40, 72, 30, 56, 80, 38, 60, 26, 70, 44, 58, 32, 66, 48,
  36, 62, 28, 54, 42,
];

const marqueeItems = [
  "Voice interview",
  "Live coding",
  "English proficiency",
  "Job-fit report",
  "Rubric scorecard",
  "Transcript replay",
  "Candidate roadmap",
  "Human decision",
];

export function LandingContent({ fontClass }: { fontClass?: string }) {
  return (
    <main
      className={`kw-landing min-h-screen bg-background text-foreground antialiased ${fontClass ?? ""}`}
    >
      <ScrollProgress />
      <Header />
      <Hero />
      <TrustStrip />
      <Features />
      <HowItWorks />
      <EvidenceSection />
      <StatsSection />
      <Testimonials />
      <CtaSection />
      <Footer />
    </main>
  );
}

/* ── Scroll progress bar ────────────────────────────────────────────────── */

function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 100,
    damping: 30,
    restDelta: 0.001,
  });
  return (
    <motion.div
      style={{ scaleX }}
      className="fixed left-0 top-0 z-[60] h-0.5 w-full origin-left"
    >
      <div
        className="h-full w-full"
        style={{
          background:
            "linear-gradient(90deg, var(--kw-accent), var(--kw-accent-2))",
        }}
      />
    </motion.div>
  );
}

/* ── Header ─────────────────────────────────────────────────────────────── */

function Header() {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${
        scrolled
          ? "border-b border-border kw-glass"
          : "border-b border-transparent"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between px-5 sm:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          <LogoMark />
          <span className="font-mono text-[13px] font-semibold uppercase tracking-[0.3em]">
            Karworks
          </span>
        </Link>

        <nav className="hidden items-center gap-8 lg:flex">
          {navLinks.map((link) => (
            <NavLink key={link.href} href={link.href}>
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <ThemeToggle />
          <Link
            href="/sign-in"
            className="hidden text-sm text-muted-foreground transition-colors hover:text-foreground sm:inline"
          >
            Sign in
          </Link>
          <Link
            href="/sign-up"
            className="kw-glow-btn hidden h-9 items-center px-4 text-sm font-medium sm:inline-flex"
          >
            Start
          </Link>
          <button
            className="flex h-9 w-9 items-center justify-center lg:hidden"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Toggle menu"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          className="overflow-hidden border-b border-border bg-background lg:hidden"
        >
          <nav className="flex flex-col gap-1 px-5 py-4">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                {link.label}
              </a>
            ))}
            <Link
              href="/sign-up"
              className="kw-glow-btn mt-2 flex h-10 items-center justify-center text-sm font-medium"
            >
              Start free
            </Link>
          </nav>
        </motion.div>
      )}
    </header>
  );
}

function NavLink({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <a
      href={href}
      className="group relative text-sm text-muted-foreground transition-colors hover:text-foreground"
    >
      {children}
      <span className="absolute -bottom-1 left-0 h-px w-0 bg-foreground transition-all duration-300 group-hover:w-full" />
    </a>
  );
}

function LogoMark() {
  return (
    <div className="relative h-6 w-6">
      <div className="absolute inset-0 rounded-[6px] border border-foreground" />
      <div className="absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-[2px] bg-foreground" />
    </div>
  );
}

/* ── Hero ───────────────────────────────────────────────────────────────── */

function Hero() {
  const { scrollY } = useScroll();
  const mockupY = useTransform(scrollY, [0, 600], [0, 80]);
  const mockupScale = useTransform(scrollY, [0, 600], [1, 0.96]);
  const orbY = useTransform(scrollY, [0, 600], [0, 120]);

  return (
    <section className="relative overflow-hidden pt-32 pb-20 lg:pt-40 lg:pb-28">
      <div
        className="kw-dot-grid absolute inset-0 opacity-50"
        style={{
          maskImage:
            "radial-gradient(ellipse 80% 60% at 50% 30%, black 40%, transparent 100%)",
          WebkitMaskImage:
            "radial-gradient(ellipse 80% 60% at 50% 30%, black 40%, transparent 100%)",
        }}
        aria-hidden
      />
      <motion.div
        style={{ y: orbY }}
        className="kw-orb left-[-8%] top-[-5%] h-[480px] w-[480px]"
        aria-hidden
      >
        <div
          className="h-full w-full rounded-full"
          style={{
            background: "var(--kw-accent)",
            opacity: "var(--kw-glow-op)",
          }}
        />
      </motion.div>
      <motion.div
        style={{ y: orbY }}
        className="kw-orb right-[-8%] top-[10%] h-[380px] w-[380px]"
        aria-hidden
      >
        <div
          className="h-full w-full rounded-full"
          style={{
            background: "var(--kw-accent-2)",
            opacity: "var(--kw-glow-op-2)",
          }}
        />
      </motion.div>

      <div className="relative z-10 mx-auto max-w-[1200px] px-5 sm:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-1.5 shadow-sm"
          >
            <span className="relative flex h-2 w-2">
              <span
                className="absolute inline-flex h-full w-full rounded-full opacity-75"
                style={{
                  background: "var(--kw-accent)",
                  animation: "kw-pulse-soft 2s ease-in-out infinite",
                }}
              />
              <span
                className="relative inline-flex h-2 w-2 rounded-full"
                style={{ background: "var(--kw-accent)" }}
              />
            </span>
            <span className="text-sm text-muted-foreground">
              AI-powered interview platform
            </span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.08 }}
            className="mt-8 text-[clamp(2.5rem,6.5vw,4.5rem)] font-semibold leading-[1.04] tracking-[-0.025em]"
          >
            Run interviews that{" "}
            <span className="kw-gradient-text">hold up</span> under review.
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.16 }}
            className="mx-auto mt-6 max-w-2xl text-lg leading-8 text-muted-foreground"
          >
            Karworks runs voice, live coding, and English assessments against
            the actual job — then turns every answer into a scorecard with a
            transcript you can replay, challenge, and defend.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.24 }}
            className="mt-10 flex flex-wrap items-center justify-center gap-4"
          >
            <Link
              href="/sign-up"
              className="kw-glow-btn inline-flex h-12 items-center gap-2 px-6 text-sm font-medium"
            >
              Start a practice interview
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="#how-it-works"
              className="inline-flex h-12 items-center gap-2 rounded-[10px] border border-border bg-card px-6 text-sm font-medium transition-colors hover:border-foreground"
            >
              <Play className="h-4 w-4" />
              See how it works
            </a>
          </motion.div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.32 }}
            className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-muted-foreground"
          >
            {["Free to start", "No credit card", "TR & EN"].map((item) => (
              <span key={item} className="flex items-center gap-1.5">
                <Check
                  className="h-4 w-4"
                  style={{ color: "var(--kw-accent)" }}
                />
                {item}
              </span>
            ))}
          </motion.div>
        </div>

        <motion.div
          style={{ y: mockupY, scale: mockupScale }}
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.4 }}
          className="mt-16 lg:mt-20"
        >
          <ProductMockup />
        </motion.div>
      </div>
    </section>
  );
}

/* ── Product mockup ─────────────────────────────────────────────────────── */

function ProductMockup() {
  return (
    <div className="relative">
      <div
        className="absolute -inset-4 -z-10 rounded-[24px] opacity-20 blur-3xl"
        style={{
          background:
            "linear-gradient(135deg, var(--kw-accent), var(--kw-accent-2))",
        }}
        aria-hidden
      />
      <div
        className="overflow-hidden rounded-[14px] border border-border bg-card"
        style={{ boxShadow: "var(--kw-mockup-shadow)" }}
      >
        <div className="flex items-center gap-2 border-b border-border bg-muted/50 px-4 py-3">
          <div className="flex gap-1.5">
            <div className="h-3 w-3 rounded-full bg-destructive/60" />
            <div className="h-3 w-3 rounded-full bg-warning/60" />
            <div className="h-3 w-3 rounded-full bg-success/60" />
          </div>
          <span className="ml-3 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            Karworks — Interview Room
          </span>
          <div className="ml-auto flex items-center gap-2">
            <span className="relative flex h-2 w-2">
              <span
                className="absolute inline-flex h-full w-full rounded-full opacity-75"
                style={{
                  background: "var(--kw-accent)",
                  animation: "kw-pulse-soft 2s ease-in-out infinite",
                }}
              />
              <span
                className="relative inline-flex h-2 w-2 rounded-full"
                style={{ background: "var(--kw-accent)" }}
              />
            </span>
            <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-foreground">
              LIVE 09:42
            </span>
          </div>
        </div>

        <div className="grid lg:grid-cols-[1.4fr_1fr]">
          <div className="border-b border-border lg:border-b-0 lg:border-r">
            <div className="p-5 sm:p-6">
              <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                Live question
              </span>
              <p
                style={serif}
                className="mt-3 text-[clamp(1.4rem,3vw,2rem)] font-normal leading-[1.1] tracking-[-0.01em]"
              >
                Explain the trade-off before you choose the architecture.
              </p>
            </div>
            <div className="border-t border-border p-5 sm:p-6">
              <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                Code execution
              </span>
              <div className="mt-3 space-y-1.5 font-mono text-[12px] leading-6">
                <p className="text-muted-foreground">
                  <span className="text-foreground/40">01</span>{"  "}
                  normalize(input)
                </p>
                <p className="text-muted-foreground">
                  <span className="text-foreground/40">02</span>{"  "}
                  run public tests
                </p>
                <p className="text-foreground">
                  <span className="text-foreground/40">03</span>{"  "}
                  attach result to scorecard
                </p>
              </div>
              <div className="mt-4 flex gap-2">
                <span className="rounded-md bg-success/10 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-success">
                  Pass
                </span>
                <span className="rounded-md bg-muted px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                  Edge
                </span>
                <span className="rounded-md bg-muted px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                  Trace
                </span>
              </div>
            </div>
          </div>

          <div className="p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                Scorecard
              </span>
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                Human review
              </span>
            </div>
            <div className="mt-4 space-y-4">
              {(
                [
                  ["Communication", "08:12", 4],
                  ["System design", "rubric 04", 3],
                  ["Confidence", "answer window", 2],
                ] as const
              ).map(([skill, source, score]) => (
                <div key={skill}>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">{skill}</span>
                    <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                      {source}
                    </span>
                  </div>
                  <div className="mt-2 flex gap-1">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <div
                        key={i}
                        className={`h-1.5 flex-1 rounded-full ${
                          i < score ? "bg-foreground" : "bg-border"
                        }`}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-5 space-y-2 border-t border-border pt-4">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <FileText className="h-3.5 w-3.5" />
                <span>Transcript 08:12 — replay answer</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <BarChart3 className="h-3.5 w-3.5" />
                <span>Rubric row 04 — system design</span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex h-12 items-center gap-[3px] border-t border-border bg-muted/30 px-5">
          {waveform.map((h, i) => (
            <span
              key={i}
              className="kw-wave-bar w-[3px] flex-1 rounded-full bg-foreground"
              style={waveStyle(i, h)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

/* ── Trust strip ────────────────────────────────────────────────────────── */

function TrustStrip() {
  return (
    <section className="border-y border-border bg-muted/30 py-8">
      <div className="mx-auto grid max-w-[1200px] gap-6 px-5 sm:grid-cols-3 sm:px-8">
        {trustItems.map(({ icon: Icon, label, value }) => (
          <div key={label} className="flex items-center justify-center gap-3">
            <div
              className="flex h-10 w-10 items-center justify-center rounded-[10px] border border-border"
              style={{ background: "color-mix(in oklch, var(--kw-accent) 8%, transparent)" }}
            >
              <Icon
                className="h-5 w-5"
                style={{ color: "var(--kw-accent)" }}
              />
            </div>
            <div className="text-left">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                {label}
              </p>
              <p className="text-sm font-medium">{value}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ── Features (bento grid) ──────────────────────────────────────────────── */

function Features() {
  return (
    <section id="features" className="py-20 lg:py-28">
      <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
        <SectionHeader
          eyebrow="Features"
          title={
            <>
              Everything in one{" "}
              <span className="kw-gradient-text">interview flow.</span>
            </>
          }
          subtitle="Voice, code, English, scorecards, transcripts, and job-fit reports — connected, not bolted on."
        />
        <div className="mt-14 grid gap-5 lg:grid-cols-6">
          {features.map((feature, i) => (
            <motion.div
              key={feature.title}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ duration: 0.45, delay: i * 0.08 }}
              className={`kw-card-hover rounded-[14px] border border-border bg-card p-6 ${feature.span}`}
              style={{ boxShadow: "var(--kw-card-shadow)" }}
            >
              <div className="flex items-center gap-3">
                <div
                  className="flex h-11 w-11 items-center justify-center rounded-[10px] border border-border"
                  style={{
                    background:
                      "color-mix(in oklch, var(--kw-accent) 8%, transparent)",
                  }}
                >
                  <feature.icon
                    className="h-5 w-5"
                    style={{ color: "var(--kw-accent)" }}
                  />
                </div>
                <h3 className="text-lg font-semibold tracking-tight">
                  {feature.title}
                </h3>
              </div>
              <p className="mt-4 text-sm leading-6 text-muted-foreground">
                {feature.text}
              </p>
              <FeatureVisual visual={feature.visual} />
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

function FeatureVisual({ visual }: { visual: "waveform" | "code" | "rubric" | "chart" | "level" }) {
  if (visual === "waveform") {
    return (
      <div className="mt-5 flex h-14 items-center gap-[3px] rounded-[10px] border border-border bg-muted/30 px-4">
        {waveform.map((h, i) => (
          <span
            key={i}
            className="kw-wave-bar w-[3px] flex-1 rounded-full"
            style={{ ...waveStyle(i, h), background: "var(--kw-accent)" }}
          />
        ))}
      </div>
    );
  }
  if (visual === "code") {
    return (
      <div className="mt-5 rounded-[10px] border border-border bg-muted/30 p-4 font-mono text-[11px] leading-5">
        <p className="text-muted-foreground">
          <span className="text-foreground/40">01</span>{"  "}function solve(arr) {"{"}
        </p>
        <p className="text-muted-foreground">
          <span className="text-foreground/40">02</span>{"    "}return arr.filter(x =&gt; x &gt; 0)
        </p>
        <p className="text-foreground">
          <span className="text-foreground/40">03</span>{"  "}
          <span style={{ color: "var(--kw-accent)" }}>{"}"}</span>
        </p>
      </div>
    );
  }
  if (visual === "rubric") {
    return (
      <div className="mt-5 space-y-2.5">
        {[
          ["Clarity", 4],
          ["Depth", 3],
          ["Structure", 2],
        ].map(([label, score]) => (
          <div key={label as string} className="flex items-center gap-3">
            <span className="w-20 text-xs text-muted-foreground">{label}</span>
            <div className="flex flex-1 gap-1">
              {Array.from({ length: 5 }).map((_, i) => (
                <div
                  key={i}
                  className={`h-1.5 flex-1 rounded-full ${
                    i < (score as number) ? "bg-foreground" : "bg-border"
                  }`}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }
  if (visual === "chart") {
    return (
      <div className="mt-5 flex h-20 items-end gap-2 rounded-[10px] border border-border bg-muted/30 p-4">
        {[40, 65, 50, 80, 55, 90, 70].map((h, i) => (
          <div
            key={i}
            className="flex-1 rounded-t"
            style={{
              height: `${h}%`,
              background:
                i === 5 ? "var(--kw-accent)" : "color-mix(in oklch, var(--foreground) 20%, transparent)",
            }}
          />
        ))}
      </div>
    );
  }
  return (
    <div className="mt-5 flex items-center gap-2">
      {["A1", "A2", "B1", "B2", "C1", "C2"].map((level, i) => (
        <span
          key={level}
          className={`rounded-md px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] ${
            i === 3
              ? "text-background"
              : "border border-border text-muted-foreground"
          }`}
          style={
            i === 3
              ? { background: "var(--kw-accent)" }
              : undefined
          }
        >
          {level}
        </span>
      ))}
    </div>
  );
}

/* ── How it works ───────────────────────────────────────────────────────── */

function HowItWorks() {
  return (
    <section id="how-it-works" className="py-20 lg:py-28">
      <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
        <SectionHeader
          eyebrow="How it works"
          title={
            <>
              Three steps to a{" "}
              <span className="kw-gradient-text">defensible</span> interview.
            </>
          }
          subtitle="No setup, no configuration. Paste the role, run the interview, get the evidence."
        />
        <div className="relative mt-14 grid gap-8 md:grid-cols-3">
          <div
            className="absolute left-0 right-0 top-8 hidden h-px bg-border md:block"
            style={{
              background:
                "linear-gradient(90deg, transparent, var(--border) 15%, var(--border) 85%, transparent)",
            }}
            aria-hidden
          />
          {steps.map((step, i) => (
            <motion.div
              key={step.title}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ duration: 0.45, delay: i * 0.12 }}
              className="relative"
            >
              <div className="flex items-center gap-4">
                <div
                  className="relative z-10 flex h-16 w-16 items-center justify-center rounded-[14px] border border-border bg-card"
                  style={{ boxShadow: "var(--kw-card-shadow)" }}
                >
                  <step.icon
                    className="h-7 w-7"
                    style={{ color: "var(--kw-accent)" }}
                  />
                </div>
                <span
                  className="text-5xl font-bold"
                  style={{ color: "color-mix(in oklch, var(--foreground) 12%, transparent)" }}
                >
                  0{i + 1}
                </span>
              </div>
              <h3 className="mt-5 text-xl font-semibold tracking-tight">
                {step.title}
              </h3>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">
                {step.text}
              </p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ── Evidence section ───────────────────────────────────────────────────── */

function EvidenceSection() {
  return (
    <section id="evidence" className="relative overflow-hidden py-20 lg:py-28">
      <div
        className="kw-orb left-[-5%] top-[20%] h-[400px] w-[400px]"
        aria-hidden
      >
        <div
          className="h-full w-full rounded-full"
          style={{
            background: "var(--kw-accent)",
            opacity: "calc(var(--kw-glow-op) * 0.7)",
          }}
        />
      </div>
      <div className="relative z-10 mx-auto max-w-[1200px] px-5 sm:px-8">
        <SectionHeader
          eyebrow="Evidence, not vibes"
          title={
            <>
              A report that remembers{" "}
              <span className="kw-gradient-text">where the signal came from.</span>
            </>
          }
          subtitle="Every score is explainable. The interface connects a rubric row to the answer, transcript timestamp, coding result, reviewer note, and the final human decision."
        />
        <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {evidenceSteps.map((step, i) => (
            <motion.div
              key={step.n}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ duration: 0.45, delay: i * 0.08 }}
              className="kw-card-hover rounded-[14px] border border-border bg-card p-6"
              style={{ boxShadow: "var(--kw-card-shadow)" }}
            >
              <div
                className="mb-6 h-1 w-10 rounded-full"
                style={{ background: "var(--kw-accent)" }}
              />
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                {step.n}
              </span>
              <h3
                style={serif}
                className="mt-3 text-[1.5rem] font-normal leading-tight tracking-[-0.01em]"
              >
                {step.title}
              </h3>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">
                {step.text}
              </p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ── Stats ──────────────────────────────────────────────────────────────── */

function StatsSection() {
  return (
    <section className="relative overflow-hidden border-y border-border bg-muted/20 py-16 lg:py-20">
      <div
        className="absolute inset-0 opacity-30"
        style={{
          background:
            "linear-gradient(135deg, color-mix(in oklch, var(--kw-accent) 6%, transparent), transparent 60%)",
        }}
        aria-hidden
      />
      <div className="relative z-10 mx-auto grid max-w-[1200px] gap-8 px-5 sm:grid-cols-2 sm:px-8 lg:grid-cols-4">
        {stats.map((stat, i) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.4, delay: i * 0.08 }}
            className="text-center"
          >
            <p className="text-[clamp(2.5rem,5vw,3.5rem)] font-bold tracking-tight">
              {stat.divide ? (
                <>
                  <CountUp to={stat.to} />
                  <span style={{ color: "var(--kw-accent)" }}>
                    {stat.suffix}
                  </span>
                </>
              ) : (
                <>
                  <span className="kw-gradient-accent">
                    <CountUp to={stat.to} />
                  </span>
                  <span style={{ color: "var(--kw-accent)" }}>
                    {stat.suffix}
                  </span>
                </>
              )}
            </p>
            <p className="mt-2 text-sm text-muted-foreground">{stat.label}</p>
          </motion.div>
        ))}
      </div>
    </section>
  );
}

function CountUp({ to }: { to: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-50px" });
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!isInView) return;
    let frame: number;
    const start = performance.now();
    const duration = 1800;
    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setCount(Math.floor(to * eased));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [isInView, to]);

  return <span ref={ref}>{count}</span>;
}

/* ── Testimonials ───────────────────────────────────────────────────────── */

function Testimonials() {
  return (
    <section id="testimonials" className="py-20 lg:py-28">
      <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
        <SectionHeader
          eyebrow="Field notes"
          title={
            <>
              What good users{" "}
              <span className="kw-gradient-text">should feel.</span>
            </>
          }
          subtitle="Product-direction copy, written around the outcomes Karworks is meant to deliver."
        />
        <div className="mt-14 grid gap-5 lg:grid-cols-3">
          {testimonials.map((t, i) => (
            <motion.div
              key={t.source}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ duration: 0.45, delay: i * 0.1 }}
              className="kw-card-hover flex flex-col rounded-[14px] border border-border bg-card p-7"
              style={{ boxShadow: "var(--kw-card-shadow)" }}
            >
              <div className="flex items-center gap-1" style={{ color: "var(--kw-accent)" }}>
                {Array.from({ length: 5 }).map((_, j) => (
                  <Star key={j} className="h-4 w-4 fill-current" />
                ))}
              </div>
              <Quote
                className="mt-5 h-8 w-8"
                style={{ color: "color-mix(in oklch, var(--kw-accent) 25%, transparent)" }}
              />
              <blockquote
                style={serif}
                className="mt-4 flex-1 text-[1.15rem] font-normal leading-[1.55] tracking-[-0.005em]"
              >
                {t.quote}
              </blockquote>
              <div className="mt-6 flex items-center gap-3 border-t border-border pt-5">
                <div
                  className="flex h-10 w-10 items-center justify-center rounded-full text-sm font-semibold text-background"
                  style={{ background: "var(--kw-accent)" }}
                >
                  {t.source.charAt(0)}
                </div>
                <div>
                  <p className="text-sm font-medium">{t.role}</p>
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                    {t.source}
                  </p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ── CTA ────────────────────────────────────────────────────────────────── */

function CtaSection() {
  return (
    <section className="relative overflow-hidden py-24 lg:py-32">
      <div
        className="kw-orb left-1/2 top-1/2 h-[500px] w-[700px]"
        style={{ transform: "translate(-50%, -50%)" }}
        aria-hidden
      >
        <div
          className="h-full w-full rounded-full"
          style={{
            background:
              "linear-gradient(135deg, var(--kw-accent), var(--kw-accent-2))",
            opacity: "calc(var(--kw-glow-op) * 1.5)",
          }}
        />
      </div>
      <div
        className="kw-dot-grid absolute inset-0 opacity-30"
        style={{
          maskImage:
            "radial-gradient(ellipse 70% 60% at 50% 50%, black 30%, transparent 100%)",
          WebkitMaskImage:
            "radial-gradient(ellipse 70% 60% at 50% 50%, black 30%, transparent 100%)",
        }}
        aria-hidden
      />
      <div className="relative z-10 mx-auto max-w-[1200px] px-5 text-center sm:px-8">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
        >
          <span className="font-mono text-[11px] uppercase tracking-[0.24em] text-muted-foreground">
            Start with one target role
          </span>
          <h2 className="mx-auto mt-6 max-w-3xl text-[clamp(2rem,5.5vw,3.5rem)] font-semibold leading-[1.05] tracking-[-0.02em]">
            Build a practice loop that{" "}
            <span className="kw-gradient-text">turns into evidence.</span>
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-lg text-muted-foreground">
            Run a real interview. Get a scorecard you can defend. Free to start,
            no credit card.
          </p>
          <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
            <Link
              href="/sign-up"
              className="kw-glow-btn inline-flex h-12 items-center gap-2 px-7 text-sm font-medium"
            >
              Create your account
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/sign-in"
              className="inline-flex h-12 items-center rounded-[10px] border border-border bg-card px-7 text-sm font-medium transition-colors hover:border-foreground"
            >
              Sign in
            </Link>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

/* ── Footer ─────────────────────────────────────────────────────────────── */

function Footer() {
  return (
    <footer className="border-t border-border bg-muted/20">
      <div className="mx-auto max-w-[1200px] px-5 py-12 sm:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Link href="/" className="flex items-center gap-2.5">
              <LogoMark />
              <span className="font-mono text-[13px] font-semibold uppercase tracking-[0.3em]">
                Karworks
              </span>
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-6 text-muted-foreground">
              Interview practice, job-fit reports, and hiring evidence for
              technical teams.
            </p>
          </div>
          <FooterCol
            title="Product"
            links={[
              { label: "Features", href: "#features" },
              { label: "How it works", href: "#how-it-works" },
              { label: "Evidence", href: "#evidence" },
              { label: "Testimonials", href: "#testimonials" },
            ]}
          />
          <FooterCol
            title="Account"
            links={[
              { label: "Sign in", href: "/sign-in" },
              { label: "Sign up", href: "/sign-up" },
            ]}
          />
          <FooterCol
            title="Legal"
            links={[
              { label: "Privacy", href: "/legal/privacy" },
              { label: "Terms", href: "/legal/terms" },
              { label: "AI disclosure", href: "/legal/ai-disclosure" },
            ]}
          />
        </div>
        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-border pt-6 sm:flex-row">
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
            © 2026 Karworks
          </p>
          <div className="flex items-center gap-2 text-muted-foreground">
            <Clock className="h-4 w-4" />
            <span className="text-xs">Built for TR & EN interviews</span>
          </div>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({
  title,
  links,
}: {
  title: string;
  links: Array<{ label: string; href: string }>;
}) {
  return (
    <div>
      <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
        {title}
      </p>
      <ul className="mt-4 space-y-3">
        {links.map((link) => (
          <li key={link.label}>
            <Link
              href={link.href}
              className="text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ── Shared helpers ─────────────────────────────────────────────────────── */

function SectionHeader({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow: string;
  title: React.ReactNode;
  subtitle: string;
}) {
  return (
    <div className="max-w-2xl">
      <motion.span
        initial={{ opacity: 0, y: 12 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.4 }}
        className="font-mono text-[11px] uppercase tracking-[0.24em] text-muted-foreground"
      >
        {eyebrow}
      </motion.span>
      <motion.h2
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.45, delay: 0.06 }}
        className="mt-5 text-[clamp(2rem,4.5vw,3.5rem)] font-semibold leading-[1.05] tracking-[-0.02em]"
      >
        {title}
      </motion.h2>
      <motion.p
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.45, delay: 0.12 }}
        className="mt-5 text-base leading-7 text-muted-foreground"
      >
        {subtitle}
      </motion.p>
    </div>
  );
}

function waveStyle(index: number, height: number): CSSProperties {
  return {
    "--i": index,
    height: `${height}%`,
    opacity: index % 4 === 0 ? 0.95 : 0.42,
  } as CSSProperties;
}