"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  updateAdminOrgSettings,
  type AdminMe,
  type AdminOrgDetail,
  type OrganizationAccountStatus,
  type TranscriptVisibility,
} from "@/lib/api";

const TRANSCRIPT_VISIBILITY: TranscriptVisibility[] = [
  "ADMINS_ONLY",
  "RECRUITERS",
  "HIRING_TEAM",
];

function nullableNumber(value: FormDataEntryValue | null): number | null {
  const text = String(value ?? "").trim();
  return text ? Number(text) : null;
}

export function AdminOrgSettingsForm({
  org,
  currentAdmin,
}: {
  org: AdminOrgDetail;
  currentAdmin: AdminMe;
}) {
  const router = useRouter();
  const { getToken } = useAuth();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const canWrite =
    currentAdmin.role === "SUPER_ADMIN" || currentAdmin.role === "OPERATIONS";

  async function requireToken(): Promise<string> {
    const token = await getToken();
    if (!token) throw new Error("No active session token.");
    return token;
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canWrite) return;
    setBusy(true);
    setMessage(null);
    const form = new FormData(event.currentTarget);
    try {
      const token = await requireToken();
      await updateAdminOrgSettings(token, org.clerkOrgId, {
        status: String(
          form.get("status") ?? org.status,
        ) as OrganizationAccountStatus,
        suspensionReason: String(form.get("suspensionReason") ?? ""),
        retentionDays: Number(form.get("retentionDays") ?? org.retentionDays),
        transcriptVisibility: String(
          form.get("transcriptVisibility") ?? "RECRUITERS",
        ) as TranscriptVisibility,
        exportEnabled: form.get("exportEnabled") === "true",
        requireScorecard: form.get("requireScorecard") === "true",
        seatLimit: nullableNumber(form.get("seatLimit")),
      });
      setMessage("Organization settings updated.");
      router.refresh();
    } catch (err) {
      setMessage(
        err instanceof Error ? err.message : "Could not update settings.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-4 md:grid-cols-2">
      {message ? (
        <div className="rounded-sm border border-border bg-muted/40 px-3 py-2 text-sm md:col-span-2">
          {message}
        </div>
      ) : null}
      <div className="space-y-1.5">
        <Label htmlFor="org-status">Status</Label>
        <select
          id="org-status"
          name="status"
          defaultValue={org.status}
          disabled={!canWrite || busy}
          className="h-9 w-full rounded-sm border border-input bg-background/70 px-2.5 text-sm text-foreground"
        >
          <option value="ACTIVE">ACTIVE</option>
          <option value="SUSPENDED">SUSPENDED</option>
        </select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="seatLimit">Seat limit</Label>
        <Input
          id="seatLimit"
          name="seatLimit"
          type="number"
          min={1}
          defaultValue={org.seatLimit ?? ""}
          disabled={!canWrite || busy}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="retentionDays">Retention days</Label>
        <Input
          id="retentionDays"
          name="retentionDays"
          type="number"
          min={30}
          defaultValue={org.retentionDays ?? 365}
          disabled={!canWrite || busy}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="transcriptVisibility">Transcript visibility</Label>
        <select
          id="transcriptVisibility"
          name="transcriptVisibility"
          defaultValue={org.transcriptVisibility}
          disabled={!canWrite || busy}
          className="h-9 w-full rounded-sm border border-input bg-background/70 px-2.5 text-sm text-foreground"
        >
          {TRANSCRIPT_VISIBILITY.map((visibility) => (
            <option key={visibility} value={visibility}>
              {visibility}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="exportEnabled">Export</Label>
        <select
          id="exportEnabled"
          name="exportEnabled"
          defaultValue={String(org.exportEnabled)}
          disabled={!canWrite || busy}
          className="h-9 w-full rounded-sm border border-input bg-background/70 px-2.5 text-sm text-foreground"
        >
          <option value="true">Enabled</option>
          <option value="false">Disabled</option>
        </select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="requireScorecard">Scorecard requirement</Label>
        <select
          id="requireScorecard"
          name="requireScorecard"
          defaultValue={String(org.requireScorecard)}
          disabled={!canWrite || busy}
          className="h-9 w-full rounded-sm border border-input bg-background/70 px-2.5 text-sm text-foreground"
        >
          <option value="false">Optional</option>
          <option value="true">Required</option>
        </select>
      </div>
      <div className="space-y-1.5 md:col-span-2">
        <Label htmlFor="suspensionReason">Suspension reason</Label>
        <Textarea
          id="suspensionReason"
          name="suspensionReason"
          defaultValue={org.suspensionReason ?? ""}
          disabled={!canWrite || busy}
        />
      </div>
      <div className="md:col-span-2">
        <Button type="submit" disabled={!canWrite || busy}>
          {canWrite ? "Save organization settings" : "OPERATIONS required"}
        </Button>
      </div>
    </form>
  );
}
