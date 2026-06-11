"use client";
import { useRef, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Loader2,
  ListChecks,
  UploadCloud,
} from "lucide-react";
import { Button } from "@/components/ui/button";
type UploadStatus =
  | { kind: "idle" }
  | { kind: "uploading"; fileName: string }
  | { kind: "analysing"; fileName: string }
  | {
      kind: "error";
      message: string;
    }; /** * Self-contained CV upload card used by the `/resume-analysis` page so the * user never has to leave the analysis surface to re-run the pipeline. * * Posts the PDF to `POST /users/resume`, which on success kicks off the * Gemini analysis synchronously — we surface an `"analysing"` intermediate * state while the server is working so the wait is explained. * * @param onUploaded Called after the backend responds successfully. The * parent is expected to re-fetch the CV analysis. * @param tone "empty" renders a large dropzone for the no-analysis * hero; "compact" renders a tight inline control meant * to sit next to "Re-run analysis". */
export function CvUploadCard({
  onUploaded,
  tone = "empty",
}: {
  onUploaded: () => void | Promise<void>;
  tone?: "empty" | "compact";
}) {
  const { getToken } = useAuth();
  const [status, setStatus] = useState<UploadStatus>({ kind: "idle" });
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const uploadFile = async (file: File) => {
    if (file.type !== "application/pdf") {
      setStatus({ kind: "error", message: "Only PDF files are supported." });
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setStatus({ kind: "error", message: "File is larger than 10 MB." });
      return;
    }
    setStatus({ kind: "uploading", fileName: file.name });
    try {
      const token = await getToken();
      if (!token) throw new Error("Not authenticated");
      const backendUrl =
        process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:3000";
      const form = new FormData();
      form.append("file", file);
      // The backend call runs PDF parse + Gemini analysis inline, so from
      // the moment we send the request we're effectively "analysing". setStatus({ kind: "analysing", fileName: file.name });
      const res = await fetch(`${backendUrl}/users/resume`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      if (!res.ok) {
        const text = await res.text();
        throw new Error(text || `Upload failed (${res.status})`);
      }
      await onUploaded();
      setStatus({ kind: "idle" });
    } catch (err) {
      setStatus({
        kind: "error",
        message: err instanceof Error ? err.message : "Upload failed",
      });
    }
  };
  const handlePick = () => inputRef.current?.click();
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void uploadFile(file);
    e.target.value = "";
  };
  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void uploadFile(file);
  };
  if (tone === "compact") {
    return (
      <div className="flex items-center gap-2">
        {" "}
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf"
          onChange={handleChange}
          className="hidden"
        />{" "}
        <Button
          variant="outline"
          size="sm"
          onClick={handlePick}
          disabled={status.kind === "uploading" || status.kind === "analysing"}
          className="gap-1.5"
        >
          {" "}
          {status.kind === "uploading" || status.kind === "analysing" ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <UploadCloud className="h-3.5 w-3.5" />
          )}{" "}
          {status.kind === "analysing"
            ? "Gemini analysing..."
            : status.kind === "uploading"
              ? "Uploading..."
              : "Upload new CV"}</Button>{" "}
        {status.kind === "error" && (
          <span className="text-xs text-red-500">{status.message}</span>
        )}{" "}
      </div>
    );
  }
  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
      className={[
        "rounded-sm border-2 border-dashed px-6 py-10 flex flex-col items-center gap-3 text-center transition-colors w-full max-w-xl",
        isDragging
          ? "border-primary bg-primary/5"
          : status.kind === "error"
            ? "border-red-500/50 bg-red-500/5"
            : "border-border bg-muted/40 hover:border-primary/50",
      ].join(" ")}
    >
      {" "}
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf"
        onChange={handleChange}
        className="hidden"
      />{" "}
      {status.kind === "uploading" ? (
        <>
          {" "}
          <Loader2 className="w-10 h-10 text-primary animate-spin" />{" "}
          <p className="text-sm font-medium text-foreground">
            {" "}
            Uploading {status.fileName}…{" "}
          </p>{" "}
        </>
      ) : status.kind === "analysing" ? (
        <>
          {" "}
          <div className="relative">
            {" "}
            <ListChecks className="w-10 h-10 text-primary" />{" "}
            <Loader2 className="w-10 h-10 text-primary animate-spin absolute inset-0" />{" "}
          </div>{" "}
          <p className="text-sm font-semibold text-foreground">
            {" "}
            Gemini is analysing your potential…{" "}
          </p>{" "}
          <p className="text-xs text-muted-foreground">
            {" "}
            Deep scoring, strengths, weaknesses and project review — hang
            tight.{" "}
          </p>{" "}
        </>
      ) : status.kind === "error" ? (
        <>
          {" "}
          <AlertCircle className="w-10 h-10 text-red-500" />{" "}
          <p className="text-sm font-medium text-red-500">{status.message}</p>{" "}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handlePick}
            className="gap-2"
          >
            {" "}
            <FileText className="w-3.5 h-3.5" /> Try another file</Button>{" "}
        </>
      ) : (
        <>
          {" "}
          <div className="flex h-12 w-12 items-center justify-center rounded-sm bg-primary/10 text-primary">
            {" "}
            <UploadCloud className="w-6 h-6" />{" "}
          </div>{" "}
          <p className="text-sm font-medium text-foreground">
            {" "}
            Drop a PDF here, or{" "}
            <button
              type="button"
              onClick={handlePick}
              className="text-primary hover:underline underline-offset-2"
            >
              {" "}
              browse{" "}
            </button>{" "}
          </p>{" "}
          <p className="text-xs text-muted-foreground">
            {" "}
            Max 10 MB · PDF only · Gemini analysis runs automatically{" "}
          </p>{" "}
          <div className="flex items-center gap-2 mt-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-[11px] text-primary">
            {" "}
            <CheckCircle2 className="h-3 w-3" /> Your upload replaces any
            previous CV analysis.{" "}
          </div>{" "}
        </>
      )}{" "}
    </div>
  );
}
