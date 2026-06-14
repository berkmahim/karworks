"use client";

import { useState, useTransition } from "react";
import { Loader2, MailPlus, X } from "lucide-react";
import {
  inviteToJobAction,
  revokeJobInvitationAction,
} from "@/app/actions/jobs";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { JobInvitation } from "@/lib/api";

export function JobInvitationsPanel({
  jobId,
  invitations,
}: {
  jobId: string;
  invitations: JobInvitation[];
}) {
  const [emails, setEmails] = useState("");
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const parsedEmails = parseEmails(emails);

  return (
    <Card className="border-border bg-card">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-sm">
          <MailPlus className="h-4 w-4 text-primary" />
          Private job invitations
        </CardTitle>
      </CardHeader>
      <CardContent className="grid gap-5">
        <div className="grid gap-2">
          <Label htmlFor="private-invite-emails">Add invited emails</Label>
          <Textarea
            id="private-invite-emails"
            value={emails}
            onChange={(event) => setEmails(event.target.value)}
            placeholder="candidate@example.com, another@example.com"
            rows={3}
          />
          <p className="text-xs text-muted-foreground">
            Only these candidate emails can start a private posting. Re-inviting
            a revoked email opens access again.
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted-foreground">
            {invitations.length} invitation
            {invitations.length === 1 ? "" : "s"} on this posting.
          </p>
          <Button
            type="button"
            className="gap-2"
            disabled={pending || parsedEmails.length === 0}
            onClick={() => {
              setMessage(null);
              setError(null);
              startTransition(async () => {
                try {
                  const rows = await inviteToJobAction(jobId, parsedEmails);
                  setEmails("");
                  setMessage(`Invited ${rows.length} candidate${rows.length === 1 ? "" : "s"}.`);
                } catch (err) {
                  setError(
                    err instanceof Error ? err.message : "Could not invite candidates",
                  );
                }
              });
            }}
          >
            {pending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <MailPlus className="h-4 w-4" />
            )}
            Invite
          </Button>
        </div>
        {message && <p className="text-xs text-foreground">{message}</p>}
        {error && <p className="text-xs text-destructive">{error}</p>}
        <div className="divide-y divide-border border border-border">
          {invitations.length > 0 ? (
            invitations.map((invitation) => (
              <div
                key={invitation.id}
                className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="text-sm font-medium text-foreground">
                    {invitation.email}
                  </p>
                  <p className="mt-1 font-mono text-[11px] uppercase text-muted-foreground">
                    {invitation.status}
                    {invitation.sequentialInterviewId
                      ? ` · accepted pipeline ${invitation.sequentialInterviewId.slice(0, 8)}`
                      : ""}
                  </p>
                </div>
                {invitation.status !== "REVOKED" && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-2"
                    disabled={pending}
                    onClick={() => {
                      setMessage(null);
                      setError(null);
                      startTransition(async () => {
                        try {
                          await revokeJobInvitationAction(jobId, invitation.id);
                          setMessage(`Revoked ${invitation.email}.`);
                        } catch (err) {
                          setError(
                            err instanceof Error
                              ? err.message
                              : "Could not revoke invitation",
                          );
                        }
                      });
                    }}
                  >
                    <X className="h-4 w-4" />
                    Revoke
                  </Button>
                )}
              </div>
            ))
          ) : (
            <p className="p-4 text-sm text-muted-foreground">
              No invited candidates yet.
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function parseEmails(value: string): string[] {
  return Array.from(
    new Set(
      value
        .split(/[\s,;]+/)
        .map((email) => email.trim().toLowerCase())
        .filter(Boolean),
    ),
  );
}
