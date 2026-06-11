"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  CalendarPlus,
  Loader2,
  MoreHorizontal,
  Pencil,
  Power,
  PowerOff,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { deleteJobAction, updateJobAction } from "@/app/actions/jobs";

/**
 * Per-row management menu for a job posting: Edit, Close/Reopen, Delete.
 *
 * Close/Reopen toggles `status` between ACTIVE and CLOSED — a closed posting
 * stops accepting new candidates (the backend's `createFromJob` rejects it)
 * while keeping existing results in the pool. Delete is destructive and
 * gated behind a confirm dialog. Mutations run through revalidating server
 * actions, so the list refreshes itself on success.
 */
export function JobRowActions({
  jobId,
  status,
}: {
  jobId: string;
  status: string;
}) {
  const [pending, startTransition] = useTransition();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isActive = status === "ACTIVE";

  const toggleStatus = () => {
    setError(null);
    startTransition(async () => {
      try {
        await updateJobAction(jobId, {
          status: isActive ? "CLOSED" : "ACTIVE",
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : "Update failed");
      }
    });
  };

  const extendPosting = () => {
    setError(null);
    startTransition(async () => {
      try {
        await updateJobAction(jobId, {
          expirationPreset: "30d",
          status: "ACTIVE",
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : "Update failed");
      }
    });
  };

  const confirmDelete = () => {
    setError(null);
    startTransition(async () => {
      try {
        await deleteJobAction(jobId);
        setConfirmOpen(false);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Delete failed");
      }
    });
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            aria-label="Job actions"
            disabled={pending}
          >
            {pending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <MoreHorizontal className="h-4 w-4" />
            )}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuItem asChild>
            <Link href={`/recruiter/jobs/${jobId}/edit`}>
              <Pencil className="mr-2 h-4 w-4" />
              Edit
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => toggleStatus()}>
            {isActive ? (
              <>
                <PowerOff className="mr-2 h-4 w-4" />
                Close posting
              </>
            ) : (
              <>
                <Power className="mr-2 h-4 w-4" />
                Reopen posting
              </>
            )}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => extendPosting()}>
            <CalendarPlus className="mr-2 h-4 w-4" />
            Extend 30 days
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="text-red-600 dark:text-red-400 focus:text-red-700 dark:text-red-300"
            onSelect={(e) => {
              // Don't let the menu's focus-close race the dialog open.
              e.preventDefault();
              setConfirmOpen(true);
            }}
          >
            <Trash2 className="mr-2 h-4 w-4" />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this job posting?</DialogTitle>
            <DialogDescription>
              This permanently removes the posting and its candidate link.
              Interviews candidates already started are kept, but become
              unlinked from this posting. This can&apos;t be undone.
            </DialogDescription>
          </DialogHeader>
          {error && (
            <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setConfirmOpen(false)}
              disabled={pending}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={confirmDelete}
              disabled={pending}
              className="gap-2"
            >
              {pending && <Loader2 className="h-4 w-4 animate-spin" />}
              Delete posting
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
