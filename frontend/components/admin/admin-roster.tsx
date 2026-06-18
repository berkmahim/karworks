"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { Mail, Trash2, UserPlus } from "lucide-react";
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
import {
  createPlatformAdmin,
  deletePlatformAdmin,
  updatePlatformAdmin,
  type AdminMe,
  type PlatformAdminRole,
  type PlatformAdminStatus,
  type PlatformAdminUser,
} from "@/lib/api";
import { isSuperAdmin } from "@/lib/admin";

const ADMIN_ROLES: PlatformAdminRole[] = [
  "SUPPORT",
  "SALES",
  "OPERATIONS",
  "SUPER_ADMIN",
];

const ADMIN_STATUSES: PlatformAdminStatus[] = [
  "INVITED",
  "ACTIVE",
  "SUSPENDED",
];

function adminKey(admin: PlatformAdminUser): string {
  return admin.id ?? admin.clerkUserId ?? admin.email ?? "env-admin";
}

function formatDate(value: string | null): string {
  return value
    ? new Date(value).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "—";
}

export function AdminRoster({
  admins,
  currentAdmin,
}: {
  admins: PlatformAdminUser[];
  currentAdmin: AdminMe;
}) {
  const router = useRouter();
  const { getToken } = useAuth();
  const canWrite = isSuperAdmin(currentAdmin);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const sortedAdmins = useMemo(
    () =>
      [...admins].sort((a, b) =>
        `${a.role}:${a.email ?? a.clerkUserId ?? ""}`.localeCompare(
          `${b.role}:${b.email ?? b.clerkUserId ?? ""}`,
        ),
      ),
    [admins],
  );

  async function requireToken(): Promise<string> {
    const token = await getToken();
    if (!token) throw new Error("No active session token.");
    return token;
  }

  async function handleCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canWrite) return;
    setError(null);
    setBusyId("new");
    const form = new FormData(event.currentTarget);
    try {
      const token = await requireToken();
      await createPlatformAdmin(token, {
        email: String(form.get("email") ?? ""),
        role: String(form.get("role") ?? "SUPPORT") as PlatformAdminRole,
        notify: form.get("notify") === "on",
      });
      event.currentTarget.reset();
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not invite admin.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleUpdate(
    event: React.FormEvent<HTMLFormElement>,
    admin: PlatformAdminUser,
  ) {
    event.preventDefault();
    if (!canWrite || !admin.id) return;
    setError(null);
    setBusyId(admin.id);
    const form = new FormData(event.currentTarget);
    const status = String(form.get("status") ?? admin.status);
    const reason = String(form.get("suspensionReason") ?? "").trim();
    try {
      const token = await requireToken();
      await updatePlatformAdmin(token, admin.id, {
        role: String(form.get("role") ?? admin.role) as PlatformAdminRole,
        status: status as PlatformAdminStatus,
        email: String(form.get("email") ?? "") || null,
        suspensionReason: reason || null,
      });
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update admin.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(admin: PlatformAdminUser) {
    if (!canWrite || !admin.id) return;
    setError(null);
    setBusyId(admin.id);
    try {
      const token = await requireToken();
      await deletePlatformAdmin(token, admin.id);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete admin.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
      <Card className="border-border bg-card/85">
        <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Admin roster</CardTitle>
            <p className="mt-1 text-sm text-muted-foreground">
              Platform admins are invited by email and linked to Clerk on first
              verified login. Product users and tenant admins are not part of
              this roster.
            </p>
          </div>
          <Badge variant={canWrite ? "default" : "secondary"}>
            {canWrite ? "SUPER_ADMIN" : "Read-only"}
          </Badge>
        </CardHeader>
        <CardContent className="space-y-4">
          {error ? (
            <div className="rounded-sm border border-destructive/25 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </div>
          ) : null}
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Admin</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Linked</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedAdmins.map((admin) => {
                const key = adminKey(admin);
                const editable =
                  canWrite && admin.source === "db" && !!admin.id;
                const isBusy = busyId === admin.id;
                return (
                  <TableRow key={key}>
                    <TableCell>
                      <form
                        id={`admin-${key}`}
                        onSubmit={(event) => void handleUpdate(event, admin)}
                        className="space-y-2"
                      >
                        <Input
                          name="email"
                          type="email"
                          defaultValue={admin.email ?? ""}
                          disabled={!editable || isBusy}
                          placeholder="operator@karworks.ai"
                          aria-label={`Email for ${admin.email ?? key}`}
                          className="min-w-[220px]"
                        />
                        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                          <span className="font-mono">
                            {admin.id ?? admin.clerkUserId ?? "env"}
                          </span>
                          {admin.source === "env" ? (
                            <Badge variant="secondary">env</Badge>
                          ) : null}
                          {admin.invitationId ? (
                            <Badge variant="outline">invited</Badge>
                          ) : null}
                        </div>
                        <Input
                          name="suspensionReason"
                          defaultValue={admin.suspensionReason ?? ""}
                          disabled={!editable || isBusy}
                          placeholder="Suspension reason"
                          aria-label={`Suspension reason for ${admin.email ?? key}`}
                        />
                      </form>
                    </TableCell>
                    <TableCell>
                      <select
                        name="role"
                        form={`admin-${key}`}
                        defaultValue={admin.role}
                        disabled={!editable || isBusy}
                        className="h-9 rounded-sm border border-input bg-background/70 px-2.5 text-sm text-foreground"
                        aria-label={`Role for ${admin.email ?? key}`}
                      >
                        {ADMIN_ROLES.map((role) => (
                          <option key={role} value={role}>
                            {role}
                          </option>
                        ))}
                      </select>
                    </TableCell>
                    <TableCell>
                      <select
                        name="status"
                        form={`admin-${key}`}
                        defaultValue={admin.status}
                        disabled={!editable || isBusy}
                        className="h-9 rounded-sm border border-input bg-background/70 px-2.5 text-sm text-foreground"
                        aria-label={`Status for ${admin.email ?? key}`}
                      >
                        {ADMIN_STATUSES.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={admin.authLinked ? "default" : "secondary"}
                      >
                        {admin.authLinked ? "Linked" : "Pending"}
                      </Badge>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {admin.invitationAcceptedAt
                          ? `Accepted ${formatDate(admin.invitationAcceptedAt)}`
                          : admin.invitationSentAt
                            ? `Sent ${formatDate(admin.invitationSentAt)}`
                            : "No invite metadata"}
                      </p>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatDate(admin.createdAt)}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-2">
                        <Button
                          type="submit"
                          form={`admin-${key}`}
                          variant="outline"
                          size="sm"
                          disabled={!editable || isBusy}
                        >
                          Save
                        </Button>
                        <Button
                          type="button"
                          variant="destructive"
                          size="icon-sm"
                          disabled={!editable || isBusy}
                          aria-label={`Remove ${admin.email ?? key}`}
                          onClick={() => void handleDelete(admin)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
              {sortedAdmins.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="py-10 text-center text-muted-foreground"
                  >
                    No platform admins have been invited yet.
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <Card className="h-fit border-border bg-card/85">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserPlus className="h-4 w-4 text-red-600 dark:text-red-300" />
            Invite admin
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            SUPER_ADMIN invites a platform operator by email. The account links
            automatically after the first verified Clerk login.
          </p>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="email"
                  name="email"
                  type="email"
                  placeholder="operator@karworks.ai"
                  className="pl-9"
                  required
                  disabled={!canWrite || busyId === "new"}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="role">Role</Label>
              <select
                id="role"
                name="role"
                defaultValue="SUPPORT"
                disabled={!canWrite || busyId === "new"}
                className="h-9 w-full rounded-sm border border-input bg-background/70 px-2.5 text-sm text-foreground"
              >
                {ADMIN_ROLES.map((role) => (
                  <option key={role} value={role}>
                    {role}
                  </option>
                ))}
              </select>
            </div>
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              <input
                name="notify"
                type="checkbox"
                defaultChecked
                disabled={!canWrite || busyId === "new"}
              />
              Send Clerk invitation email
            </label>
            <Button type="submit" className="w-full" disabled={!canWrite}>
              {canWrite ? "Send invitation" : "SUPER_ADMIN required"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
