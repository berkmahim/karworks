"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  updatePlatformSetting,
  type AdminMe,
  type PlatformSettingView,
} from "@/lib/api";
import { isSuperAdmin } from "@/lib/admin";
export function PlatformSettingsPanel({
  settings,
  currentAdmin,
}: {
  settings: PlatformSettingView[];
  currentAdmin: AdminMe;
}) {
  const router = useRouter();
  const { getToken } = useAuth();
  const canWrite = isSuperAdmin(currentAdmin);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  async function toggle(setting: PlatformSettingView) {
    if (!canWrite) return;
    setBusyKey(setting.key);
    setMessage(null);
    try {
      const token = await getToken();
      if (!token) throw new Error("No active session token.");
      await updatePlatformSetting(token, setting.key, !setting.value);
      setMessage(`${setting.label} updated.`);
      router.refresh();
    } catch (err) {
      setMessage(
        err instanceof Error ? err.message : "Could not update setting.",
      );
    } finally {
      setBusyKey(null);
    }
  }
  return (
    <div className="space-y-4">
      {" "}
      {message ? (
        <div className="rounded-sm border border-border bg-muted/40 px-3 py-2 text-sm">
          {" "}
          {message}{" "}
        </div>
      ) : null}{" "}
      {settings.map((setting) => (
        <Card key={setting.key} className="border-border bg-card/85">
          {" "}
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            {" "}
            <div>
              {" "}
              <CardTitle className="text-base">{setting.label}</CardTitle>{" "}
              <p className="mt-1 text-sm leading-6 text-muted-foreground">
                {" "}
                {setting.description}{" "}
              </p>{" "}
            </div>{" "}
            <Button
              type="button"
              variant={setting.value ? "destructive" : "outline"}
              disabled={!canWrite || busyKey === setting.key}
              onClick={() => void toggle(setting)}
            >
              {" "}
              {setting.value ? "Disable" : "Enable"}</Button>{" "}
          </CardHeader>{" "}
          <CardContent>
            {" "}
            <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
              {" "}
              <span className="rounded-full border border-border px-2 py-1">
                {" "}
                key: {setting.key}{" "}
              </span>{" "}
              <span className="rounded-full border border-border px-2 py-1">
                {" "}
                value: {String(setting.value)}{" "}
              </span>{" "}
              <span className="rounded-full border border-border px-2 py-1">
                {" "}
                {setting.overridden ? "DB override" : "default/env value"}{" "}
              </span>{" "}
            </div>{" "}
          </CardContent>{" "}
        </Card>
      ))}{" "}
      {settings.length === 0 ? (
        <div className="rounded-sm border border-border bg-card/85 p-8 text-center text-sm text-muted-foreground">
          {" "}
          No runtime settings are registered.{" "}
        </div>
      ) : null}{" "}
    </div>
  );
}
