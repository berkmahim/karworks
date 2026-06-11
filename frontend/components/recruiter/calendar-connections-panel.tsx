"use client";
import { useState, useTransition } from "react";
import { useAuth } from "@clerk/nextjs";
import { CalendarCheck2, ExternalLink, Unplug } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { InfoHint } from "@/components/ui/info-hint";
import {
  disconnectCalendarProvider,
  fetchCalendarConnectUrl,
  type CalendarConnection,
  type CalendarProvider,
} from "@/lib/api";
const PROVIDERS: CalendarProvider[] = ["GOOGLE", "MICROSOFT"];
const PROVIDER_LABELS: Record<CalendarProvider, string> = {
  GOOGLE: "Google Calendar",
  MICROSOFT: "Outlook Calendar",
};
export function CalendarConnectionsPanel({
  initial,
}: {
  initial: CalendarConnection[];
}) {
  const byProvider = new Map(initial.map((row) => [row.provider, row]));
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {" "}
      {PROVIDERS.map((provider) => (
        <CalendarProviderRow
          key={provider}
          provider={provider}
          initial={byProvider.get(provider) ?? null}
        />
      ))}{" "}
    </div>
  );
}
function CalendarProviderRow({
  provider,
  initial,
}: {
  provider: CalendarProvider;
  initial: CalendarConnection | null;
}) {
  const { getToken } = useAuth();
  const [connected, setConnected] = useState(initial?.connected ?? false);
  const [email, setEmail] = useState(initial?.email ?? null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const connect = () => {
    setError(null);
    startTransition(async () => {
      try {
        const token = await getToken();
        if (!token) throw new Error("Not authenticated");
        const url = await fetchCalendarConnectUrl(token, provider);
        window.location.href = url;
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Could not connect calendar",
        );
      }
    });
  };
  const disconnect = () => {
    setError(null);
    startTransition(async () => {
      try {
        const token = await getToken();
        if (!token) throw new Error("Not authenticated");
        await disconnectCalendarProvider(token, provider);
        setConnected(false);
        setEmail(null);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Could not disconnect calendar",
        );
      }
    });
  };
  return (
    <div className="rounded-sm border border-border bg-background/40 p-4">
      {" "}
      <div className="flex items-start justify-between gap-3">
        {" "}
        <div>
          {" "}
          <p className="flex items-center gap-1 text-sm font-semibold text-foreground">
            {" "}
            {PROVIDER_LABELS[provider]}{" "}
            <InfoHint content="Connect your recruiter calendar so scheduled interviews are written to your calendar and free/busy checks can warn about conflicts. Candidates still receive the portable ICS invite by email." />{" "}
          </p>{" "}
          <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
            {" "}
            <CalendarCheck2 className="h-3.5 w-3.5" />{" "}
            {connected ? (email ?? "Connected") : "Not connected"}{" "}
          </p>{" "}
        </div>{" "}
        <Badge variant={connected ? "default" : "outline"}>
          {" "}
          {connected ? "Connected" : "Disconnected"}{" "}
        </Badge>{" "}
      </div>{" "}
      <div className="mt-4 flex flex-wrap gap-2">
        {" "}
        <Button
          size="sm"
          onClick={connect}
          disabled={pending}
          className="gap-2"
        >
          {" "}
          <ExternalLink className="h-3.5 w-3.5" />{" "}
          {connected ? "Reconnect" : "Connect"}</Button>{" "}
        {connected && (
          <Button
            size="sm"
            variant="outline"
            onClick={disconnect}
            disabled={pending}
            className="gap-2"
          >
            {" "}
            <Unplug className="h-3.5 w-3.5" /> Disconnect</Button>
        )}{" "}
      </div>{" "}
      {error && (
        <p className="mt-3 text-xs text-red-600 dark:text-red-400">{error}</p>
      )}{" "}
    </div>
  );
}
