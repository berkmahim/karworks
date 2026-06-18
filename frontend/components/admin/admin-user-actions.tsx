"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  adjustAdminUserCredits,
  updateAdminUserRole,
  updateAdminUserStatus,
  type AdminMe,
  type AdminUserDetail,
  type PlatformUserRole,
  type UserAccountStatus,
} from "@/lib/api";
import { isSuperAdmin } from "@/lib/admin";
export function AdminUserActions({
  user,
  currentAdmin,
}: {
  user: AdminUserDetail;
  currentAdmin: AdminMe;
}) {
  const router = useRouter();
  const { getToken } = useAuth();
  const canWrite = isSuperAdmin(currentAdmin);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  async function requireToken(): Promise<string> {
    const token = await getToken();
    if (!token) throw new Error("No active session token.");
    return token;
  }
  async function onRoleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canWrite) return;
    setBusy(true);
    setMessage(null);
    const form = new FormData(event.currentTarget);
    try {
      const token = await requireToken();
      await updateAdminUserRole(
        token,
        user.id,
        String(form.get("role") ?? user.role) as PlatformUserRole,
      );
      setMessage("User role updated.");
      router.refresh();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Could not update role.");
    } finally {
      setBusy(false);
    }
  }
  async function onCreditsSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canWrite) return;
    setBusy(true);
    setMessage(null);
    const form = new FormData(event.currentTarget);
    try {
      const token = await requireToken();
      await adjustAdminUserCredits(token, user.id, {
        amount: Number(form.get("amount") ?? 0),
        note: String(form.get("note") ?? "") || undefined,
      });
      event.currentTarget.reset();
      setMessage("Credit balance adjusted.");
      router.refresh();
    } catch (err) {
      setMessage(
        err instanceof Error ? err.message : "Could not adjust credits.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function onStatusSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canWrite) return;
    setBusy(true);
    setMessage(null);
    const form = new FormData(event.currentTarget);
    try {
      const token = await requireToken();
      await updateAdminUserStatus(token, user.id, {
        status: String(form.get("status") ?? user.status) as UserAccountStatus,
        reason: String(form.get("reason") ?? "") || undefined,
      });
      setMessage("User status updated.");
      router.refresh();
    } catch (err) {
      setMessage(
        err instanceof Error ? err.message : "Could not update status.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-5">
      {" "}
      {message ? (
        <div className="rounded-sm border border-border bg-muted/40 px-3 py-2 text-sm">
          {" "}
          {message}{" "}
        </div>
      ) : null}{" "}
      <form onSubmit={onRoleSubmit} className="space-y-3">
        {" "}
        <div className="space-y-1.5">
          {" "}
          <Label htmlFor="admin-user-role">Product role</Label>{" "}
          <select
            id="admin-user-role"
            name="role"
            defaultValue={user.role}
            disabled={!canWrite || busy}
            className="h-9 w-full rounded-sm border border-input bg-background/70 px-2.5 text-sm text-foreground"
          >
            {" "}
            <option value="CANDIDATE">CANDIDATE</option>{" "}
            <option value="RECRUITER">RECRUITER</option>{" "}
          </select>{" "}
        </div>{" "}
        <Button type="submit" variant="outline" disabled={!canWrite || busy}>
          {" "}
          {canWrite ? "Update role" : "SUPER_ADMIN required"}
        </Button>{" "}
      </form>{" "}
      <form
        onSubmit={onStatusSubmit}
        className="space-y-3 border-t border-border pt-5"
      >
        {" "}
        <div className="space-y-1.5">
          {" "}
          <Label htmlFor="admin-user-status">Account status</Label>{" "}
          <select
            id="admin-user-status"
            name="status"
            defaultValue={user.status}
            disabled={!canWrite || busy}
            className="h-9 w-full rounded-sm border border-input bg-background/70 px-2.5 text-sm text-foreground"
          >
            {" "}
            <option value="ACTIVE">ACTIVE</option>{" "}
            <option value="SUSPENDED">SUSPENDED</option>{" "}
          </select>{" "}
        </div>{" "}
        <div className="space-y-1.5">
          {" "}
          <Label htmlFor="admin-user-suspension-reason">
            Suspension reason
          </Label>{" "}
          <Textarea
            id="admin-user-suspension-reason"
            name="reason"
            defaultValue={user.suspensionReason ?? ""}
            placeholder="Required operational context when suspending"
            disabled={!canWrite || busy}
          />{" "}
        </div>{" "}
        <Button type="submit" variant="outline" disabled={!canWrite || busy}>
          {" "}
          {canWrite ? "Update status" : "SUPER_ADMIN required"}
        </Button>{" "}
      </form>{" "}
      <form onSubmit={onCreditsSubmit} className="space-y-3">
        {" "}
        <div className="space-y-1.5">
          {" "}
          <Label htmlFor="admin-credit-amount">Credit adjustment</Label>{" "}
          <Input
            id="admin-credit-amount"
            name="amount"
            type="number"
            placeholder="25 or -10"
            disabled={!canWrite || busy}
            required
          />{" "}
        </div>{" "}
        <div className="space-y-1.5">
          {" "}
          <Label htmlFor="admin-credit-note">Internal note</Label>{" "}
          <Textarea
            id="admin-credit-note"
            name="note"
            placeholder="Why this adjustment is being made"
            disabled={!canWrite || busy}
          />{" "}
        </div>{" "}
        <Button type="submit" disabled={!canWrite || busy}>
          {" "}
          {canWrite ? "Apply adjustment" : "SUPER_ADMIN required"}
        </Button>{" "}
      </form>{" "}
    </div>
  );
}
