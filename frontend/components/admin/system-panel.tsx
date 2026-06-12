"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  requeueAdminEvaluation,
  type AdminMe,
  type AdminSystemHealth,
} from "@/lib/api";
import { isSuperAdmin } from "@/lib/admin";

export function SystemPanel({
  health,
  currentAdmin,
}: {
  health: AdminSystemHealth;
  currentAdmin: AdminMe;
}) {
  const router = useRouter();
  const { getToken } = useAuth();
  const canWrite = isSuperAdmin(currentAdmin);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function requeue(interviewId: string) {
    if (!canWrite) return;
    setBusyId(interviewId);
    setMessage(null);
    try {
      const token = await getToken();
      if (!token) throw new Error("No active session token.");
      const result = await requeueAdminEvaluation(token, interviewId);
      setMessage(`Requeued ${interviewId} (status ${result.status}).`);
      router.refresh();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Requeue failed.");
    } finally {
      setBusyId(null);
    }
  }

  const queueTiles: Array<[string, number | string]> = [
    ["Backend", health.queue.backend],
    ["Waiting", health.queue.waiting],
    ["Active", health.queue.active],
    ["Delayed", health.queue.delayed],
    ["Failed (queue)", health.queue.failed],
  ];
  const evalTiles: Array<[string, number]> = [
    ["Queued", health.evaluations.queued],
    ["Processing", health.evaluations.processing],
    ["Failed", health.evaluations.failed],
    ["Completed", health.evaluations.completed],
  ];

  return (
    <div className="space-y-6">
      {message ? (
        <div className="rounded-sm border border-border bg-muted/40 px-3 py-2 text-sm">
          {message}
        </div>
      ) : null}

      <Card className="border-border bg-card/85">
        <CardHeader>
          <CardTitle className="text-base">Evaluation queue</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-5">
            {queueTiles.map(([label, value]) => (
              <div key={label} className="border-t border-border pt-3">
                <p className="text-2xl font-semibold tracking-tight">{value}</p>
                <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                  {label}
                </p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card className="border-border bg-card/85">
        <CardHeader>
          <CardTitle className="text-base">Interviews by evaluation state</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-4">
            {evalTiles.map(([label, value]) => (
              <div key={label} className="border-t border-border pt-3">
                <p className="text-2xl font-semibold tracking-tight">{value}</p>
                <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                  {label}
                </p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card className="border-border bg-card/85">
        <CardHeader>
          <CardTitle className="text-base">
            Recent failed evaluations
          </CardTitle>
        </CardHeader>
        <CardContent>
          {health.recentFailures.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No failed evaluations. Nothing to recover.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Interview</TableHead>
                  <TableHead>Candidate</TableHead>
                  <TableHead>Error</TableHead>
                  <TableHead>Attempts</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {health.recentFailures.map((row) => (
                  <TableRow key={row.interviewId}>
                    <TableCell className="font-mono text-xs">
                      {row.interviewId}
                    </TableCell>
                    <TableCell>{row.candidateEmail ?? row.candidateId}</TableCell>
                    <TableCell className="max-w-[320px] truncate whitespace-normal text-xs text-muted-foreground">
                      {row.error ?? "—"}
                    </TableCell>
                    <TableCell>{row.attempts}</TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={!canWrite || busyId === row.interviewId}
                        onClick={() => void requeue(row.interviewId)}
                      >
                        {busyId === row.interviewId ? "Requeueing…" : "Requeue"}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          {!canWrite ? (
            <p className="mt-3 text-xs text-muted-foreground">
              Requeue requires the SUPER_ADMIN role.
            </p>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
