import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { displaySerif } from "@/lib/fonts";
import { PasswordSignInForm } from "@/components/auth/password-sign-in-form";

const serif = { fontFamily: "var(--font-display-serif)" } as const;

const proofPoints: Array<[string, string]> = [
  ["Resume interviews", "Return to pending voice, HR, technical, or coding sessions."],
  ["Track progress", "Scorecards, skill radar, CV analysis, and career reports."],
  ["Protected workspace", "Clerk verifies identity before any data is loaded."],
];

export default async function SignInPage() {
  // An active session can't sign in again (Clerk single-session errors) —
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
        <section className="flex min-h-[44vh] flex-col justify-between px-6 py-8 sm:px-10 lg:min-h-screen lg:px-14 lg:py-12">
          <header className="flex items-center justify-between">
            <Link
              href="/"
              className="font-mono text-[13px] font-semibold uppercase tracking-[0.32em] transition-colors hover:text-[#BE4A24]"
            >
              Karworks
            </Link>
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#1A1714]/45">
              Sign in
            </span>
          </header>

          <div className="max-w-xl py-14">
            <p className="font-mono text-[11px] uppercase tracking-[0.26em] text-[#BE4A24]">
              Evidence-led interview workspace
            </p>
            <h1
              style={serif}
              className="mt-6 text-[clamp(2.6rem,6vw,4.4rem)] font-normal leading-[0.98] tracking-[-0.01em]"
            >
              Pick up where you
              <br />
              left <em className="italic text-[#BE4A24]">off.</em>
            </h1>
            <p className="mt-6 max-w-md text-[1.02rem] leading-7 text-[#3A332C]">
              Continue your AI interview practice, review your evaluation
              history, and keep your candidate profile calibrated to the roles
              you want.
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
              <span className="text-[#1A1714]/55">New here?</span>
              <Link
                href="/sign-up"
                className="text-[#BE4A24] transition-colors hover:text-[#A23F1F]"
              >
                Create account →
              </Link>
            </div>

            <div className="border border-[#1A1714] bg-[#FBFAF4] p-6 sm:p-7">
              <div className="pb-6">
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#1A1714]/50">
                  Welcome back
                </p>
                <h2
                  style={serif}
                  className="mt-2 text-[1.9rem] font-normal leading-tight tracking-tight"
                >
                  Sign in to your workspace
                </h2>
              </div>

              <PasswordSignInForm />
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
