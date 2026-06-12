import { SignUp } from "@clerk/nextjs";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import {
  BarChart3,
  BrainCircuit,
  CheckCircle2,
  LockKeyhole,
  Mic,
  ShieldCheck,
  ListChecks,
} from "lucide-react";
const proofPoints = [
  {
    icon: Mic,
    label: "Voice-first practice",
    text: "Run realistic technical interviews without scheduling anyone.",
  },
  {
    icon: BarChart3,
    label: "Evidence scorecards",
    text: "Compare CV claims with real answers and per-question coaching.",
  },
  {
    icon: ShieldCheck,
    label: "Secure onboarding",
    text: "Clerk handles identity while Karworks keeps interview data scoped.",
  },
];
export default async function SignUpPage() {
  // An active session can't register again (Clerk single-session errors) —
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
            <div
              className="absolute inset-0 opacity-[0.045]"
              style={{
                backgroundImage:
                  "linear-gradient(to right, rgb(255 255 255 / 0.42) 1px, transparent 1px), linear-gradient(to bottom, rgb(255 255 255 / 0.42) 1px, transparent 1px)",
                backgroundSize: "72px 72px",
              }}
            />{" "}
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
              Candidate workspace{" "}
            </div>{" "}
          </header>{" "}
          <div className="relative z-10 flex flex-1 flex-col justify-center py-16 lg:py-20">
            {" "}
            <div className="max-w-3xl">
              {" "}
              <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-zinc-300">
                {" "}
                <ListChecks className="h-3.5 w-3.5 text-emerald-300" /> Free
                candidate onboarding{" "}
              </div>{" "}
              <h1 className="max-w-2xl text-5xl font-semibold leading-[0.96] tracking-tight text-white sm:text-6xl lg:text-7xl">
                {" "}
                Create your account and interview with{" "}
                <span className="text-emerald-300">signal.</span>{" "}
              </h1>{" "}
              <p className="mt-7 max-w-xl text-base leading-7 text-zinc-400 sm:text-lg">
                {" "}
                Start with Clerk, pick your role, upload your CV, and run an AI
                technical interview calibrated to your target job.{" "}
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
              <span className="text-zinc-500">
                Already have an account?
              </span>{" "}
              <Link
                href="/sign-in"
                className="rounded-md px-2 py-1 text-sm font-medium text-emerald-300 hover:bg-emerald-400/10 hover:text-emerald-200"
              >
                {" "}
                Sign in{" "}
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
                  Create your workspace{" "}
                </h2>{" "}
                <p className="mt-2 text-sm leading-6 text-zinc-400">
                  {" "}
                  Use Google, LinkedIn, or email. You will choose candidate or
                  recruiter mode on the next step.{" "}
                </p>{" "}
              </div>{" "}
              <SignUp
                forceRedirectUrl="/onboarding"
                fallbackRedirectUrl="/onboarding"
                appearance={{
                  variables: {
                    colorPrimary: "#34d399",
                    colorBackground: "#18181b",
                    colorInputBackground: "#09090b",
                    colorInputText: "#f4f4f5",
                    colorText: "#fafafa",
                    colorTextSecondary: "#a1a1aa",
                    borderRadius: "0.75rem",
                  },
                  elements: {
                    rootBox: "w-full shadow-none",
                    card: "w-full bg-transparent border-0 shadow-none p-0 gap-5",
                    header: "hidden",
                    headerTitle: "hidden",
                    headerSubtitle: "hidden",
                    main: "gap-5",
                    socialButtonsBlockButton:
                      "h-11 rounded-sm border border-white/10 bg-white/[0.04] px-4 text-zinc-100 shadow-none transition hover:border-white/20 hover:bg-white/[0.08] hover:text-white",
                    socialButtonsBlockButtonText:
                      "text-sm font-medium text-zinc-100",
                    socialButtonsProviderIcon: "text-zinc-100",
                    dividerRow: "my-1",
                    dividerLine: "bg-white/10 h-px",
                    dividerText: "px-3 text-xs font-medium text-zinc-400",
                    form: "gap-4",
                    formField: "gap-2",
                    formFieldLabel: "text-xs font-medium text-zinc-300",
                    formFieldInput:
                      "h-11 rounded-sm border border-white/10 bg-zinc-950/80 px-3 text-sm text-zinc-50 caret-emerald-300 placeholder:text-zinc-500 shadow-none outline-none transition focus:border-emerald-300/50 focus:ring-2 focus:ring-emerald-400/20",
                    formFieldInputShowPasswordButton:
                      "text-zinc-400 hover:text-zinc-100",
                    formFieldAction:
                      "text-xs font-medium text-emerald-300 hover:text-emerald-200",
                    formFieldHintText: "text-xs leading-5 text-zinc-400",
                    formButtonPrimary:
                      "mt-1 h-11 rounded-sm bg-emerald-400 text-sm font-semibold text-zinc-950 shadow-none transition hover:bg-emerald-300 focus:ring-2 focus:ring-emerald-400/30",
                    footer: "pt-1",
                    footerAction: "justify-center gap-1 text-sm text-zinc-400",
                    footerActionText: "text-zinc-400",
                    footerActionLink:
                      "font-medium text-emerald-300 hover:text-emerald-200",
                    identityPreviewText: "text-sm text-zinc-200",
                    identityPreviewEditButton:
                      "text-emerald-300 hover:text-emerald-200",
                    alternativeMethodsBlockButton:
                      "h-11 rounded-sm border border-white/10 bg-white/[0.04] text-zinc-100 hover:bg-white/[0.08]",
                    alternativeMethodsBlockButtonText:
                      "text-sm font-medium text-zinc-100",
                    otpCodeFieldInput:
                      "h-12 rounded-sm border border-white/10 bg-zinc-950/80 text-zinc-50 focus:border-emerald-300/50 focus:ring-2 focus:ring-emerald-400/20",
                    formResendCodeLink:
                      "font-medium text-emerald-300 hover:text-emerald-200",
                    formFieldErrorText: "text-red-300",
                    alert:
                      "rounded-sm border border-red-400/20 bg-red-400/10 text-red-100",
                    alertText: "text-sm text-red-100",
                  },
                }}
              />{" "}
              <div className="mt-5 rounded-sm border border-white/10 bg-black/20 p-3">
                {" "}
                <div className="flex items-start gap-2 text-xs leading-5 text-zinc-400">
                  {" "}
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-300" />{" "}
                  <span>
                    {" "}
                    By continuing you agree to the{" "}
                    <Link
                      href="/legal/terms"
                      className="text-emerald-300 hover:text-emerald-200"
                    >
                      Terms of Service
                    </Link>{" "}
                    and{" "}
                    <Link
                      href="/legal/privacy"
                      className="text-emerald-300 hover:text-emerald-200"
                    >
                      Privacy Policy
                    </Link>
                    , including the{" "}
                    <Link
                      href="/legal/ai-disclosure"
                      className="text-emerald-300 hover:text-emerald-200"
                    >
                      AI disclosure
                    </Link>
                    .{" "}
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
