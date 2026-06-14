import { SignUp } from "@clerk/nextjs";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { displaySerif } from "@/lib/fonts";

const serif = { fontFamily: "var(--font-display-serif)" } as const;

const proofPoints: Array<[string, string]> = [
  ["Voice-first practice", "Run realistic technical interviews without scheduling anyone."],
  ["Evidence scorecards", "Compare CV claims with real answers and per-question coaching."],
  ["Secure onboarding", "Clerk handles identity; Karworks keeps interview data scoped."],
];

// Clerk SignUp re-themed into the editorial light language (paper/ink/terracotta).
const clerkAppearance = {
  variables: {
    colorPrimary: "#BE4A24",
    colorBackground: "#FBFAF4",
    colorInputBackground: "#FFFFFF",
    colorInputText: "#1A1714",
    colorText: "#1A1714",
    colorTextSecondary: "#6F665A",
    colorDanger: "#B4341A",
    borderRadius: "2px",
  },
  elements: {
    rootBox: "w-full",
    card: "w-full bg-transparent border-0 shadow-none p-0 gap-5",
    header: "hidden",
    headerTitle: "hidden",
    headerSubtitle: "hidden",
    main: "gap-5",
    socialButtonsBlockButton:
      "h-11 rounded-[2px] border border-[#1A1714]/20 bg-[#FBFAF4] px-4 shadow-none transition hover:border-[#1A1714]/40 hover:bg-[#EFEBDF]",
    socialButtonsBlockButtonText: "text-sm font-medium text-[#1A1714]",
    socialButtonsProviderIcon: "text-[#1A1714]",
    dividerRow: "my-1",
    dividerLine: "bg-[#1A1714]/15 h-px",
    dividerText:
      "px-3 font-mono text-[10px] uppercase tracking-[0.2em] text-[#1A1714]/45",
    form: "gap-4",
    formField: "gap-2",
    formFieldLabel:
      "font-mono text-[10px] uppercase tracking-[0.18em] text-[#1A1714]/60",
    formFieldInput:
      "h-11 rounded-[2px] border border-[#1A1714]/25 bg-white px-3 text-sm text-[#1A1714] caret-[#BE4A24] placeholder:text-[#1A1714]/35 shadow-none outline-none transition focus:border-[#BE4A24] focus:ring-2 focus:ring-[#BE4A24]/20",
    formFieldInputShowPasswordButton: "text-[#1A1714]/50 hover:text-[#1A1714]",
    formFieldAction:
      "font-mono text-[10px] uppercase tracking-wide text-[#BE4A24] hover:text-[#A23F1F]",
    formFieldHintText: "text-xs leading-5 text-[#6F665A]",
    formButtonPrimary:
      "mt-1 h-11 rounded-[2px] bg-[#1A1714] text-sm font-medium text-[#F4F1E8] shadow-none transition hover:bg-[#BE4A24] focus:ring-2 focus:ring-[#BE4A24]/30",
    footer: "pt-1",
    footerAction: "justify-center gap-1 text-sm text-[#6F665A]",
    footerActionText: "text-[#6F665A]",
    footerActionLink: "font-medium text-[#BE4A24] hover:text-[#A23F1F]",
    identityPreviewText: "text-sm text-[#1A1714]",
    identityPreviewEditButton: "text-[#BE4A24] hover:text-[#A23F1F]",
    alternativeMethodsBlockButton:
      "h-11 rounded-[2px] border border-[#1A1714]/20 bg-[#FBFAF4] text-[#1A1714] hover:bg-[#EFEBDF]",
    alternativeMethodsBlockButtonText: "text-sm font-medium text-[#1A1714]",
    otpCodeFieldInput:
      "h-12 rounded-[2px] border border-[#1A1714]/25 bg-white text-[#1A1714] focus:border-[#BE4A24] focus:ring-2 focus:ring-[#BE4A24]/20",
    formResendCodeLink: "font-medium text-[#BE4A24] hover:text-[#A23F1F]",
    formFieldErrorText: "text-[#B4341A]",
    alert: "rounded-[2px] border border-[#BE4A24]/30 bg-[#BE4A24]/8",
    alertText: "text-sm text-[#9A3A1C]",
  },
} as const;

export default async function SignUpPage() {
  // An active session can't register again (Clerk single-session errors) —
  // route authenticated visitors to their role's home instead.
  const { userId } = await auth();
  if (userId) redirect("/auth/redirect");

  return (
    <main
      className={`min-h-screen bg-[#F4F1E8] text-[#1A1714] antialiased ${displaySerif.variable}`}
      style={{ colorScheme: "light" }}
    >
      <div className="grid min-h-screen lg:grid-cols-[1.05fr_0.95fr]">
        {/* Editorial column */}
        <section className="flex min-h-[40vh] flex-col justify-between px-6 py-8 sm:px-10 lg:min-h-screen lg:px-14 lg:py-12">
          <header className="flex items-center justify-between">
            <Link
              href="/"
              className="font-mono text-[13px] font-semibold uppercase tracking-[0.32em] transition-colors hover:text-[#BE4A24]"
            >
              Karworks
            </Link>
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#1A1714]/45">
              Create account
            </span>
          </header>

          <div className="max-w-xl py-14">
            <p className="font-mono text-[11px] uppercase tracking-[0.26em] text-[#BE4A24]">
              Free candidate onboarding
            </p>
            <h1
              style={serif}
              className="mt-6 text-[clamp(2.6rem,6vw,4.4rem)] font-normal leading-[0.98] tracking-[-0.01em]"
            >
              Interview with
              <br />
              <em className="italic text-[#BE4A24]">signal.</em>
            </h1>
            <p className="mt-6 max-w-md text-[1.02rem] leading-7 text-[#3A332C]">
              Create your account, pick your role, upload a CV, and run an AI
              technical interview calibrated to the job you actually want.
            </p>
            <ul className="mt-9 max-w-md divide-y divide-[#1A1714]/12 border-y border-[#1A1714]/12">
              {proofPoints.map(([label, text]) => (
                <li key={label} className="flex gap-4 py-3.5">
                  <span className="font-mono text-[11px] text-[#BE4A24]" aria-hidden>
                    ✳
                  </span>
                  <div>
                    <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#1A1714]">
                      {label}
                    </p>
                    <p className="mt-1 text-sm leading-5 text-[#3A332C]">{text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <footer className="flex flex-col gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[#1A1714]/50 sm:flex-row sm:items-center sm:justify-between">
            <span>© 2026 Karworks</span>
            <span className="inline-flex items-center gap-1.5 text-[#BE4A24]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#BE4A24]" />
              All systems operational
            </span>
          </footer>
        </section>

        {/* Form column */}
        <section className="flex items-center justify-center border-t border-[#1A1714]/12 bg-[#EFEBDF] px-6 py-12 sm:px-10 lg:border-l lg:border-t-0">
          <div className="w-full max-w-[420px]">
            <div className="mb-6 flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.14em]">
              <span className="text-[#1A1714]/55">Have an account?</span>
              <Link
                href="/sign-in"
                className="text-[#BE4A24] transition-colors hover:text-[#A23F1F]"
              >
                Sign in →
              </Link>
            </div>

            <div className="border border-[#1A1714] bg-[#FBFAF4] p-6 sm:p-7">
              <div className="pb-6">
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#1A1714]/50">
                  Get started
                </p>
                <h2
                  style={serif}
                  className="mt-2 text-[1.9rem] font-normal leading-tight tracking-tight"
                >
                  Create your workspace
                </h2>
              </div>

              <SignUp
                forceRedirectUrl="/onboarding"
                fallbackRedirectUrl="/onboarding"
                appearance={clerkAppearance}
              />

              <p className="mt-6 border-t border-[#1A1714]/12 pt-4 text-xs leading-5 text-[#6F665A]">
                By continuing you agree to the{" "}
                <Link
                  href="/legal/terms"
                  className="text-[#BE4A24] underline underline-offset-2 hover:text-[#A23F1F]"
                >
                  Terms
                </Link>
                ,{" "}
                <Link
                  href="/legal/privacy"
                  className="text-[#BE4A24] underline underline-offset-2 hover:text-[#A23F1F]"
                >
                  Privacy Policy
                </Link>
                , and{" "}
                <Link
                  href="/legal/ai-disclosure"
                  className="text-[#BE4A24] underline underline-offset-2 hover:text-[#A23F1F]"
                >
                  AI disclosure
                </Link>
                .
              </p>
            </div>

            <p className="mt-5 text-center font-mono text-[10px] uppercase tracking-[0.14em] text-[#1A1714]/45">
              Authentication via Clerk · 256-bit TLS
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
