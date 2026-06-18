"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  createEnterpriseAccount,
  type AdminMe,
  type EnterpriseAccountStatus,
} from "@/lib/api";

const SALES_STATUSES: EnterpriseAccountStatus[] = [
  "LEAD",
  "QUALIFIED",
  "PROPOSAL",
  "CONTRACTING",
];

export function EnterpriseCreateForm({ admin }: { admin: AdminMe }) {
  const router = useRouter();
  const { getToken } = useAuth();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const canCreate = admin.role === "SUPER_ADMIN" || admin.role === "SALES";

  async function requireToken(): Promise<string> {
    const token = await getToken();
    if (!token) throw new Error("No active session token.");
    return token;
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canCreate) return;
    setBusy(true);
    setMessage(null);
    const form = new FormData(event.currentTarget);
    const primaryContactEmail = String(
      form.get("primaryContactEmail") ?? "",
    ).trim();
    const primaryContactName = String(
      form.get("primaryContactName") ?? "",
    ).trim();
    const notes = String(form.get("notes") ?? "").trim();
    try {
      const token = await requireToken();
      await createEnterpriseAccount(token, {
        companyName: String(form.get("companyName") ?? "").trim(),
        status: String(form.get("status") ?? "LEAD") as EnterpriseAccountStatus,
        ownerAdminId: admin.adminId,
        primaryContactEmail: primaryContactEmail || null,
        primaryContactName: primaryContactName || null,
        notes: notes || null,
      });
      event.currentTarget.reset();
      setMessage("Enterprise account created.");
      router.refresh();
    } catch (err) {
      setMessage(
        err instanceof Error
          ? err.message
          : "Could not create enterprise account.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="h-fit border-border bg-card/85">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Plus className="h-4 w-4 text-red-600 dark:text-red-300" />
          New enterprise account
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Create sales-led accounts before a Clerk organization exists.
        </p>
      </CardHeader>
      <CardContent>
        {message ? (
          <div className="mb-4 rounded-sm border border-border bg-muted/40 px-3 py-2 text-sm">
            {message}
          </div>
        ) : null}
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="enterprise-company">Company</Label>
            <Input
              id="enterprise-company"
              name="companyName"
              required
              disabled={!canCreate || busy}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="enterprise-status">Stage</Label>
            <select
              id="enterprise-status"
              name="status"
              defaultValue="LEAD"
              disabled={!canCreate || busy}
              className="h-9 w-full rounded-sm border border-input bg-background/70 px-2.5 text-sm text-foreground"
            >
              {SALES_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="enterprise-contact-email">Contact email</Label>
            <Input
              id="enterprise-contact-email"
              name="primaryContactEmail"
              type="email"
              disabled={!canCreate || busy}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="enterprise-contact-name">Contact name</Label>
            <Input
              id="enterprise-contact-name"
              name="primaryContactName"
              disabled={!canCreate || busy}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="enterprise-notes">Notes</Label>
            <Textarea
              id="enterprise-notes"
              name="notes"
              disabled={!canCreate || busy}
            />
          </div>
          <Button
            type="submit"
            className="w-full"
            disabled={!canCreate || busy}
          >
            {canCreate ? "Create account" : "SALES required"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
