"use client";
import { useState } from "react";
import { Loader2, MailPlus } from "lucide-react";
import { bulkInviteCandidatesAction } from "@/app/actions/jobs";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { InfoHint } from "@/components/ui/info-hint";
export function BulkInvitePanel({
  jobId,
  jobTitle,
}: {
  jobId: string;
  jobTitle: string;
}) {
  const [emails, setEmails] = useState("");
  const [subject, setSubject] = useState(`Interview invitation: ${jobTitle}`);
  const [message, setMessage] = useState(
    `You have been invited to complete the Karworks interview for ${jobTitle}.`,
  );
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const parsedEmails = emails
    .split(/[\n,]/)
    .map((email) => email.trim())
    .filter(Boolean);
  const canSubmit = parsedEmails.length > 0 && !submitting;
  return (
    <Card className="border-border bg-card">
      {" "}
      <CardHeader>
        {" "}
        <CardTitle className="flex items-center gap-2 text-sm">
          {" "}
          <MailPlus className="h-4 w-4 text-primary" /> Bulk invite candidates{" "}
          <InfoHint content="Email a personal interview link for this posting to many candidates at once. Each recipient gets their own private link tied to this job." />{" "}
        </CardTitle>{" "}
      </CardHeader>{" "}
      <CardContent className="grid gap-4">
        {" "}
        <div className="grid gap-2">
          {" "}
          <Label htmlFor="invite-emails" className="flex items-center gap-1">
            {" "}
            Candidate emails{" "}
            <InfoHint content="One or more email addresses separated by commas, semicolons, or new lines. Each becomes a separate invitation." />{" "}
          </Label>{" "}
          <Textarea
            id="invite-emails"
            rows={4}
            value={emails}
            onChange={(event) => setEmails(event.target.value)}
            placeholder="candidate@company.com, another@company.com"
          />{" "}
        </div>{" "}
        <div className="grid gap-2">
          {" "}
          <Label htmlFor="invite-subject">Subject</Label>{" "}
          <Input
            id="invite-subject"
            value={subject}
            onChange={(event) => setSubject(event.target.value)}
            maxLength={160}
          />{" "}
        </div>{" "}
        <div className="grid gap-2">
          {" "}
          <Label htmlFor="invite-message">Message</Label>{" "}
          <Textarea
            id="invite-message"
            rows={3}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            maxLength={2000}
          />{" "}
        </div>{" "}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {" "}
          <p className="text-xs text-muted-foreground">
            {" "}
            {parsedEmails.length} recipient
            {parsedEmails.length === 1 ? "" : "s"}{" "}
          </p>{" "}
          <Button
            type="button"
            className="gap-2"
            disabled={!canSubmit}
            onClick={async () => {
              setSubmitting(true);
              setError(null);
              setResult(null);
              try {
                const sent = await bulkInviteCandidatesAction({
                  jobId,
                  candidates: parsedEmails.map((email) => ({ email })),
                  subject: subject.trim() || undefined,
                  message: message.trim() || undefined,
                });
                setResult(
                  `Sent ${sent.length} invitation${sent.length === 1 ? "" : "s"}.`,
                );
                setEmails("");
              } catch (err) {
                setError(
                  err instanceof Error ? err.message : "Could not send invites",
                );
              } finally {
                setSubmitting(false);
              }
            }}
          >
            {" "}
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <MailPlus className="h-4 w-4" />
            )}{" "}
            Send invites</Button>{" "}
        </div>{" "}
        {result && (
          <p className="text-xs text-emerald-600 dark:text-emerald-400">
            {result}
          </p>
        )}{" "}
        {error && (
          <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
        )}{" "}
      </CardContent>{" "}
    </Card>
  );
}
