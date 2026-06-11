import Link from "next/link";
import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
export function ProfileBanner() {
  return (
    <div className="flex items-start sm:items-center justify-between gap-4 rounded-sm border border-amber-500/20 bg-amber-500/5 px-4 py-3">
      {" "}
      <div className="flex items-start sm:items-center gap-3">
        {" "}
        <AlertCircle className="mt-0.5 sm:mt-0 h-4 w-4 flex-shrink-0 text-amber-500" />{" "}
        <p className="text-sm text-foreground/80">
          {" "}
          <span className="font-medium text-amber-600 dark:text-amber-600 dark:text-amber-400">
            Your profile is incomplete.
          </span>{" "}
          Add your target role and skills so the AI can tailor interview
          questions for you.{" "}
        </p>{" "}
      </div>{" "}
      <Button
        asChild
        size="sm"
        variant="outline"
        className="flex-shrink-0 border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-700 dark:text-amber-300 hover:bg-amber-500/20"
      >
        <Link href="/profile/setup">Complete Profile</Link>
      </Button>{" "}
    </div>
  );
}
