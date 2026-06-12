import Link from "next/link";
import { BrainCircuit } from "lucide-react";

/**
 * Shared shell for the public legal pages (/legal/*). Unauthenticated by
 * design — privacy/terms must be reachable before sign-up.
 */
export default function LegalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6">
        <header className="flex items-center justify-between border-b border-border pb-6">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-sm border border-border bg-muted text-primary">
              <BrainCircuit className="h-5 w-5" />
            </div>
            <span className="text-base font-semibold tracking-tight">
              karworks
            </span>
          </Link>
          <nav className="flex gap-4 text-xs text-muted-foreground">
            <Link href="/legal/privacy" className="hover:text-foreground">
              Privacy
            </Link>
            <Link href="/legal/terms" className="hover:text-foreground">
              Terms
            </Link>
            <Link href="/legal/ai-disclosure" className="hover:text-foreground">
              AI disclosure
            </Link>
          </nav>
        </header>
        <article className="prose-headings:tracking-tight py-10 text-sm leading-7 text-muted-foreground [&_h1]:text-3xl [&_h1]:font-semibold [&_h1]:text-foreground [&_h2]:mt-10 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-foreground [&_h3]:mt-6 [&_h3]:font-semibold [&_h3]:text-foreground [&_li]:mt-1 [&_p]:mt-3 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-5">
          {children}
        </article>
        <footer className="border-t border-border py-6 text-xs text-muted-foreground">
          © 2026 Karworks. Questions about these documents:{" "}
          <span className="text-foreground">legal@karworks.example</span>
        </footer>
      </div>
    </main>
  );
}
