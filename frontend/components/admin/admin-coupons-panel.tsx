"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { Plus, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  createAdminCoupon,
  deactivateAdminCoupon,
  updateAdminCoupon,
  type AdminCoupon,
  type AdminMe,
} from "@/lib/api";
import { isSuperAdmin } from "@/lib/admin";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
export function AdminCouponsPanel({
  coupons,
  currentAdmin,
}: {
  coupons: AdminCoupon[];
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
  async function onCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canWrite) return;
    setBusy(true);
    setMessage(null);
    const form = new FormData(event.currentTarget);
    try {
      const token = await requireToken();
      const code = String(form.get("code") ?? "").trim();
      const maxRedemptions = String(form.get("maxRedemptions") ?? "").trim();
      const note = String(form.get("note") ?? "").trim();
      await createAdminCoupon(token, {
        code: code || undefined,
        credits: Number(form.get("credits") ?? 0),
        maxRedemptions: maxRedemptions ? Number(maxRedemptions) : undefined,
        note: note || undefined,
      });
      event.currentTarget.reset();
      setMessage("Coupon created.");
      router.refresh();
    } catch (err) {
      setMessage(
        err instanceof Error ? err.message : "Could not create coupon.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function onDeactivate(id: string) {
    if (!canWrite) return;
    setBusy(true);
    setMessage(null);
    try {
      const token = await requireToken();
      await deactivateAdminCoupon(token, id);
      setMessage("Coupon deactivated.");
      router.refresh();
    } catch (err) {
      setMessage(
        err instanceof Error ? err.message : "Could not deactivate coupon.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function onUpdate(
    event: React.FormEvent<HTMLFormElement>,
    coupon: AdminCoupon,
  ) {
    event.preventDefault();
    if (!canWrite) return;
    setBusy(true);
    setMessage(null);
    const form = new FormData(event.currentTarget);
    const maxRedemptions = String(form.get("maxRedemptions") ?? "").trim();
    const note = String(form.get("note") ?? "").trim();
    try {
      const token = await requireToken();
      await updateAdminCoupon(token, coupon.id, {
        maxRedemptions: maxRedemptions ? Number(maxRedemptions) : null,
        note: note || null,
        active: form.get("active") === "true",
      });
      setMessage("Coupon updated.");
      router.refresh();
    } catch (err) {
      setMessage(
        err instanceof Error ? err.message : "Could not update coupon.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
      {" "}
      <Card className="border-border bg-card/85">
        {" "}
        <CardHeader>
          {" "}
          <CardTitle>Coupons</CardTitle>{" "}
          <p className="text-sm text-muted-foreground">
            {" "}
            Active and inactive coupon codes. Redemptions are capped by the
            backend, not by this UI.{" "}
          </p>{" "}
        </CardHeader>{" "}
        <CardContent className="p-0">
          {" "}
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Credits</TableHead>
                <TableHead>Redeemed</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Note</TableHead>
                <TableHead>Limit</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {coupons.map((coupon) => (
                <TableRow key={coupon.id}>
                  <TableCell className="font-mono text-xs">
                    {" "}
                    {coupon.code}{" "}
                  </TableCell>
                  <TableCell>{coupon.credits}</TableCell>
                  <TableCell>
                    {" "}
                    {coupon.redemptionCount}{" "}
                    {coupon.maxRedemptions
                      ? ` / ${coupon.maxRedemptions}`
                      : ""}{" "}
                  </TableCell>
                  <TableCell>
                    <select
                      name="active"
                      form={`coupon-${coupon.id}`}
                      defaultValue={String(coupon.active)}
                      disabled={!canWrite || busy}
                      className="h-9 rounded-sm border border-input bg-background/70 px-2.5 text-sm text-foreground"
                    >
                      <option value="true">Active</option>
                      <option value="false">Inactive</option>
                    </select>
                  </TableCell>
                  <TableCell className="max-w-[260px]">
                    <form
                      id={`coupon-${coupon.id}`}
                      onSubmit={(event) => void onUpdate(event, coupon)}
                    >
                      <Input
                        name="note"
                        defaultValue={coupon.note ?? ""}
                        disabled={!canWrite || busy}
                        placeholder="Internal note"
                      />
                    </form>
                  </TableCell>
                  <TableCell>
                    <Input
                      name="maxRedemptions"
                      form={`coupon-${coupon.id}`}
                      type="number"
                      min={coupon.redemptionCount}
                      defaultValue={coupon.maxRedemptions ?? ""}
                      disabled={!canWrite || busy}
                      className="w-28"
                    />
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button
                        type="submit"
                        form={`coupon-${coupon.id}`}
                        variant="outline"
                        size="sm"
                        disabled={!canWrite || busy}
                      >
                        Save
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        disabled={!canWrite || busy || !coupon.active}
                        onClick={() => void onDeactivate(coupon.id)}
                      >
                        <XCircle className="h-4 w-4" /> Disable
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {coupons.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="py-12 text-center text-muted-foreground"
                  >
                    {" "}
                    No coupons yet.{" "}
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
            <Plus className="h-4 w-4 text-red-600 dark:text-red-300" /> Create
            coupon{" "}
          </CardTitle>{" "}
          <p className="text-sm text-muted-foreground">
            {" "}
            Leave code empty to generate a high-entropy code.{" "}
          </p>{" "}
        </CardHeader>{" "}
        <CardContent>
          {" "}
          {message ? (
            <div className="mb-4 rounded-sm border border-border bg-muted/40 px-3 py-2 text-sm">
              {" "}
              {message}{" "}
            </div>
          ) : null}{" "}
          <form onSubmit={onCreate} className="space-y-4">
            {" "}
            <div className="space-y-1.5">
              {" "}
              <Label htmlFor="coupon-code">Code</Label>{" "}
              <Input
                id="coupon-code"
                name="code"
                placeholder="LAUNCH2026"
              />{" "}
            </div>{" "}
            <div className="space-y-1.5">
              {" "}
              <Label htmlFor="coupon-credits">Credits</Label>{" "}
              <Input
                id="coupon-credits"
                name="credits"
                type="number"
                min={1}
                required
                disabled={!canWrite || busy}
              />{" "}
            </div>{" "}
            <div className="space-y-1.5">
              {" "}
              <Label htmlFor="coupon-max">Max redemptions</Label>{" "}
              <Input
                id="coupon-max"
                name="maxRedemptions"
                type="number"
                min={1}
                disabled={!canWrite || busy}
              />{" "}
            </div>{" "}
            <div className="space-y-1.5">
              {" "}
              <Label htmlFor="coupon-note">Internal note</Label>{" "}
              <Textarea
                id="coupon-note"
                name="note"
                disabled={!canWrite || busy}
              />{" "}
            </div>{" "}
            <Button
              type="submit"
              className="w-full"
              disabled={!canWrite || busy}
            >
              {" "}
              {canWrite ? "Create coupon" : "SUPER_ADMIN required"}
            </Button>{" "}
          </form>{" "}
        </CardContent>{" "}
      </Card>{" "}
    </div>
  );
}
