"use client";

import { motion } from "framer-motion";
import { Coins } from "lucide-react";
import { useLanguage } from "@/components/providers/language-provider";
import { CreditsPanel } from "@/components/credits/credits-panel";

const ACCENT = "oklch(0.62 0.19 264)";
const ACCENT_2 = "oklch(0.58 0.16 296)";

export default function BillingPage() {
  const { t } = useLanguage();
  return (
    <div
      className="flex flex-col gap-6"
      style={{
        ["--kw-accent" as string]: ACCENT,
        ["--kw-accent-2" as string]: ACCENT_2,
      }}
    >
      <motion.section
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="relative overflow-hidden rounded-xl border border-border bg-card p-6 sm:p-8"
      >
        <div
          className="absolute -right-12 -top-12 h-48 w-48 rounded-full opacity-20 blur-3xl"
          style={{
            background: `linear-gradient(135deg, ${ACCENT}, ${ACCENT_2})`,
          }}
          aria-hidden
        />
        <div className="relative flex items-center gap-3">
          <div
            className="flex h-10 w-10 items-center justify-center rounded-lg"
            style={{
              background: `color-mix(in oklch, ${ACCENT} 10%, transparent)`,
            }}
          >
            <Coins className="h-5 w-5" style={{ color: ACCENT }} />
          </div>
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              {t("credits.title")}
            </p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">
              <span className="kw-gradient-text">{t("credits.title")}</span>
            </h1>
          </div>
        </div>
        <p className="relative mt-4 max-w-2xl text-sm leading-6 text-muted-foreground">
          {t("credits.subtitle")}
        </p>
      </motion.section>
      <CreditsPanel />
    </div>
  );
}
