import Link from "next/link";
import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * ProfileBanner is a non-intrusive nudge shown to candidates whose
 * targetRole or techStack is not yet set. It renders inline as a server
 * component — no client JS, no interactivity required.
 */
export function ProfileBanner() {
  return (
    <div className="flex items-start sm:items-center justify-between gap-4 rounded-xl border border-amber-500/20 bg-amber-500/5 px-4 py-3">
      <div className="flex items-start sm:items-center gap-3">
        <AlertCircle className="mt-0.5 sm:mt-0 h-4 w-4 flex-shrink-0 text-amber-400" />
        <p className="text-sm text-amber-200/80">
          <span className="font-medium text-amber-300">Your profile is incomplete.</span>{" "}
          Add your target role and skills so the AI can tailor interview questions for you.
        </p>
      </div>
      <Button
        asChild
        size="sm"
        variant="outline"
        className="flex-shrink-0 border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20 hover:text-amber-200"
      >
        <Link href="/profile/setup">Complete Profile</Link>
      </Button>
    </div>
  );
}
