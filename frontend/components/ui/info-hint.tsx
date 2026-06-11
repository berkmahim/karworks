"use client";

import * as React from "react";
import { Info } from "lucide-react";

import { cn } from "@/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

type TooltipContentProps = React.ComponentProps<typeof TooltipContent>;

export interface InfoHintProps {
  /** Helper text shown inside the tooltip. */
  content: React.ReactNode;
  /** Accessible label for the icon trigger. Defaults to "More information". */
  label?: string;
  /** Which side the tooltip prefers to open on. */
  side?: TooltipContentProps["side"];
  align?: TooltipContentProps["align"];
  /** Extra classes for the trigger button (e.g. spacing). */
  className?: string;
  /** Extra classes for the icon itself. */
  iconClassName?: string;
  /** Extra classes for the tooltip content box. */
  contentClassName?: string;
}

/**
 * A small "i" icon that reveals a helper tooltip on hover or keyboard focus.
 * Use it next to section headings, table/column headers, and form fields to
 * explain what the element is for. Fully keyboard accessible and announced to
 * screen readers via the underlying Radix tooltip.
 */
export function InfoHint({
  content,
  label = "More information",
  side = "top",
  align = "center",
  className,
  iconClassName,
  contentClassName,
}: InfoHintProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={label}
          data-slot="info-hint"
          className={cn(
            "inline-flex size-4 shrink-0 cursor-help items-center justify-center rounded-full text-muted-foreground/70 align-middle transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40",
            className,
          )}
          // Prevent the hint from triggering parent click handlers (e.g. table
          // row navigation, sortable headers, form submits).
          onClick={(event) => event.preventDefault()}
          onMouseDown={(event) => event.stopPropagation()}
        >
          <Info className={cn("size-3.5", iconClassName)} aria-hidden="true" />
        </button>
      </TooltipTrigger>
      <TooltipContent side={side} align={align} className={contentClassName}>
        {content}
      </TooltipContent>
    </Tooltip>
  );
}
