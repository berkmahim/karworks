"use client";
import { useState, useTransition } from "react";
import { useAuth } from "@clerk/nextjs";
import { CheckCircle2, KeyRound, Plug, XCircle } from "lucide-react";
import {
  storeAtsCredentials,
  testAtsConnection,
  type AtsIntegration,
  type AtsProvider,
  type IntegrationStatus,
} from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { InfoHint } from "@/components/ui/info-hint";
const PROVIDERS: AtsProvider[] = ["GREENHOUSE", "LEVER", "ASHBY", "WORKABLE"];
const PROVIDER_LABELS: Record<AtsProvider, string> = {
  GREENHOUSE: "Greenhouse",
  LEVER: "Lever",
  ASHBY: "Ashby",
  WORKABLE: "Workable",
};
const STATUS_VARIANT: Record<
  IntegrationStatus,
  "default" | "outline" | "destructive"
> = {
  CONNECTED: "default",
  DISCONNECTED: "outline",
  ERROR: "destructive",
}; /** * Recruiter ATS control panel. Lets org-admins store (encrypt at rest) provider * API credentials and test the connection against the ATS sync engine. The * actual per-candidate "push to ATS" lives on the candidate detail page. * * Credentials are write-only: the input is cleared after save and the secret is * never returned by the API — we only surface a `hasCredentials` indicator. */
export function AtsIntegrationPanel({
  initial,
}: {
  initial: AtsIntegration[];
}) {
  const byProvider = new Map(initial.map((row) => [row.provider, row]));
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {" "}
      {PROVIDERS.map((provider) => (
        <ProviderRow
          key={provider}
          provider={provider}
          integration={byProvider.get(provider) ?? null}
        />
      ))}{" "}
    </div>
  );
}
function ProviderRow({
  provider,
  integration,
}: {
  provider: AtsProvider;
  integration: AtsIntegration | null;
}) {
  const { getToken } = useAuth();
  const [status, setStatus] = useState<IntegrationStatus>(
    integration?.status ?? "DISCONNECTED",
  );
  const [hasCredentials, setHasCredentials] = useState(
    integration?.hasCredentials ?? false,
  );
  const [lastError, setLastError] = useState<string | null>(
    integration?.lastError ?? null,
  );
  const [credential, setCredential] = useState("");
  const [testMessage, setTestMessage] = useState<string | null>(null);
  const [testOk, setTestOk] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const save = () => {
    if (!credential.trim()) return;
    setError(null);
    setTestMessage(null);
    setTestOk(null);
    startTransition(async () => {
      try {
        const token = await getToken();
        if (!token) throw new Error("Not authenticated");
        const row = await storeAtsCredentials(
          token,
          provider,
          credential.trim(),
        );
        setHasCredentials(row.hasCredentials);
        setStatus(row.status);
        setLastError(row.lastError);
        setCredential("");
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Could not save credentials",
        );
      }
    });
  };
  const test = () => {
    setError(null);
    startTransition(async () => {
      try {
        const token = await getToken();
        if (!token) throw new Error("Not authenticated");
        const result = await testAtsConnection(token, provider);
        setTestOk(result.ok);
        setTestMessage(result.message);
        setStatus(result.ok ? "CONNECTED" : "ERROR");
        if (!result.ok) setLastError(result.message);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Connection test failed");
      }
    });
  };
  const inputId = `ats-credential-${provider.toLowerCase()}`;
  return (
    <div className="rounded-sm border border-border bg-background/40 p-4">
      {" "}
      <div className="flex items-center justify-between gap-3">
        {" "}
        <p className="flex items-center gap-1 text-sm font-semibold text-foreground">
          {" "}
          {PROVIDER_LABELS[provider]}{" "}
          <InfoHint
            content={`Store an encrypted ${PROVIDER_LABELS[provider]} API key so you can push candidates to it. The key is write-only — it's never shown again after saving. Connected = test passed, Error = last test failed, Disconnected = no key yet.`}
          />{" "}
        </p>{" "}
        <Badge variant={STATUS_VARIANT[status]}>{status}</Badge>{" "}
      </div>{" "}
      <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
        {" "}
        <KeyRound className="h-3 w-3" />{" "}
        {hasCredentials ? "Credentials stored" : "No credentials yet"}{" "}
      </p>{" "}
      <div className="mt-3 space-y-2">
        {" "}
        <label htmlFor={inputId} className="sr-only">
          {" "}
          {PROVIDER_LABELS[provider]} API key{" "}
        </label>{" "}
        <Input
          id={inputId}
          type="password"
          autoComplete="off"
          placeholder={hasCredentials ? "Replace API key…" : "Paste API key…"}
          value={credential}
          disabled={pending}
          onChange={(event) => setCredential(event.target.value)}
        />{" "}
        <div className="flex flex-wrap gap-2">
          {" "}
          <Button
            size="sm"
            onClick={save}
            disabled={pending || !credential.trim()}
          >
            {" "}
            {hasCredentials ? "Replace credentials" : "Save credentials"}</Button>{" "}
          <Button
            size="sm"
            variant="outline"
            onClick={test}
            disabled={pending || !hasCredentials}
          >
            {" "}
            <Plug className="mr-1.5 h-3.5 w-3.5" /> Test connection</Button>{" "}
        </div>{" "}
      </div>{" "}
      {testMessage && (
        <p
          className={`mt-3 flex items-start gap-1.5 text-xs ${testOk ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}`}
        >
          {" "}
          {testOk ? (
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          ) : (
            <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          )}{" "}
          {testMessage}{" "}
        </p>
      )}{" "}
      {!testMessage && lastError && (
        <p className="mt-3 text-xs text-amber-600 dark:text-amber-400">
          {" "}
          Last error: {lastError}{" "}
        </p>
      )}{" "}
      {error && (
        <p className="mt-3 text-xs text-red-600 dark:text-red-400">{error}</p>
      )}{" "}
    </div>
  );
}
