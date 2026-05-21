import Link from "next/link";
import { BrainCircuit, ShieldCheck } from "lucide-react";

const footerLinks = [
  { label: "Profile", href: "/profile/setup" },
  { label: "Interviews", href: "/interviews" },
  { label: "Career analysis", href: "/reports/global" },
] as const;

export function AppFooter() {
  return (
    <footer className="mt-10 border-t border-white/10 pt-6">
      <div className="flex flex-col gap-5 rounded-2xl border border-white/10 bg-card/60 px-5 py-5 shadow-[0_24px_90px_rgb(0_0_0_/_0.18)] sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-primary/25 bg-primary/10 text-primary">
            <BrainCircuit className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-semibold tracking-tight text-foreground">
              karworks
            </p>
            <p className="mt-1 max-w-xl text-xs leading-5 text-muted-foreground">
              Evidence-led AI interview practice, profile calibration, and
              career reporting in one secure workspace.
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:items-end">
          <nav className="flex flex-wrap gap-3 text-xs font-medium text-muted-foreground">
            {footerLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="transition-colors hover:text-foreground"
              >
                {link.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5 text-primary" />
            <span>© 2026 Karworks Labs · Secure candidate workspace</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
