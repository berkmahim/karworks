"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { Trash2, UserPlus } from "lucide-react";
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
  type PlatformAdminUser,
} from "@/lib/api";
import { isSuperAdmin } from "@/lib/admin";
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
        `${a.role}:${a.email ?? a.clerkUserId}`.localeCompare(
          `${b.role}:${b.email ?? b.clerkUserId}`,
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
        clerkUserId: String(form.get("clerkUserId") ?? ""),
        role: String(form.get("role") ?? "SUPPORT") as PlatformAdminRole,
        email: String(form.get("email") ?? "") || undefined,
      });
      event.currentTarget.reset();
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create admin.");
    } finally {
      setBusyId(null);
    }
  }
  async function handleUpdate(
    event: React.FormEvent<HTMLFormElement>,
    clerkUserId: string,
  ) {
    event.preventDefault();
    if (!canWrite) return;
    setError(null);
    setBusyId(clerkUserId);
    const form = new FormData(event.currentTarget);
    try {
      const token = await requireToken();
      await updatePlatformAdmin(token, clerkUserId, {
        role: String(form.get("role") ?? "SUPPORT") as PlatformAdminRole,
        email: String(form.get("email") ?? "") || null,
      });
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update admin.");
    } finally {
      setBusyId(null);
    }
  }
  async function handleDelete(clerkUserId: string) {
    if (!canWrite) return;
    setError(null);
    setBusyId(clerkUserId);
    try {
      const token = await requireToken();
      await deletePlatformAdmin(token, clerkUserId);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete admin.");
    } finally {
      setBusyId(null);
    }
  }
  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
      {" "}
      <Card className="border-border bg-card/85">
        {" "}
        <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          {" "}
          <div>
            {" "}
            <CardTitle>Admin roster</CardTitle>{" "}
            <p className="mt-1 text-sm text-muted-foreground">
              {" "}
              Database-backed platform admins. Env break-glass users from
              ADMIN_USER_IDS are not editable here.{" "}
            </p>{" "}
          </div>{" "}
          <Badge variant={canWrite ? "default" : "secondary"}>
            {" "}
            {canWrite ? "SUPER_ADMIN" : "Read-only support"}{" "}
          </Badge>{" "}
        </CardHeader>{" "}
        <CardContent className="space-y-4">
          {" "}
          {error ? (
            <div className="rounded-sm border border-destructive/25 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {" "}
              {error}{" "}
            </div>
          ) : null}{" "}
          <Table>
            
            <TableHeader>
              
              <TableRow>
                
                <TableHead>Clerk user</TableHead> <TableHead>Email</TableHead>
                <TableHead>Role</TableHead> <TableHead>Created</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              
              {sortedAdmins.map((admin) => (
                <TableRow key={admin.clerkUserId}>
                  
                  <TableCell className="font-mono text-xs">
                    {" "}
                    <div className="flex items-center gap-2">
                      {" "}
                      <span>{admin.clerkUserId}</span>{" "}
                      {admin.source === "env" ? (
                        <Badge
                          variant="secondary"
                          className="text-[10px] uppercase"
                          title="Break-glass admin from ADMIN_USER_IDS — managed via env, not editable here."
                        >
                          {" "}
                          env{" "}
                        </Badge>
                      ) : null}{" "}
                    </div>{" "}
                  </TableCell>
                  <TableCell>
                    {" "}
                    <form
                      id={`admin-${admin.clerkUserId}`}
                      onSubmit={(event) =>
                        void handleUpdate(event, admin.clerkUserId)
                      }
                      className="flex items-center gap-2"
                    >
                      {" "}
                      <Input
                        name="email"
                        defaultValue={admin.email ?? ""}
                        disabled={
                          !canWrite ||
                          busyId === admin.clerkUserId ||
                          admin.source === "env"
                        }
                        placeholder="operator@karworks.ai"
                        aria-label={`Email for ${admin.clerkUserId}`}
                        className="min-w-[220px]"
                      />{" "}
                    </form>{" "}
                  </TableCell>
                  <TableCell>
                    {" "}
                    <select
                      name="role"
                      form={`admin-${admin.clerkUserId}`}
                      defaultValue={admin.role}
                      disabled={
                        !canWrite ||
                        busyId === admin.clerkUserId ||
                        admin.source === "env"
                      }
                      className="h-9 rounded-sm border border-input bg-background/70 px-2.5 text-sm text-foreground"
                      aria-label={`Role for ${admin.clerkUserId}`}
                    >
                      {" "}
                      <option value="SUPPORT">SUPPORT</option>{" "}
                      <option value="SUPER_ADMIN">SUPER_ADMIN</option>{" "}
                    </select>{" "}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {" "}
                    {admin.createdAt
                      ? new Date(admin.createdAt).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })
                      : "—"}{" "}
                  </TableCell>
                  <TableCell>
                    {" "}
                    <div className="flex justify-end gap-2">
                      {" "}
                      <Button
                        type="submit"
                        form={`admin-${admin.clerkUserId}`}
                        variant="outline"
                        size="sm"
                        disabled={
                          !canWrite ||
                          busyId === admin.clerkUserId ||
                          admin.source === "env"
                        }
                      >
                        {" "}
                        Save</Button>{" "}
                      <Button
                        type="button"
                        variant="destructive"
                        size="icon-sm"
                        disabled={
                          !canWrite ||
                          busyId === admin.clerkUserId ||
                          admin.source === "env"
                        }
                        aria-label={`Remove ${admin.clerkUserId}`}
                        onClick={() => void handleDelete(admin.clerkUserId)}
                      >
                        {" "}
                        <Trash2 className="h-4 w-4" /></Button>{" "}
                    </div>{" "}
                  </TableCell>
                </TableRow>
              ))}
              {sortedAdmins.length === 0 ? (
                <TableRow>
                  
                  <TableCell
                    colSpan={5}
                    className="py-10 text-center text-muted-foreground"
                  >
                    {" "}
                    No database-backed platform admins yet.{" "}
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>{" "}
        </CardContent>{" "}
      </Card>{" "}
      <Card className="h-fit border-border bg-card/85">
        {" "}
        <CardHeader>
          {" "}
          <CardTitle className="flex items-center gap-2">
            {" "}
            <UserPlus className="h-4 w-4 text-red-600 dark:text-red-300" /> Add
            admin{" "}
          </CardTitle>{" "}
          <p className="text-sm text-muted-foreground">
            {" "}
            SUPER_ADMIN can grant persistent panel access after the first
            break-glass login.{" "}
          </p>{" "}
        </CardHeader>{" "}
        <CardContent>
          {" "}
          <form onSubmit={handleCreate} className="space-y-4">
            {" "}
            <div className="space-y-1.5">
              {" "}
              <Label htmlFor="clerkUserId">Clerk user ID</Label>{" "}
              <Input
                id="clerkUserId"
                name="clerkUserId"
                placeholder="user_..."
                required
                disabled={!canWrite || busyId === "new"}
              />{" "}
            </div>{" "}
            <div className="space-y-1.5">
              {" "}
              <Label htmlFor="email">Email</Label>{" "}
              <Input
                id="email"
                name="email"
                type="email"
                placeholder="support@karworks.ai"
                disabled={!canWrite || busyId === "new"}
              />{" "}
            </div>{" "}
            <div className="space-y-1.5">
              {" "}
              <Label htmlFor="role">Role</Label>{" "}
              <select
                id="role"
                name="role"
                defaultValue="SUPPORT"
                disabled={!canWrite || busyId === "new"}
                className="h-9 w-full rounded-sm border border-input bg-background/70 px-2.5 text-sm text-foreground"
              >
                {" "}
                <option value="SUPPORT">SUPPORT</option>{" "}
                <option value="SUPER_ADMIN">SUPER_ADMIN</option>{" "}
              </select>{" "}
            </div>{" "}
            <Button type="submit" className="w-full" disabled={!canWrite}>
              {" "}
              {canWrite ? "Grant access" : "SUPER_ADMIN required"}</Button>{" "}
          </form>{" "}
        </CardContent>{" "}
      </Card>{" "}
    </div>
  );
}
