"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { ArrowRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { applyToJob } from "@/lib/api";

/**
 * Starts the structured application workflow for a recruiter job posting. The
 * backend prevents duplicate active applications, so this client only handles
 * optimistic navigation and user-visible failures.
 */
export function ApplyToJobButton({
  jobId,
  disabled,
}: {
  jobId: string;
  disabled: boolean;
}) {
  const router = useRouter();
  const { getToken, isSignedIn } = useAuth();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const apply = async () => {
    if (disabled || pending) return;
    setPending(true);
    setError(null);
    try {
      const token = await getToken();
      if (!token || !isSignedIn) {
        router.push(`/sign-in?redirect_url=/jobs`);
        return;
      }
      const application = await applyToJob(token, jobId, crypto.randomUUID());
      router.push(`/applications/${application.id}`);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not create application. Please try again.",
      );
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="flex flex-col items-start gap-2 md:items-end">
      <Button
        type="button"
        onClick={apply}
        disabled={disabled || pending}
        variant={disabled ? "outline" : "default"}
        className="gap-2"
      >
        {pending ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <ArrowRight className="h-4 w-4" />
        )}
        {disabled ? "Closed" : "Apply"}
      </Button>
      {error ? (
        <p className="max-w-xs text-xs text-red-600 dark:text-red-400">
          {error}
        </p>
      ) : null}
    </div>
  );
}
