"use client";
import { useLanguage } from "@/components/providers/language-provider";
import { CreditsPanel } from "@/components/credits/credits-panel";
export default function BillingPage() {
  const { t } = useLanguage();
  return (
    <div className="flex flex-col gap-6">
      {" "}
      <div>
        {" "}
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          {" "}
          {t("credits.title")}{" "}
        </h1>{" "}
        <p className="mt-1 text-sm text-muted-foreground">
          {" "}
          {t("credits.subtitle")}{" "}
        </p>{" "}
      </div>{" "}
      <CreditsPanel />{" "}
    </div>
  );
}
