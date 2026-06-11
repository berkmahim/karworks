"use client";
import { useState, useTransition } from "react";
import { useAuth } from "@clerk/nextjs";
import { CheckCircle2, Upload, XCircle } from "lucide-react";
import { syncCandidateToAts, type AtsProvider } from "@/lib/api";
import { Button } from "@/components/ui/button";
const PROVIDER_LABELS: Record<AtsProvider, string> = {
  GREENHOUSE: "Greenhouse",
  LEVER: "Lever",
  ASHBY: "Ashby",
  WORKABLE: "Workable",
}; /** * Pushes one candidate flow to a connected ATS provider. Rendered on the * candidate detail page; `providers` is the subset of org integrations that * have credentials stored (connect/test happens on /recruiter/settings). */
export function SyncToAtsButton({
  sequentialInterviewId,
  providers,
}: {
  sequentialInterviewId: string;
  providers: AtsProvider[];
}) {
  const { getToken } = useAuth();
  const [provider, setProvider] = useState<AtsProvider>(providers[0]);
  const [message, setMessage] = useState<string | null>(null);
  const [ok, setOk] = useState<boolean | null>(null);
  const [pending, startTransition] = useTransition();
  if (providers.length === 0) return null;
  const push = () => {
    setMessage(null);
    setOk(null);
    startTransition(async () => {
      try {
        const token = await getToken();
        if (!token) throw new Error("Not authenticated");
        const result = await syncCandidateToAts(
          token,
          provider,
          sequentialInterviewId,
        );
        setOk(result.ok);
        setMessage(result.message);
      } catch (err) {
        setOk(false);
        setMessage(err instanceof Error ? err.message : "Sync failed");
      }
    });
  };
  return (
    <div className="flex flex-col items-start gap-1.5 sm:items-end">
      {" "}
      <div className="flex items-center gap-2">
        {" "}
        {providers.length > 1 && (
          <>
            {" "}
            <label htmlFor="ats-sync-provider" className="sr-only">
              {" "}
              ATS provider{" "}
            </label>{" "}
            <select
              id="ats-sync-provider"
              value={provider}
              disabled={pending}
              onChange={(event) =>
                setProvider(event.target.value as AtsProvider)
              }
              className="rounded-sm border border-border bg-background px-2 py-1.5 text-sm text-foreground"
            >
              {" "}
              {providers.map((item) => (
                <option key={item} value={item}>
                  {" "}
                  {PROVIDER_LABELS[item]}{" "}
                </option>
              ))}{" "}
            </select>{" "}
          </>
        )}{" "}
        <Button size="sm" variant="outline" onClick={push} disabled={pending}>
          {" "}
          <Upload className="mr-1.5 h-3.5 w-3.5" />{" "}
          {providers.length > 1
            ? "Push to ATS"
            : `Push to ${PROVIDER_LABELS[provider]}`}</Button>{" "}
      </div>{" "}
      {message && (
        <p
          className={`flex items-start gap-1.5 text-xs ${ok ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}`}
        >
          {" "}
          {ok ? (
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          ) : (
            <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          )}{" "}
          {message}{" "}
        </p>
      )}{" "}
    </div>
  );
}
