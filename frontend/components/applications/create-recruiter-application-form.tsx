"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { Loader2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  type ApplicationSource,
  type JobPosting,
  createRecruiterApplication,
} from "@/lib/api";

const APPLICATION_SOURCES: ApplicationSource[] = [
  "RECRUITER_CREATED",
  "REFERRAL",
  "IMPORTED",
  "EXTERNAL",
];

/**
 * Recruiter-side sourced-candidate intake. Creates an application without
 * requiring the candidate to discover the public job page first.
 */
export function CreateRecruiterApplicationForm({
  jobs,
}: {
  jobs: JobPosting[];
}) {
  const router = useRouter();
  const { getToken } = useAuth();
  const [jobId, setJobId] = useState(jobs[0]?.id ?? "");
  const [candidateEmail, setCandidateEmail] = useState("");
  const [candidateName, setCandidateName] = useState("");
  const [source, setSource] = useState<ApplicationSource>("RECRUITER_CREATED");
  const [sourceLabel, setSourceLabel] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSubmit =
    jobId.length > 0 && candidateEmail.includes("@") && !pending;

  const submit = async () => {
    if (!canSubmit) return;
    setPending(true);
    setError(null);
    try {
      const token = await getToken();
      if (!token) throw new Error("Please sign in again.");
      const application = await createRecruiterApplication(token, {
        jobId,
        candidateEmail,
        candidateName: candidateName.trim() || undefined,
        source,
        sourceLabel: sourceLabel.trim() || undefined,
        idempotencyKey: crypto.randomUUID(),
      });
      router.push(`/recruiter/applications/${application.id}`);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not create application.",
      );
    } finally {
      setPending(false);
    }
  };

  return (
    <section className="border border-border bg-card p-4">
      <div className="flex flex-col gap-1">
        <p className="font-mono text-xs uppercase text-muted-foreground">
          Sourced candidate intake
        </p>
        <h2 className="text-lg font-semibold tracking-tight">
          Create application manually
        </h2>
      </div>
      <div className="mt-4 grid gap-3 lg:grid-cols-[1fr_1fr_170px_1fr_auto] lg:items-end">
        <div className="grid gap-2">
          <Label>Job</Label>
          <select
            value={jobId}
            onChange={(event) => setJobId(event.target.value)}
            className="h-10 border border-input bg-background px-3 text-sm outline-none focus:border-ring"
          >
            {jobs.length === 0 ? (
              <option value="">Create a job first</option>
            ) : null}
            {jobs.map((job) => (
              <option key={job.id} value={job.id}>
                {job.title}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-2">
          <Label>Candidate email</Label>
          <Input
            type="email"
            value={candidateEmail}
            onChange={(event) => setCandidateEmail(event.target.value)}
            placeholder="candidate@example.com"
          />
        </div>
        <div className="grid gap-2">
          <Label>Name</Label>
          <Input
            value={candidateName}
            onChange={(event) => setCandidateName(event.target.value)}
            placeholder="Optional"
          />
        </div>
        <div className="grid gap-2">
          <Label>Source</Label>
          <select
            value={source}
            onChange={(event) =>
              setSource(event.target.value as ApplicationSource)
            }
            className="h-10 border border-input bg-background px-3 text-sm outline-none focus:border-ring"
          >
            {APPLICATION_SOURCES.map((option) => (
              <option key={option} value={option}>
                {option.replaceAll("_", " ")}
              </option>
            ))}
          </select>
        </div>
        <Button
          type="button"
          onClick={submit}
          disabled={!canSubmit}
          className="gap-2"
        >
          {pending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Plus className="h-4 w-4" />
          )}
          Create
        </Button>
      </div>
      <div className="mt-3 grid gap-2">
        <Label>Source label</Label>
        <Input
          value={sourceLabel}
          onChange={(event) => setSourceLabel(event.target.value)}
          placeholder="Referral name, agency, imported list, or external source"
        />
      </div>
      {error ? (
        <p className="mt-3 text-sm text-red-600 dark:text-red-400">{error}</p>
      ) : null}
    </section>
  );
}
