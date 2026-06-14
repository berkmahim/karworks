import Link from "next/link";
import { displaySerif } from "@/lib/fonts";

/**
 * Shared shell for the public legal pages (/legal/*). Editorial design language
 * (bone paper, ink, terracotta, display serif) — matching the marketing
 * surfaces, not the app UI. Unauthenticated by design: privacy/terms must be
 * reachable before sign-up. The article selectors restyle the plain semantic
 * HTML of each legal page, so the page files stay markup-only.
 */
export default function LegalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main
      className={`min-h-screen bg-[#F4F1E8] text-[#1A1714] antialiased ${displaySerif.variable}`}
      style={{ colorScheme: "light" }}
    >
      <div className="mx-auto w-full max-w-3xl px-5 py-10 sm:px-8">
        <header className="flex items-center justify-between border-b border-[#1A1714]/15 pb-5">
          <Link
            href="/"
            className="font-mono text-[13px] font-semibold uppercase tracking-[0.32em] transition-colors hover:text-[#BE4A24]"
          >
            Karworks
          </Link>
          <nav className="flex gap-5 font-mono text-[11px] uppercase tracking-[0.16em] text-[#1A1714]/60">
            <Link href="/legal/privacy" className="transition-colors hover:text-[#1A1714]">
              Privacy
            </Link>
            <Link href="/legal/terms" className="transition-colors hover:text-[#1A1714]">
              Terms
            </Link>
            <Link
              href="/legal/ai-disclosure"
              className="transition-colors hover:text-[#1A1714]"
            >
              AI disclosure
            </Link>
          </nav>
        </header>

        <article
          className="
            py-12
            [&_a:hover]:text-[#A23F1F]
            [&_a]:text-[#BE4A24] [&_a]:underline [&_a]:underline-offset-2
            [&_h1]:mb-2 [&_h1]:text-[clamp(2.4rem,6vw,3.4rem)] [&_h1]:font-normal [&_h1]:leading-[1.04] [&_h1]:tracking-[-0.01em] [&_h1]:text-[#1A1714] [&_h1]:[font-family:var(--font-display-serif)]
            [&_h2]:mt-12 [&_h2]:border-t [&_h2]:border-[#1A1714]/15 [&_h2]:pt-6 [&_h2]:text-[1.7rem] [&_h2]:font-normal [&_h2]:leading-tight [&_h2]:text-[#1A1714] [&_h2]:[font-family:var(--font-display-serif)]
            [&_h3]:mt-7 [&_h3]:text-[1.25rem] [&_h3]:font-normal [&_h3]:text-[#1A1714] [&_h3]:[font-family:var(--font-display-serif)]
            [&_li]:mt-1.5 [&_li]:leading-6 [&_li]:marker:text-[#BE4A24]
            [&_p]:mt-4 [&_p]:text-[0.97rem] [&_p]:leading-7 [&_p]:text-[#3A332C]
            [&_strong]:font-semibold [&_strong]:text-[#1A1714]
            [&_ul]:mt-4 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5 [&_ul]:text-[0.95rem] [&_ul]:text-[#3A332C]
          "
        >
          {children}
        </article>

        <footer className="flex flex-col gap-3 border-t border-[#1A1714]/15 py-7 font-mono text-[11px] uppercase tracking-[0.14em] text-[#1A1714]/55 sm:flex-row sm:items-center sm:justify-between">
          <span>© 2026 Karworks</span>
          <span className="normal-case tracking-normal">
            Questions: <span className="text-[#1A1714]">legal@karworks.example</span>
          </span>
        </footer>
      </div>
    </main>
  );
}
