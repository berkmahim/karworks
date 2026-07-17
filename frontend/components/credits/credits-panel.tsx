"use client";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { Coins, Ticket, Loader2, Lock } from "lucide-react";
import { useLanguage } from "@/components/providers/language-provider";
import { useCredits } from "@/components/providers/credits-provider";
import {
  fetchCreditTransactions,
  redeemCoupon,
  type CreditTransaction,
} from "@/lib/api";
import type { MessageKey } from "@/lib/i18n";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

const ACCENT = "oklch(0.62 0.19 264)";

/** Self-contained credits + coupon UI. Used by /billing and recruiter settings. */
export function CreditsPanel() {
  const { t } = useLanguage();
  const { getToken } = useAuth();
  const { balance, refresh } = useCredits();
  const [code, setCode] = useState("");
  const [redeeming, setRedeeming] = useState(false);
  const [message, setMessage] = useState<{
    kind: "ok" | "error";
    text: string;
  } | null>(null);
  const [txns, setTxns] = useState<CreditTransaction[]>([]);
  const [loadingTxns, setLoadingTxns] = useState(true);

  const loadTxns = useCallback(async () => {
    const token = await getToken();
    if (!token) return;
    const page = await fetchCreditTransactions(token, { limit: 25 });
    setTxns(page.items);
    setLoadingTxns(false);
  }, [getToken]);

  useEffect(() => {
    void loadTxns();
  }, [loadTxns]);

  async function handleRedeem(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = code.trim();
    if (!trimmed || redeeming) return;
    setRedeeming(true);
    setMessage(null);
    const token = await getToken();
    if (!token) {
      setRedeeming(false);
      return;
    }
    const result = await redeemCoupon(token, trimmed);
    if (result.ok) {
      setMessage({
        kind: "ok",
        text: t("credits.redeem.success").replace(
          "{n}",
          String(result.creditsGranted),
        ),
      });
      setCode("");
      refresh();
      void loadTxns();
    } else {
      setMessage({ kind: "error", text: result.message });
    }
    setRedeeming(false);
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Balance + redeem */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="rounded-xl">
          <CardContent className="flex flex-col gap-3 p-6">
            <div className="flex items-center gap-2">
              <div
                className="flex h-8 w-8 items-center justify-center rounded-lg"
                style={{
                  background: `color-mix(in oklch, ${ACCENT} 10%, transparent)`,
                }}
              >
                <Coins className="h-4 w-4" style={{ color: ACCENT }} />
              </div>
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                {t("credits.balance")}
              </span>
            </div>
            <p className="text-4xl font-bold tabular-nums tracking-tight text-foreground">
              {balance ?? "—"}
              <span className="ml-2 text-sm font-normal text-muted-foreground">
                {t("credits.unit")}
              </span>
            </p>
          </CardContent>
        </Card>
        <Card className="rounded-xl">
          <CardContent className="flex flex-col gap-3 p-6">
            <div className="flex items-center gap-2">
              <div
                className="flex h-8 w-8 items-center justify-center rounded-lg"
                style={{
                  background: `color-mix(in oklch, ${ACCENT} 10%, transparent)`,
                }}
              >
                <Ticket className="h-4 w-4" style={{ color: ACCENT }} />
              </div>
              <span className="text-sm font-semibold text-foreground">
                {t("credits.redeem.title")}
              </span>
            </div>
            <form onSubmit={handleRedeem} className="flex gap-2">
              <input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder={t("credits.redeem.placeholder")}
                className="flex-1 rounded-lg border border-border bg-muted/30 px-3 py-2 text-sm uppercase tracking-wide text-foreground outline-none transition-colors focus:border-primary/40 focus:bg-card"
                autoCapitalize="characters"
                spellCheck={false}
              />
              <Button
                type="submit"
                disabled={redeeming || !code.trim()}
                className="rounded-lg"
              >
                {redeeming ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  t("credits.redeem.button")
                )}
              </Button>
            </form>
            {message && (
              <p
                className={
                  message.kind === "ok"
                    ? "text-xs text-success"
                    : "text-xs text-destructive"
                }
              >
                {message.text}
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Transaction history */}
      <Card className="rounded-xl">
        <CardContent className="flex flex-col gap-3 p-6">
          <h2 className="text-sm font-semibold text-foreground">
            {t("credits.history.title")}
          </h2>
          {loadingTxns ? (
            <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              {t("common.loading")}
            </div>
          ) : txns.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">
              {t("credits.history.empty")}
            </p>
          ) : (
            <div className="space-y-1">
              {txns.map((txn) => (
                <div
                  key={txn.id}
                  className="flex items-center justify-between gap-4 rounded-lg px-2 py-2.5 transition-colors hover:bg-muted/50"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {t(`credits.reason.${txn.reason}` as MessageKey)}
                      {txn.referenceType ? (
                        <span className="ml-1.5 text-xs text-muted-foreground">
                          · {txn.referenceType}
                        </span>
                      ) : null}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {new Date(txn.createdAt).toLocaleString(undefined, {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </p>
                  </div>
                  <span
                    className={`flex-shrink-0 text-sm font-bold tabular-nums ${txn.amount >= 0 ? "text-success" : "text-foreground"}`}
                  >
                    {txn.amount >= 0 ? `+${txn.amount}` : txn.amount}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Stripe placeholder */}
      <Card className="rounded-xl border-dashed">
        <CardContent className="flex items-center justify-between gap-4 p-6">
          <div className="flex flex-col gap-0.5">
            <span className="text-sm font-semibold text-foreground">
              {t("credits.buy.title")}
            </span>
            <span className="text-xs text-muted-foreground">
              {t("credits.buy.soon")}
            </span>
          </div>
          <Button variant="outline" disabled className="gap-2 rounded-lg">
            <Lock className="h-3.5 w-3.5" /> {t("credits.buy.title")}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
