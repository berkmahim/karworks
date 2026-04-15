"use client";

import { useTransition } from "react";
import { BrainCircuit, Briefcase, UserCheck } from "lucide-react";
import { setUserRole } from "@/app/actions/onboarding";

/**
 * OnboardingPage is shown once to every new user immediately after they
 * authenticate. Returning users who already have a role are redirected by
 * OnboardingLayout before this page renders.
 *
 * The two role cards call the `setUserRole` Server Action which writes to
 * Clerk publicMetadata and syncs the role to the platform DB, then redirects
 * to the appropriate dashboard.
 */
export default function OnboardingPage() {
  const [isPending, startTransition] = useTransition();

  const handleSelect = (role: "CANDIDATE" | "RECRUITER") => {
    startTransition(async () => {
      await setUserRole(role);
    });
  };

  return (
    <main className="min-h-screen bg-black flex flex-col items-center justify-center px-4">
      {/* Subtle dot grid */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.04]"
        style={{
          backgroundImage:
            "radial-gradient(circle, hsl(var(--foreground)/1) 1px, transparent 1px)",
          backgroundSize: "32px 32px",
        }}
      />

      <div className="relative z-10 flex flex-col items-center gap-10 w-full max-w-2xl">
        {/* Header */}
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="flex items-center justify-center w-12 h-12 rounded-xl bg-zinc-900 border border-zinc-800">
            <BrainCircuit className="w-6 h-6 text-blue-400" />
          </div>
          <h1 className="text-3xl font-semibold tracking-tight text-white">
            Welcome to AI Interview
          </h1>
          <p className="text-zinc-400 text-base max-w-sm">
            Tell us how you&apos;ll be using the platform. You can&apos;t change this later.
          </p>
        </div>

        {/* Role cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full">
          {/* Candidate card */}
          <button
            onClick={() => handleSelect("CANDIDATE")}
            disabled={isPending}
            className="group relative flex flex-col items-start gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-7 text-left transition-all duration-200 hover:border-blue-500/60 hover:bg-zinc-900 hover:shadow-[0_0_30px_rgba(59,130,246,0.08)] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <div className="flex items-center justify-center w-11 h-11 rounded-xl bg-blue-500/10 border border-blue-500/20 group-hover:bg-blue-500/20 transition-colors">
              <UserCheck className="w-5 h-5 text-blue-400" />
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-white font-semibold text-lg">
                I&apos;m a Candidate
              </span>
              <span className="text-zinc-400 text-sm leading-relaxed">
                Practice AI-powered interviews, get real-time feedback, and
                sharpen your skills for your next role.
              </span>
            </div>
            <span className="mt-auto text-xs font-medium text-blue-400 group-hover:text-blue-300 transition-colors">
              Practice Interviews →
            </span>
          </button>

          {/* Recruiter card */}
          <button
            onClick={() => handleSelect("RECRUITER")}
            disabled={isPending}
            className="group relative flex flex-col items-start gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-7 text-left transition-all duration-200 hover:border-violet-500/60 hover:bg-zinc-900 hover:shadow-[0_0_30px_rgba(139,92,246,0.08)] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
          >
            <div className="flex items-center justify-center w-11 h-11 rounded-xl bg-violet-500/10 border border-violet-500/20 group-hover:bg-violet-500/20 transition-colors">
              <Briefcase className="w-5 h-5 text-violet-400" />
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-white font-semibold text-lg">
                I&apos;m a Recruiter
              </span>
              <span className="text-zinc-400 text-sm leading-relaxed">
                Post roles, let the AI screen candidates autonomously, and
                review ranked scorecards at your pace.
              </span>
            </div>
            <span className="mt-auto text-xs font-medium text-violet-400 group-hover:text-violet-300 transition-colors">
              Find Talent →
            </span>
          </button>
        </div>

        {/* Loading state */}
        {isPending && (
          <p className="text-zinc-500 text-sm animate-pulse">
            Setting up your account…
          </p>
        )}
      </div>
    </main>
  );
}
