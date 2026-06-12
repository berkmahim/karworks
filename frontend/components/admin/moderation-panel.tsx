"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  setInterviewFlag,
  type AdminFlaggedInterview,
  type AdminMe,
} from "@/lib/api";
import { isSuperAdmin } from "@/lib/admin";

export function ModerationPanel({
  flagged,
  currentAdmin,
}: {
  flagged: AdminFlaggedInterview[];
  currentAdmin: AdminMe;
}) {
  const router = useRouter();
  const { getToken } = useAuth();
  const canWrite = isSuperAdmin(currentAdmin);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [flagId, setFlagId] = useState("");
  const [flagReason, setFlagReason] = useState("");

  async function mutate(interviewId: string, nextFlagged: boolean, reason?: string) {
    if (!canWrite) return;
    setBusyId(interviewId);
    setMessage(null);
    try {
      const token = await getToken();
      if (!token) throw new Error("No active session token.");
      await setInterviewFlag(token, interviewId, nextFlagged, reason);
      setMessage(
        nextFlagged
          ? `Flagged ${interviewId}.`
          : `Removed flag from ${interviewId}.`,
      );
      router.refresh();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {message ? (
        <div className="rounded-sm border border-border bg-muted/40 px-3 py-2 text-sm">
          {message}
        </div>
      ) : null}

      <Card className="border-border bg-card/85">
        <CardHeader>
          <CardTitle className="text-base">Flag an interview</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            className="flex flex-col gap-3 sm:flex-row"
            onSubmit={(e) => {
              e.preventDefault();
              if (flagId.trim()) {
                void mutate(flagId.trim(), true, flagReason.trim() || undefined);
              }
            }}
          >
            <Input
              value={flagId}
              onChange={(e) => setFlagId(e.target.value)}
              placeholder="Interview id"
              className="font-mono text-xs sm:max-w-xs"
              disabled={!canWrite}
            />
            <Input
              value={flagReason}
              onChange={(e) => setFlagReason(e.target.value)}
              placeholder="Reason (optional, shown in this queue)"
              className="flex-1"
              disabled={!canWrite}
            />
            <Button type="submit" disabled={!canWrite || !flagId.trim()}>
              Flag
            </Button>
          </form>
          {!canWrite ? (
            <p className="mt-3 text-xs text-muted-foreground">
              Flagging requires the SUPER_ADMIN role.
            </p>
          ) : null}
        </CardContent>
      </Card>

      <Card className="border-border bg-card/85">
        <CardHeader>
          <CardTitle className="text-base">
            Flagged interviews ({flagged.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {flagged.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nothing is flagged right now.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Interview</TableHead>
                  <TableHead>Candidate</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {flagged.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-mono text-xs">{row.id}</TableCell>
                    <TableCell>{row.candidateEmail ?? row.candidateId}</TableCell>
                    <TableCell>{row.category}</TableCell>
                    <TableCell className="max-w-[320px] truncate whitespace-normal text-xs text-muted-foreground">
                      {row.flagReason ?? "—"}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={!canWrite || busyId === row.id}
                        onClick={() => void mutate(row.id, false)}
                      >
                        {busyId === row.id ? "Working…" : "Unflag"}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
