import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import {
  BarChart3,
  BrainCircuit,
  CheckCircle2,
  LockKeyhole,
  Mic,
  ShieldCheck,
  ListChecks,
} from "lucide-react";
import { PasswordSignInForm } from "@/components/auth/password-sign-in-form";
const proofPoints = [
  {
    icon: Mic,
    label: "Resume interviews",
    text: "Return to pending voice, HR, technical, or coding sessions.",
  },
  {
    icon: BarChart3,
    label: "Track progress",
    text: "Review scorecards, skill radar, CV analysis, and career reports.",
  },
  {
    icon: ShieldCheck,
    label: "Protected workspace",
    text: "Clerk verifies identity before any candidate data is loaded.",
  },
];
export default async function SignInPage() {
  // An active session can't sign in again (Clerk single-session errors) —
  // route authenticated visitors to their role's home instead.
  const { userId } = await auth();
  if (userId) redirect("/auth/redirect");
  return (
    <main className="min-h-screen overflow-hidden bg-zinc-950 text-zinc-50">
      {" "}
      <div className="grid min-h-screen lg:grid-cols-[1.08fr_0.92fr]">
        {" "}
        <section className="relative flex min-h-[52vh] flex-col px-6 py-7 sm:px-10 lg:min-h-screen lg:px-14">
          {" "}
          <div className="pointer-events-none absolute inset-0">
            {" "}
            <div className="absolute inset-y-0 right-0 w-px via-white/10 " />{" "}
            <div className="absolute inset-0 kw-grid-bg opacity-80" />{" "}
          </div>{" "}
          <header className="relative z-10 flex items-center justify-between">
            {" "}
            <Link href="/" className="flex items-center gap-3">
              {" "}
              <div className="flex h-9 w-9 items-center justify-center rounded-md border border-white/10 bg-white/[0.06] text-emerald-300 ">
                {" "}
                <BrainCircuit className="h-5 w-5" />{" "}
              </div>{" "}
              <span className="text-base font-semibold tracking-tight">
                {" "}
                karworks{" "}
              </span>{" "}
            </Link>{" "}
            <div className="hidden rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-1 text-xs font-medium text-emerald-200 sm:block">
              {" "}
              Secure workspace{" "}
            </div>{" "}
          </header>{" "}
          <div className="relative z-10 flex flex-1 flex-col justify-center py-16 lg:py-20">
            {" "}
            <div className="max-w-3xl">
              {" "}
              <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-zinc-300">
                {" "}
                <ListChecks className="h-3.5 w-3.5 text-emerald-300" />{" "}
                Evidence-led interview workspace{" "}
              </div>{" "}
              <h1 className="max-w-2xl text-5xl font-semibold leading-[0.96] tracking-tight text-white sm:text-6xl lg:text-7xl">
                {" "}
                Sign in and keep building{" "}
                <span className="text-emerald-300">signal.</span>{" "}
              </h1>{" "}
              <p className="mt-7 max-w-xl text-base leading-7 text-zinc-400 sm:text-lg">
                {" "}
                Continue your AI interview practice, review evaluation history,
                and keep your candidate profile calibrated to the roles you
                want.{" "}
              </p>{" "}
              <div className="mt-9 grid gap-3 sm:grid-cols-3">
                {" "}
                {proofPoints.map((point) => (
                  <div
                    key={point.label}
                    className="rounded-sm border border-white/10 bg-white/[0.035] p-4"
                  >
                    {" "}
                    <point.icon className="h-4 w-4 text-emerald-300" />{" "}
                    <div className="mt-3 text-sm font-medium text-white">
                      {" "}
                      {point.label}{" "}
                    </div>{" "}
                    <p className="mt-1 text-xs leading-5 text-zinc-500">
                      {" "}
                      {point.text}{" "}
                    </p>{" "}
                  </div>
                ))}{" "}
              </div>{" "}
            </div>{" "}
          </div>{" "}
          <footer className="relative z-10 flex flex-col gap-3 border-t border-white/10 pt-5 text-xs text-zinc-500 sm:flex-row sm:items-center sm:justify-between">
            {" "}
            <span>© 2026 Karworks Labs</span>{" "}
            <span className="inline-flex items-center gap-1.5 text-emerald-300">
              {" "}
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> All
              systems operational{" "}
            </span>{" "}
          </footer>{" "}
        </section>{" "}
        <section className="flex items-center justify-center border-t border-white/10 bg-zinc-950 px-6 py-10 sm:px-10 lg:border-l lg:border-t-0">
          {" "}
          <div className="w-full max-w-[430px]">
            {" "}
            <div className="mb-5 flex items-center justify-between text-sm">
              {" "}
              <span className="text-zinc-500">New to Karworks?</span>{" "}
              <Link
                href="/sign-up"
                className="rounded-md px-2 py-1 text-sm font-medium text-emerald-300 hover:bg-emerald-400/10 hover:text-emerald-200"
              >
                {" "}
                Create account{" "}
              </Link>{" "}
            </div>{" "}
            <div className="kw-auth-card rounded-sm border border-white/10 bg-zinc-900/80 p-5 ">
              {" "}
              <div className="pb-5">
                {" "}
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-sm border border-white/10 bg-white/[0.05] text-emerald-300">
                  {" "}
                  <LockKeyhole className="h-5 w-5" />{" "}
                </div>{" "}
                <h2 className="text-2xl font-semibold tracking-tight text-white">
                  {" "}
                  Sign in to your workspace{" "}
                </h2>{" "}
                <p className="mt-2 text-sm leading-6 text-zinc-400">
                  {" "}
                  Use the identity provider connected to your account. Karworks
                  never sees your password.{" "}
                </p>{" "}
              </div>{" "}
              <PasswordSignInForm />{" "}
              <div className="mt-5 rounded-sm border border-white/10 bg-black/20 p-3">
                {" "}
                <div className="flex items-start gap-2 text-xs leading-5 text-zinc-400">
                  {" "}
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-300" />{" "}
                  <span>
                    {" "}
                    Authentication is handled by Clerk over TLS. Candidate data
                    stays inside protected application routes.{" "}
                  </span>{" "}
                </div>{" "}
              </div>{" "}
            </div>{" "}
            <div className="mt-5 flex items-center justify-center gap-2 text-xs text-zinc-500">
              {" "}
              <ShieldCheck className="h-4 w-4 text-emerald-300" />{" "}
              Authentication via Clerk · 256-bit TLS · device trusted{" "}
            </div>{" "}
          </div>{" "}
        </section>{" "}
      </div>{" "}
    </main>
  );
}
