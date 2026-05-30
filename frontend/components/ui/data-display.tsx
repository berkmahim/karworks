import * as React from "react";
import { cn } from "@/lib/utils";
import { InfoHint } from "@/components/ui/info-hint";

function DataPanel({
  className,
  children,
  ...props
}: React.ComponentProps<"section">) {
  return (
    <section
      className={cn(
        "overflow-hidden rounded-2xl border border-border bg-card/90 shadow-[0_28px_120px_rgb(15_23_42_/_0.08)] dark:bg-card/80 dark:shadow-[0_28px_120px_rgb(0_0_0_/_0.22)]",
        className,
      )}
      {...props}
    >
      {children}
    </section>
  );
}

function DataPanelHeader({
  className,
  children,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "flex flex-col gap-4 border-b border-border bg-muted/35 px-5 py-4 sm:flex-row sm:items-start sm:justify-between sm:px-6",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

function DataPanelTitle({
  eyebrow,
  title,
  description,
  hint,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  /** Optional helper text shown via an "i" icon next to the title. */
  hint?: React.ReactNode;
}) {
  return (
    <div>
      {eyebrow ? (
        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-primary">
          {eyebrow}
        </p>
      ) : null}
      <h3 className="mt-1 flex items-center gap-1.5 text-base font-semibold tracking-tight text-foreground">
        {title}
        {hint ? <InfoHint content={hint} label={`About ${title}`} /> : null}
      </h3>
      {description ? (
        <p className="mt-1 text-sm leading-5 text-muted-foreground">
          {description}
        </p>
      ) : null}
    </div>
  );
}

function DataPanelBody({
  className,
  children,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div className={cn("p-5 sm:p-6", className)} {...props}>
      {children}
    </div>
  );
}

function DataMetric({
  label,
  value,
  tone = "default",
  hint,
}: {
  label: string;
  value: React.ReactNode;
  tone?: "default" | "primary" | "success" | "warning" | "danger";
  /** Optional helper text shown via an "i" icon next to the metric label. */
  hint?: React.ReactNode;
}) {
  const toneClass = {
    default: "text-foreground",
    primary: "text-primary",
    success: "text-emerald-600 dark:text-emerald-400",
    warning: "text-amber-600 dark:text-amber-400",
    danger: "text-red-600 dark:text-red-400",
  }[tone];

  return (
    <div className="rounded-xl border border-border bg-muted/35 px-3 py-2 text-right">
      <p className="flex items-center justify-end gap-1 text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
        {label}
        {hint ? <InfoHint content={hint} label={`About ${label}`} /> : null}
      </p>
      <p className={cn("mt-1 text-lg font-semibold tabular-nums", toneClass)}>
        {value}
      </p>
    </div>
  );
}

function DataEmptyState({
  title,
  description,
  className,
}: {
  title: string;
  description?: string;
  className?: string;
}) {
  return (
    <DataPanel className={className}>
      <DataPanelBody className="flex min-h-56 flex-col items-center justify-center text-center">
        <div className="mb-4 h-10 w-10 rounded-full border border-border bg-muted/50" />
        <p className="text-sm font-medium text-foreground">{title}</p>
        {description ? (
          <p className="mt-1 max-w-sm text-sm leading-6 text-muted-foreground">
            {description}
          </p>
        ) : null}
      </DataPanelBody>
    </DataPanel>
  );
}

function ScoreToken({
  value,
  strong = false,
}: {
  value?: number | null;
  strong?: boolean;
}) {
  const color =
    value == null
      ? "border-border bg-muted/35 text-muted-foreground"
      : value >= 80
        ? "border-emerald-400/20 bg-emerald-400/10 text-emerald-700 dark:text-emerald-300"
        : value >= 60
          ? "border-blue-400/20 bg-blue-400/10 text-blue-700 dark:text-blue-300"
          : value >= 40
            ? "border-amber-400/20 bg-amber-400/10 text-amber-700 dark:text-amber-300"
            : "border-red-400/20 bg-red-400/10 text-red-700 dark:text-red-300";

  return (
    <span
      className={cn(
        "inline-flex min-w-12 items-center justify-center rounded-full border px-2.5 py-1 text-xs tabular-nums",
        strong ? "font-semibold" : "font-medium",
        color,
      )}
    >
      {value ?? "—"}
    </span>
  );
}

export {
  DataEmptyState,
  DataMetric,
  DataPanel,
  DataPanelBody,
  DataPanelHeader,
  DataPanelTitle,
  ScoreToken,
};
