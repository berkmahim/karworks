"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { Loader2, Trash2 } from "lucide-react";
import { deleteInterview } from "@/lib/api";

/**
 * Trash button for unfinished interviews on the dashboard cards.
 *
 * Lives in its own client component so the parent `PastInterviews`
 * remains a pure server component (no client-side hooks). The button
 * is only ever rendered for PENDING / IN_PROGRESS rows by the parent —
 * the server-side guard on the backend is the ultimate enforcement.
 *
 * UX notes:
 *   - Two-click confirm: first click switches to "Confirm?" state for
 *     3 seconds. Prevents accidental deletes from a fat-finger on the
 *     card.
 *   - Uses `router.refresh()` after success to re-fetch the server-
 *     rendered dashboard. No optimistic UI — we'd rather show a
 *     half-second wait than a flicker if the delete fails.
 */
export function DeleteInterviewButton({
  interviewId,
  className,
}: {
  interviewId: string;
  className?: string;
}) {
  const router = useRouter();
  const { getToken } = useAuth();
  const [state, setState] = useState<"idle" | "confirming" | "deleting">(
    "idle",
  );
  const [error, setError] = useState<string | null>(null);

  const handleClick = async (e: React.MouseEvent) => {
    // Always stop propagation — the parent card may be wrapped in a
    // <Link>, and clicking delete must NOT navigate.
    e.preventDefault();
    e.stopPropagation();

    if (state === "idle") {
      setState("confirming");
      // Reset the confirm state after 3s so a candidate who clicks
      // once and walks away isn't permanently primed to delete on the
      // next click.
      setTimeout(() => {
        setState((current) => (current === "confirming" ? "idle" : current));
      }, 3000);
      return;
    }

    if (state === "confirming") {
      setState("deleting");
      setError(null);
      try {
        const token = await getToken();
        if (!token) throw new Error("Not authenticated");
        await deleteInterview(interviewId, token);
        router.refresh();
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Could not delete";
        setError(msg);
        setState("idle");
      }
    }
  };

  return (
    <div className={className}>
      <button
        type="button"
        onClick={handleClick}
        disabled={state === "deleting"}
        className={
          state === "confirming"
            ? "inline-flex items-center gap-1 rounded-md border border-red-500/40 bg-red-500/10 px-2 py-1 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-500/20"
            : "inline-flex items-center gap-1 rounded-md border border-transparent px-2 py-1 text-xs text-muted-foreground hover:border-red-500/30 hover:bg-red-500/5 hover:text-red-600 dark:text-red-400"
        }
        title={
          state === "confirming"
            ? "Click again to confirm — auto-cancels in 3s"
            : "Delete this unfinished interview"
        }
      >
        {state === "deleting" ? (
          <Loader2 className="h-3 w-3 animate-spin" />
        ) : (
          <Trash2 className="h-3 w-3" />
        )}
        {state === "confirming" ? "Confirm?" : "Delete"}
      </button>
      {error && (
        <p className="mt-1 text-[10px] text-red-600 dark:text-red-400">{error}</p>
      )}
    </div>
  );
}
