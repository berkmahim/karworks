"use client";
import { useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { CheckCircle2, Loader2, MessageSquarePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { InfoHint } from "@/components/ui/info-hint";
import {
  createCandidateCollaborationItem,
  updateCandidateCollaborationItem,
  type CandidateCollaborationItem,
  type CandidateCollaborationType,
} from "@/lib/api";
import { cn } from "@/lib/utils";
export function CandidateCollaborationPanel({
  sequentialInterviewId,
  initialItems,
}: {
  sequentialInterviewId: string;
  initialItems: CandidateCollaborationItem[];
}) {
  const { getToken } = useAuth();
  const [items, setItems] = useState(initialItems);
  const [body, setBody] = useState("");
  const [type, setType] = useState<CandidateCollaborationType>("COMMENT");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <Card className="border-border bg-card">
      {" "}
      <CardHeader>
        {" "}
        <CardTitle className="flex items-center gap-2 text-sm">
          {" "}
          <MessageSquarePlus className="h-4 w-4 text-primary" /> Team
          collaboration{" "}
          <InfoHint content="Internal comments and follow-up tasks shared with your hiring team for this candidate. A Comment records context; a Task is an actionable item you can mark resolved. Never visible to the candidate." />{" "}
        </CardTitle>{" "}
      </CardHeader>{" "}
      <CardContent className="space-y-4">
        {" "}
        <div className="flex gap-2">
          {" "}
          {(["COMMENT", "TASK"] as CandidateCollaborationType[]).map(
            (option) => (
              <button
                key={option}
                type="button"
                onClick={() => setType(option)}
                className={cn(
                  "rounded-sm border px-3 py-1.5 text-xs font-medium transition",
                  type === option
                    ? "border-primary/50 bg-primary/10 text-primary"
                    : "border-border text-muted-foreground hover:text-foreground",
                )}
              >
                {" "}
                {option === "COMMENT" ? "Comment" : "Task"}{" "}
              </button>
            ),
          )}{" "}
        </div>{" "}
        <Textarea
          value={body}
          onChange={(event) => setBody(event.target.value)}
          rows={3}
          maxLength={2000}
          placeholder={
            type === "TASK"
              ? "Assign a follow-up for the hiring team"
              : "Add context for the hiring team"
          }
        />{" "}
        <div className="flex items-center justify-between gap-3">
          {" "}
          {error ? (
            <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
          ) : (
            <span />
          )}{" "}
          <Button
            type="button"
            className="gap-2"
            disabled={body.trim().length === 0 || submitting}
            onClick={async () => {
              setSubmitting(true);
              setError(null);
              try {
                const token = await getToken();
                if (!token) throw new Error("Not authenticated");
                const created = await createCandidateCollaborationItem(
                  token,
                  sequentialInterviewId,
                  { type, body: body.trim() },
                );
                setItems((prev) => [created, ...prev]);
                setBody("");
              } catch (err) {
                setError(err instanceof Error ? err.message : "Could not save");
              } finally {
                setSubmitting(false);
              }
            }}
          >
            {" "}
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <MessageSquarePlus className="h-4 w-4" />
            )}{" "}
            Add</Button>{" "}
        </div>{" "}
        <div className="space-y-3">
          {" "}
          {items.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {" "}
              No shared comments or tasks yet.{" "}
            </p>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                className="rounded-sm border border-border bg-background/40 p-3"
              >
                {" "}
                <div className="flex items-start justify-between gap-3">
                  {" "}
                  <div>
                    {" "}
                    <span className="rounded-full border border-border px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                      {" "}
                      {item.type}{" "}
                    </span>{" "}
                    <p className="mt-2 text-sm text-foreground">{item.body}</p>{" "}
                    <p className="mt-2 text-xs text-muted-foreground">
                      {" "}
                      {new Date(item.createdAt).toLocaleString()}{" "}
                    </p>{" "}
                  </div>{" "}
                  {item.type === "TASK" && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="gap-2"
                      disabled={item.resolved}
                      onClick={async () => {
                        const token = await getToken();
                        if (!token) return;
                        const updated = await updateCandidateCollaborationItem(
                          token,
                          item.id,
                          { resolved: true },
                        );
                        setItems((prev) =>
                          prev.map((existing) =>
                            existing.id === updated.id ? updated : existing,
                          ),
                        );
                      }}
                    >
                      {" "}
                      <CheckCircle2 className="h-4 w-4" />{" "}
                      {item.resolved ? "Done" : "Resolve"}</Button>
                  )}{" "}
                </div>{" "}
              </div>
            ))
          )}{" "}
        </div>{" "}
      </CardContent>{" "}
    </Card>
  );
}
