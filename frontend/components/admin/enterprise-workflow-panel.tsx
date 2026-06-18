"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import {
  CheckCircle2,
  Link2,
  MessageSquare,
  Settings2,
  SquarePen,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import {
  addEnterpriseActivity,
  applyEnterpriseConfig,
  createEnterpriseApproval,
  createEnterpriseTask,
  decideEnterpriseApproval,
  linkEnterpriseOrg,
  updateEnterpriseAccount,
  updateEnterpriseTask,
  type AdminMe,
  type EnterpriseAccountDetail,
  type EnterpriseAccountInput,
  type EnterpriseAccountStatus,
  type EnterpriseApprovalStatus,
  type EnterpriseTaskStatus,
  type TranscriptVisibility,
} from "@/lib/api";

const ACCOUNT_STATUSES: EnterpriseAccountStatus[] = [
  "LEAD",
  "QUALIFIED",
  "PROPOSAL",
  "CONTRACTING",
  "ONBOARDING",
  "ACTIVE",
  "PAUSED",
  "CLOSED_LOST",
  "CHURNED",
];

const TASK_STATUSES: EnterpriseTaskStatus[] = [
  "OPEN",
  "IN_PROGRESS",
  "DONE",
  "BLOCKED",
];

const TRANSCRIPT_VISIBILITY: TranscriptVisibility[] = [
  "ADMINS_ONLY",
  "RECRUITERS",
  "HIRING_TEAM",
];

function nullableString(value: FormDataEntryValue | null): string | null {
  const text = String(value ?? "").trim();
  return text.length > 0 ? text : null;
}

function nullableNumber(value: FormDataEntryValue | null): number | null {
  const text = String(value ?? "").trim();
  return text.length > 0 ? Number(text) : null;
}

function nullableBoolean(value: FormDataEntryValue | null): boolean | null {
  const text = String(value ?? "");
  if (text === "true") return true;
  if (text === "false") return false;
  return null;
}

function formatDate(value: string | null): string {
  return value ? new Date(value).toLocaleDateString("en-US") : "—";
}

export function EnterpriseWorkflowPanel({
  account,
  currentAdmin,
}: {
  account: EnterpriseAccountDetail;
  currentAdmin: AdminMe;
}) {
  const router = useRouter();
  const { getToken } = useAuth();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const canUpdate =
    currentAdmin.role === "SUPER_ADMIN" ||
    currentAdmin.role === "SALES" ||
    currentAdmin.role === "OPERATIONS";
  const canOps =
    currentAdmin.role === "SUPER_ADMIN" || currentAdmin.role === "OPERATIONS";
  const canTask = canUpdate;

  async function requireToken(): Promise<string> {
    const token = await getToken();
    if (!token) throw new Error("No active session token.");
    return token;
  }

  async function run(action: () => Promise<void>, fallback: string) {
    setBusy(true);
    setMessage(null);
    try {
      await action();
      router.refresh();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : fallback);
    } finally {
      setBusy(false);
    }
  }

  async function onAccountSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canUpdate) return;
    const form = new FormData(event.currentTarget);
    await run(async () => {
      const token = await requireToken();
      const input: EnterpriseAccountInput = {
        companyName: String(form.get("companyName") ?? "").trim(),
        status: String(
          form.get("status") ?? account.status,
        ) as EnterpriseAccountStatus,
        ownerAdminId: nullableString(form.get("ownerAdminId")),
        primaryContactEmail: nullableString(form.get("primaryContactEmail")),
        primaryContactName: nullableString(form.get("primaryContactName")),
        notes: nullableString(form.get("notes")),
      };
      if (canOps) {
        input.desiredSeatLimit = nullableNumber(form.get("desiredSeatLimit"));
        input.desiredRetentionDays = nullableNumber(
          form.get("desiredRetentionDays"),
        );
        input.desiredTranscriptVisibility = nullableString(
          form.get("desiredTranscriptVisibility"),
        ) as TranscriptVisibility | null;
        input.desiredExportEnabled = nullableBoolean(
          form.get("desiredExportEnabled"),
        );
        input.desiredRequireScorecard = nullableBoolean(
          form.get("desiredRequireScorecard"),
        );
      }
      await updateEnterpriseAccount(token, account.id, input);
      setMessage("Enterprise account updated.");
    }, "Could not update enterprise account.");
  }

  async function onTaskCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canTask) return;
    const form = new FormData(event.currentTarget);
    await run(async () => {
      const token = await requireToken();
      await createEnterpriseTask(token, account.id, {
        title: String(form.get("title") ?? "").trim(),
        description: nullableString(form.get("description")) ?? undefined,
        dueAt: nullableString(form.get("dueAt")) ?? undefined,
        assignedToAdminId:
          nullableString(form.get("assignedToAdminId")) ?? undefined,
      });
      event.currentTarget.reset();
      setMessage("Task created.");
    }, "Could not create task.");
  }

  async function onTaskStatus(taskId: string, status: EnterpriseTaskStatus) {
    if (!canTask) return;
    await run(async () => {
      const token = await requireToken();
      await updateEnterpriseTask(token, account.id, taskId, { status });
      setMessage("Task updated.");
    }, "Could not update task.");
  }

  async function onApprovalCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canTask) return;
    const form = new FormData(event.currentTarget);
    await run(async () => {
      const token = await requireToken();
      await createEnterpriseApproval(token, account.id, {
        title: String(form.get("title") ?? "").trim(),
        description: nullableString(form.get("description")) ?? undefined,
      });
      event.currentTarget.reset();
      setMessage("Approval requested.");
    }, "Could not request approval.");
  }

  async function onApprovalDecision(
    approvalId: string,
    status: Exclude<EnterpriseApprovalStatus, "PENDING">,
  ) {
    if (!canOps) return;
    await run(async () => {
      const token = await requireToken();
      await decideEnterpriseApproval(token, account.id, approvalId, { status });
      setMessage("Approval updated.");
    }, "Could not update approval.");
  }

  async function onNoteCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const note = nullableString(form.get("message"));
    if (!note) return;
    await run(async () => {
      const token = await requireToken();
      await addEnterpriseActivity(token, account.id, note);
      event.currentTarget.reset();
      setMessage("Note added.");
    }, "Could not add note.");
  }

  async function onOrgLink(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canOps) return;
    const form = new FormData(event.currentTarget);
    const clerkOrgId = nullableString(form.get("clerkOrgId"));
    if (!clerkOrgId) return;
    await run(async () => {
      const token = await requireToken();
      await linkEnterpriseOrg(token, account.id, clerkOrgId);
      setMessage("Organization linked.");
    }, "Could not link organization.");
  }

  async function onApplyConfig() {
    if (!canOps) return;
    await run(async () => {
      const token = await requireToken();
      await applyEnterpriseConfig(token, account.id);
      setMessage("Configuration applied.");
    }, "Could not apply configuration.");
  }

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_390px]">
      <div className="space-y-5">
        {message ? (
          <div className="rounded-sm border border-border bg-muted/40 px-3 py-2 text-sm">
            {message}
          </div>
        ) : null}
        <Card className="border-border bg-card/85">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <SquarePen className="h-4 w-4 text-red-600 dark:text-red-300" />
              Account workflow
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={onAccountSubmit}
              className="grid gap-4 md:grid-cols-2"
            >
              <div className="space-y-1.5">
                <Label htmlFor="companyName">Company</Label>
                <Input
                  id="companyName"
                  name="companyName"
                  defaultValue={account.companyName}
                  disabled={!canUpdate || busy}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="status">Lifecycle</Label>
                <select
                  id="status"
                  name="status"
                  defaultValue={account.status}
                  disabled={!canUpdate || busy}
                  className="h-9 w-full rounded-sm border border-input bg-background/70 px-2.5 text-sm text-foreground"
                >
                  {ACCOUNT_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ownerAdminId">Owner admin ID</Label>
                <Input
                  id="ownerAdminId"
                  name="ownerAdminId"
                  defaultValue={account.ownerAdminId ?? ""}
                  disabled={!canUpdate || busy}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="primaryContactEmail">Contact email</Label>
                <Input
                  id="primaryContactEmail"
                  name="primaryContactEmail"
                  type="email"
                  defaultValue={account.primaryContactEmail ?? ""}
                  disabled={!canUpdate || busy}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="primaryContactName">Contact name</Label>
                <Input
                  id="primaryContactName"
                  name="primaryContactName"
                  defaultValue={account.primaryContactName ?? ""}
                  disabled={!canUpdate || busy}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="desiredSeatLimit">Seat limit</Label>
                <Input
                  id="desiredSeatLimit"
                  name="desiredSeatLimit"
                  type="number"
                  min={1}
                  defaultValue={account.desiredSeatLimit ?? ""}
                  disabled={!canOps || busy}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="desiredRetentionDays">Retention days</Label>
                <Input
                  id="desiredRetentionDays"
                  name="desiredRetentionDays"
                  type="number"
                  min={30}
                  defaultValue={account.desiredRetentionDays ?? ""}
                  disabled={!canOps || busy}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="desiredTranscriptVisibility">
                  Transcript visibility
                </Label>
                <select
                  id="desiredTranscriptVisibility"
                  name="desiredTranscriptVisibility"
                  defaultValue={account.desiredTranscriptVisibility ?? ""}
                  disabled={!canOps || busy}
                  className="h-9 w-full rounded-sm border border-input bg-background/70 px-2.5 text-sm text-foreground"
                >
                  <option value="">No change</option>
                  {TRANSCRIPT_VISIBILITY.map((visibility) => (
                    <option key={visibility} value={visibility}>
                      {visibility}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="desiredExportEnabled">Export enabled</Label>
                <select
                  id="desiredExportEnabled"
                  name="desiredExportEnabled"
                  defaultValue={
                    account.desiredExportEnabled === null
                      ? ""
                      : String(account.desiredExportEnabled)
                  }
                  disabled={!canOps || busy}
                  className="h-9 w-full rounded-sm border border-input bg-background/70 px-2.5 text-sm text-foreground"
                >
                  <option value="">No change</option>
                  <option value="true">Enabled</option>
                  <option value="false">Disabled</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="desiredRequireScorecard">
                  Require scorecard
                </Label>
                <select
                  id="desiredRequireScorecard"
                  name="desiredRequireScorecard"
                  defaultValue={
                    account.desiredRequireScorecard === null
                      ? ""
                      : String(account.desiredRequireScorecard)
                  }
                  disabled={!canOps || busy}
                  className="h-9 w-full rounded-sm border border-input bg-background/70 px-2.5 text-sm text-foreground"
                >
                  <option value="">No change</option>
                  <option value="true">Required</option>
                  <option value="false">Optional</option>
                </select>
              </div>
              <div className="space-y-1.5 md:col-span-2">
                <Label htmlFor="notes">Notes</Label>
                <Textarea
                  id="notes"
                  name="notes"
                  defaultValue={account.notes ?? ""}
                  disabled={!canUpdate || busy}
                />
              </div>
              <div className="md:col-span-2">
                <Button type="submit" disabled={!canUpdate || busy}>
                  Save workflow
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
        <Card className="border-border bg-card/85">
          <CardHeader>
            <CardTitle>Task checklist</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <form
              onSubmit={onTaskCreate}
              className="grid gap-3 md:grid-cols-[1fr_1fr_160px_auto]"
            >
              <Input
                name="title"
                placeholder="Task title"
                disabled={!canTask || busy}
                required
              />
              <Input
                name="assignedToAdminId"
                placeholder="Assignee admin ID"
                disabled={!canTask || busy}
              />
              <Input name="dueAt" type="date" disabled={!canTask || busy} />
              <Button type="submit" disabled={!canTask || busy}>
                Add
              </Button>
              <Textarea
                name="description"
                placeholder="Task details"
                className="md:col-span-4"
                disabled={!canTask || busy}
              />
            </form>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Task</TableHead>
                  <TableHead>Assignee</TableHead>
                  <TableHead>Due</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {account.tasks.map((task) => (
                  <TableRow key={task.id}>
                    <TableCell>
                      <p className="font-medium">{task.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {task.description ?? "—"}
                      </p>
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {task.assignedToAdminId ?? "—"}
                    </TableCell>
                    <TableCell>{formatDate(task.dueAt)}</TableCell>
                    <TableCell>
                      <select
                        defaultValue={task.status}
                        disabled={!canTask || busy}
                        onChange={(event) =>
                          void onTaskStatus(
                            task.id,
                            event.target.value as EnterpriseTaskStatus,
                          )
                        }
                        className="h-9 rounded-sm border border-input bg-background/70 px-2.5 text-sm text-foreground"
                      >
                        {TASK_STATUSES.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                    </TableCell>
                  </TableRow>
                ))}
                {account.tasks.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={4}
                      className="py-8 text-center text-muted-foreground"
                    >
                      No tasks yet.
                    </TableCell>
                  </TableRow>
                ) : null}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
        <Card className="border-border bg-card/85">
          <CardHeader>
            <CardTitle>Approvals</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <form
              onSubmit={onApprovalCreate}
              className="grid gap-3 md:grid-cols-[1fr_auto]"
            >
              <Input
                name="title"
                placeholder="Approval title"
                disabled={!canTask || busy}
                required
              />
              <Button type="submit" disabled={!canTask || busy}>
                Request
              </Button>
              <Textarea
                name="description"
                placeholder="Approval context"
                className="md:col-span-2"
                disabled={!canTask || busy}
              />
            </form>
            <div className="space-y-3">
              {account.approvals.map((approval) => (
                <div
                  key={approval.id}
                  className="flex flex-col gap-3 border-y border-border py-3 md:flex-row md:items-center md:justify-between"
                >
                  <div>
                    <p className="font-medium">{approval.title}</p>
                    <p className="text-sm text-muted-foreground">
                      {approval.description ?? "No description"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary">{approval.status}</Badge>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={
                        !canOps || busy || approval.status !== "PENDING"
                      }
                      onClick={() =>
                        void onApprovalDecision(approval.id, "APPROVED")
                      }
                    >
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      disabled={
                        !canOps || busy || approval.status !== "PENDING"
                      }
                      onClick={() =>
                        void onApprovalDecision(approval.id, "REJECTED")
                      }
                    >
                      Reject
                    </Button>
                  </div>
                </div>
              ))}
              {account.approvals.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No approvals requested.
                </p>
              ) : null}
            </div>
          </CardContent>
        </Card>
      </div>
      <div className="space-y-5">
        <Card className="border-border bg-card/85">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Link2 className="h-4 w-4 text-red-600 dark:text-red-300" />
              Organization link
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-sm border border-border bg-muted/30 p-3 text-sm">
              <p className="font-mono">{account.clerkOrgId ?? "Unlinked"}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Config can only be applied after a Clerk organization is linked.
              </p>
            </div>
            <form onSubmit={onOrgLink} className="space-y-3">
              <Input
                name="clerkOrgId"
                defaultValue={account.clerkOrgId ?? ""}
                placeholder="org_..."
                disabled={!canOps || busy}
              />
              <Button
                type="submit"
                variant="outline"
                className="w-full"
                disabled={!canOps || busy}
              >
                Link org
              </Button>
            </form>
            <Button
              className="w-full"
              disabled={!canOps || busy || !account.clerkOrgId}
              onClick={() => void onApplyConfig()}
            >
              <Settings2 className="h-4 w-4" />
              Apply config
            </Button>
          </CardContent>
        </Card>
        <Card className="border-border bg-card/85">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-red-600 dark:text-red-300" />
              Activity
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={onNoteCreate} className="space-y-3">
              <Textarea
                name="message"
                placeholder="Add an internal note"
                disabled={busy}
                required
              />
              <Button type="submit" variant="outline" disabled={busy}>
                Add note
              </Button>
            </form>
            <div className="space-y-3">
              {account.activities.map((activity) => (
                <div key={activity.id} className="border-t border-border pt-3">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-muted-foreground" />
                    <Badge variant="outline">{activity.type}</Badge>
                  </div>
                  <p className="mt-2 text-sm">{activity.message}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {activity.actorEmail ?? activity.actorAdminId ?? "system"} ·{" "}
                    {formatDate(activity.createdAt)}
                  </p>
                </div>
              ))}
              {account.activities.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No activity recorded.
                </p>
              ) : null}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
