"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth, useUser } from "@clerk/nextjs";
import { ArrowRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  createSequentialInterviewFromJob,
  syncAuthenticatedUser,
} from "@/lib/api"; /** * Starts the recruiter-configured sequential pipeline for a public job link. * The page can render before sign-in, but this button only mounts for signed-in * candidates; the backend still validates the Clerk token and job status. */
export function StartJobPipelineButton({ jobId }: { jobId: string }) {
  const router = useRouter();
  const { getToken } = useAuth();
  const { user } = useUser();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const start = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const token = await getToken({ skipCache: true });
      if (!token) throw new Error("Please sign in again.");
      if (!user) throw new Error("Please sign in again.");
      const primaryEmail =
        user.emailAddresses.find(
          (email) => email.id === user.primaryEmailAddressId,
        )?.emailAddress ?? user.emailAddresses[0]?.emailAddress;
      if (!primaryEmail) {
        throw new Error("No verified email address found on this account.");
      }
      await syncAuthenticatedUser(token, {
        id: user.id,
        email: primaryEmail,
        role: "CANDIDATE",
      });
      const session = await createSequentialInterviewFromJob(token, jobId);
      router.push(`/interview/sequential/${session.id}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not start this interview.",
      );
      setSubmitting(false);
    }
  };
  return (
    <div className="flex flex-col gap-2">
      {" "}
      <Button size="lg" className="gap-2" onClick={start} disabled={submitting}>
        {" "}
        {submitting ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <ArrowRight className="h-4 w-4" />
        )}{" "}
        {submitting ? "Starting pipeline..." : "Start interview pipeline"}</Button>{" "}
      {error && (
        <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
      )}{" "}
    </div>
  );
}
