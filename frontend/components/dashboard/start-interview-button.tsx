"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { Button } from "@/components/ui/button";
import { BrainCircuit, Loader2 } from "lucide-react";

/**
 * StartInterviewButton handles the "Start AI Interview" CTA on the candidate
 * dashboard. It is a client component because it needs useRouter and useAuth.
 *
 * On click:
 *  1. Acquires a fresh Clerk session token
 *  2. POSTs to /interviews on the Nest.js backend
 *  3. Navigates to /interview/[id] with the returned UUID
 */
export function StartInterviewButton() {
  const router = useRouter();
  const { getToken } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleClick = async () => {
    setIsLoading(true);
    setError(null);

    try {
      const token = await getToken();
      if (!token) throw new Error("Not authenticated");

      const backendUrl =
        process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:3000";

      const res = await fetch(`${backendUrl}/interviews`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({}), // no jobId — generic practice session
      });

      if (!res.ok) {
        const body = await res.text();
        throw new Error(`Server error ${res.status}: ${body}`);
      }

      const interview = await res.json() as { id: string };
      router.push(`/interview/${interview.id}`);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Something went wrong";
      setError(message);
      setIsLoading(false);
    }
    // Note: we intentionally don't set isLoading=false on success because the
    // router.push will unmount this component, avoiding a state-after-unmount warning.
  };

  return (
    <div className="flex flex-col items-start gap-2 self-start sm:self-auto">
      <Button
        size="lg"
        className="gap-2"
        onClick={handleClick}
        disabled={isLoading}
      >
        {isLoading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <BrainCircuit className="h-4 w-4" />
        )}
        {isLoading ? "Starting…" : "Start AI Interview"}
      </Button>
      {error && (
        <p className="text-xs text-red-400">{error}</p>
      )}
    </div>
  );
}
