import Link from "next/link";
import { Button } from "@/components/ui/button";
import { BrainCircuit, ArrowRight } from "lucide-react";

/**
 * Landing page — visible to unauthenticated visitors.
 * Signed-in users land here first and are directed to /dashboard or /recruiter.
 */
export default function LandingPage() {
  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center bg-background px-4">
      {/* Dot-grid backdrop */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.04]"
        style={{
          backgroundImage: "radial-gradient(hsl(var(--foreground)/1) 1px, transparent 1px)",
          backgroundSize: "28px 28px",
        }}
      />

      <div className="relative z-10 flex max-w-2xl flex-col items-center gap-8 text-center">
        {/* Badge */}
        <div className="flex items-center gap-2 rounded-full border border-border bg-muted/50 px-3 py-1 text-xs font-medium text-muted-foreground">
          <BrainCircuit className="h-3.5 w-3.5" />
          AI-Powered Technical Interviews
        </div>

        {/* Headline */}
        <h1 className="text-4xl font-semibold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
          Interview smarter.{" "}
          <span className="text-muted-foreground">Hire faster.</span>
        </h1>

        <p className="max-w-lg text-base text-muted-foreground sm:text-lg">
          Zero-latency AI technical interviews for candidates. Objective,
          scored talent discovery for recruiters.
        </p>

        {/* CTA buttons */}
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button asChild size="lg" className="gap-2">
            <Link href="/sign-up">
              Get started free
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline" className="gap-2">
            <Link href="/sign-in">Sign in</Link>
          </Button>
        </div>

        {/* Divider */}
        <div className="mt-4 flex w-full items-center gap-4 text-xs text-muted-foreground">
          <div className="h-px flex-1 bg-border" />
          <span>B2C for candidates · B2B for recruiters</span>
          <div className="h-px flex-1 bg-border" />
        </div>
      </div>
    </main>
  );
}
