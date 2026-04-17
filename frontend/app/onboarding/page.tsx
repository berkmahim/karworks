"use client";

import { useTransition } from "react";
import { BrainCircuit, Briefcase, UserCheck } from "lucide-react";
import { setUserRole } from "@/app/actions/onboarding";

export default function OnboardingPage() {
  const [isPending, startTransition] = useTransition();

  const handleSelect = (role: "CANDIDATE" | "RECRUITER") => {
    startTransition(async () => {
      await setUserRole(role);
    });
  };

  return (
    <main className="min-h-screen bg-background flex flex-col items-center justify-center px-4">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage: "radial-gradient(circle, currentColor 1px, transparent 1px)",
          backgroundSize: "32px 32px",
        }}
      />

      <div className="relative z-10 flex flex-col items-center gap-10 w-full max-w-2xl">
        {/* Header */}
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="flex items-center justify-center w-12 h-12 rounded-xl bg-primary/10 border border-primary/20">
            <BrainCircuit className="w-6 h-6 text-primary" />
          </div>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground">
            Welcome to AI Interview
          </h1>
          <p className="text-muted-foreground text-base max-w-sm">
            Tell us how you&apos;ll be using the platform. You can&apos;t change this later.
          </p>
        </div>

        {/* Role cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full">
          <button
            onClick={() => handleSelect("CANDIDATE")}
            disabled={isPending}
            className="group relative flex flex-col items-start gap-4 rounded-2xl border border-border bg-card/60 p-7 text-left transition-all duration-200 hover:border-primary/60 hover:bg-card hover:shadow-lg hover:shadow-primary/5 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <div className="flex items-center justify-center w-11 h-11 rounded-xl bg-primary/10 border border-primary/20 group-hover:bg-primary/15 transition-colors">
              <UserCheck className="w-5 h-5 text-primary" />
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-foreground font-semibold text-lg">
                I&apos;m a Candidate
              </span>
              <span className="text-muted-foreground text-sm leading-relaxed">
                Practice AI-powered interviews, get real-time feedback, and
                sharpen your skills for your next role.
              </span>
            </div>
            <span className="mt-auto text-xs font-medium text-primary group-hover:text-primary/80 transition-colors">
              Practice Interviews &rarr;
            </span>
          </button>

          <button
            onClick={() => handleSelect("RECRUITER")}
            disabled={isPending}
            className="group relative flex flex-col items-start gap-4 rounded-2xl border border-border bg-card/60 p-7 text-left transition-all duration-200 hover:border-violet-500/60 hover:bg-card hover:shadow-lg hover:shadow-violet-500/5 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
          >
            <div className="flex items-center justify-center w-11 h-11 rounded-xl bg-violet-500/10 border border-violet-500/20 group-hover:bg-violet-500/15 transition-colors">
              <Briefcase className="w-5 h-5 text-violet-500" />
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-foreground font-semibold text-lg">
                I&apos;m a Recruiter
              </span>
              <span className="text-muted-foreground text-sm leading-relaxed">
                Post roles, let the AI screen candidates autonomously, and
                review ranked scorecards at your pace.
              </span>
            </div>
            <span className="mt-auto text-xs font-medium text-violet-500 group-hover:text-violet-500/80 transition-colors">
              Find Talent &rarr;
            </span>
          </button>
        </div>

        {isPending && (
          <p className="text-muted-foreground text-sm animate-pulse">
            Setting up your account...
          </p>
        )}
      </div>
    </main>
  );
}
