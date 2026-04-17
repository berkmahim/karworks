"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  BrainCircuit,
  ArrowRight,
  Mic,
  BarChart3,
  Shield,
  Zap,
  Globe,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { TopNav } from "@/components/layout/top-nav";

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.1, duration: 0.5, ease: "easeOut" as const },
  }),
};

const features = [
  {
    icon: Mic,
    title: "Voice-First AI Interview",
    description:
      "Real-time conversational AI — no typing, no awkward pauses. Just speak naturally while the AI adapts.",
  },
  {
    icon: BarChart3,
    title: "Deep Evaluation Scorecard",
    description:
      "CV cross-referenced against your live performance. See strengths, gaps, and hidden signals.",
  },
  {
    icon: Shield,
    title: "Privacy by Design",
    description:
      "Your data stays yours. Interviews are evaluated, not stored. No recordings leave the session.",
  },
  {
    icon: Zap,
    title: "Instant Feedback",
    description:
      "Get a detailed scorecard within seconds of finishing your interview. No waiting for human reviewers.",
  },
  {
    icon: Globe,
    title: "Multi-Language Support",
    description:
      "Interview in English, Turkish, German, French, or Spanish. The AI adapts to your preferred language.",
  },
  {
    icon: Users,
    title: "Talent Pool for Recruiters",
    description:
      "Browse AI-vetted candidates scored on real performance, not just what they wrote on their CV.",
  },
];

export default function LandingPage() {
  return (
    <div className="relative min-h-screen bg-background overflow-hidden">
      <TopNav />

      {/* ── Decorative background ── */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {/* Large glow orb */}
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 h-[600px] w-[600px] rounded-full bg-primary/8 blur-[120px] animate-glow-pulse" />
        {/* Secondary orb */}
        <div className="absolute top-1/3 -right-40 h-[400px] w-[400px] rounded-full bg-chart-3/6 blur-[100px] animate-glow-pulse" style={{ animationDelay: "1.5s" }} />
        {/* Grid pattern */}
        <div
          className="absolute inset-0 opacity-[0.03] dark:opacity-[0.04]"
          style={{
            backgroundImage:
              "linear-gradient(to right, currentColor 1px, transparent 1px), linear-gradient(to bottom, currentColor 1px, transparent 1px)",
            backgroundSize: "60px 60px",
          }}
        />
      </div>

      {/* ── Floating shapes ── */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute top-32 left-[10%] h-3 w-3 rounded-full bg-primary/30 animate-float" />
        <div className="absolute top-48 right-[15%] h-2 w-2 rounded-full bg-chart-3/30 animate-float-delay" />
        <div className="absolute top-[60%] left-[20%] h-4 w-4 rounded-full bg-primary/20 animate-float-slow" />
        <div className="absolute top-[40%] right-[25%] h-2.5 w-2.5 rounded-full bg-chart-5/25 animate-float" style={{ animationDelay: "3s" }} />
      </div>

      {/* ── Hero ── */}
      <section className="relative z-10 flex flex-col items-center px-4 pt-24 pb-20 sm:pt-32 sm:pb-28">
        <motion.div
          className="flex max-w-3xl flex-col items-center gap-8 text-center"
          initial="hidden"
          animate="visible"
          variants={{ visible: { transition: { staggerChildren: 0.1 } } }}
        >
          {/* Badge */}
          <motion.div
            variants={fadeUp}
            custom={0}
            className="flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-4 py-1.5 text-xs font-semibold text-primary"
          >
            <BrainCircuit className="h-3.5 w-3.5" />
            AI-Powered Technical Interviews
          </motion.div>

          {/* Headline */}
          <motion.h1
            variants={fadeUp}
            custom={1}
            className="text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl"
          >
            Interview smarter.{" "}
            <span className="gradient-text">Hire faster.</span>
          </motion.h1>

          {/* Subtitle */}
          <motion.p
            variants={fadeUp}
            custom={2}
            className="max-w-lg text-base text-muted-foreground sm:text-lg leading-relaxed"
          >
            Zero-latency voice AI interviews for candidates. Objective, scored talent
            discovery for recruiters. No scheduling. No bias.
          </motion.p>

          {/* CTA buttons */}
          <motion.div variants={fadeUp} custom={3} className="flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg" className="gap-2 px-6 text-base h-11 shadow-lg shadow-primary/20">
              <Link href="/sign-up">
                Get started free
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="gap-2 px-6 text-base h-11">
              <Link href="/sign-in">Sign in</Link>
            </Button>
          </motion.div>

          {/* Social proof line */}
          <motion.div
            variants={fadeUp}
            custom={4}
            className="mt-2 flex items-center gap-3 text-xs text-muted-foreground"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Free for candidates — no credit card required
          </motion.div>
        </motion.div>
      </section>

      {/* ── Preview mock ── */}
      <section className="relative z-10 mx-auto max-w-5xl px-4 pb-20">
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className="relative rounded-2xl border border-border/60 bg-card/80 p-1.5 shadow-2xl shadow-primary/5 glass overflow-hidden"
        >
          {/* Fake browser chrome */}
          <div className="flex items-center gap-2 px-4 py-3 border-b border-border/40">
            <div className="flex gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-red-400/60" />
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400/60" />
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/60" />
            </div>
            <div className="flex-1 flex justify-center">
              <div className="rounded-md bg-muted/50 px-8 py-1 text-[10px] text-muted-foreground font-mono">
                ai-interview.app/interview/session
              </div>
            </div>
          </div>
          {/* Mock interview UI */}
          <div className="p-8 sm:p-12 flex flex-col items-center gap-6 bg-gradient-to-b from-background/50 to-background/80">
            <div className="relative">
              <div className="h-24 w-24 rounded-full bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center">
                <div className="h-16 w-16 rounded-full bg-gradient-to-br from-primary/40 to-primary/10 flex items-center justify-center animate-pulse">
                  <BrainCircuit className="h-8 w-8 text-primary" />
                </div>
              </div>
              <div className="absolute -bottom-1 -right-1 h-5 w-5 rounded-full bg-emerald-500 border-2 border-background flex items-center justify-center">
                <Mic className="h-2.5 w-2.5 text-white" />
              </div>
            </div>
            <div className="text-center">
              <p className="text-sm font-medium text-foreground">AI Interviewer is listening...</p>
              <p className="text-xs text-muted-foreground mt-1">Tell me about your experience with distributed systems</p>
            </div>
            {/* Fake waveform */}
            <div className="flex items-end gap-1 h-8">
              {[0.4, 0.7, 1, 0.8, 0.5, 0.9, 0.6, 0.3, 0.7, 1, 0.5, 0.8, 0.4, 0.6, 0.9].map(
                (h, i) => (
                  <div
                    key={i}
                    className="w-1 rounded-full bg-primary/40"
                    style={{
                      height: `${h * 32}px`,
                      animation: `float ${1.5 + (i % 3) * 0.3}s ease-in-out ${i * 0.1}s infinite`,
                    }}
                  />
                ),
              )}
            </div>
          </div>
        </motion.div>
      </section>

      {/* ── Features grid ── */}
      <section className="relative z-10 mx-auto max-w-6xl px-4 pb-24">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-60px" }}
          transition={{ duration: 0.5 }}
          className="text-center mb-12"
        >
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Everything you need to{" "}
            <span className="gradient-text">ace your next interview</span>
          </h2>
          <p className="mt-3 text-muted-foreground max-w-xl mx-auto">
            A complete interview preparation platform powered by conversational AI and deep evaluation.
          </p>
        </motion.div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feature, i) => (
            <motion.div
              key={feature.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ delay: i * 0.08, duration: 0.4 }}
            >
              <Card className="h-full bg-card/60 border-border/50 hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5 transition-all duration-300 group">
                <CardContent className="pt-6 flex flex-col gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary group-hover:bg-primary/15 transition-colors">
                    <feature.icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-sm font-semibold text-foreground">{feature.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {feature.description}
                  </p>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ── CTA banner ── */}
      <section className="relative z-10 mx-auto max-w-5xl px-4 pb-24">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-r from-primary/5 via-primary/10 to-primary/5 p-8 sm:p-12 text-center"
        >
          <div className="absolute inset-0 bg-grid-pattern opacity-[0.02]" />
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Ready to practise?
          </h2>
          <p className="mt-3 text-muted-foreground max-w-md mx-auto">
            Start a free AI interview in under 30 seconds. No scheduling, no waiting,
            no awkward small talk.
          </p>
          <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Button asChild size="lg" className="gap-2 px-6 h-11 shadow-lg shadow-primary/20">
              <Link href="/sign-up">
                Start your first interview
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </motion.div>
      </section>

      {/* ── Footer ── */}
      <footer className="relative z-10 border-t border-border/40 py-8">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <BrainCircuit className="h-4 w-4 text-primary" />
            <span>AI Interview Platform</span>
          </div>
          <p className="text-xs text-muted-foreground">
            B2C for candidates &middot; B2B for recruiters
          </p>
        </div>
      </footer>
    </div>
  );
}
