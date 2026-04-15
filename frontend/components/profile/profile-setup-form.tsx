"use client";

import { useState, useRef, KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  BrainCircuit,
  X,
  Upload,
  Loader2,
  Link2,
  ArrowRight,
} from "lucide-react";

const EXPERIENCE_LEVELS = ["Junior", "Mid", "Senior", "Staff", "Principal"] as const;

/**
 * ProfileSetupForm collects candidate context used by the AI interviewer.
 *
 * Fields:
 *  - targetRole       (text input)
 *  - experienceLevel  (select)
 *  - techStack        (tag input — Enter or comma to add, × to remove)
 *  - bio              (textarea)
 *  - githubUrl        (text input)
 *  - resumeUrl        (visual file drop zone — no S3 upload yet)
 *
 * Submission calls PATCH /users/profile on the Nest.js backend, then
 * navigates to /dashboard. "Skip for now" navigates without saving.
 */
export function ProfileSetupForm() {
  const router = useRouter();
  const { getToken } = useAuth();

  const [targetRole, setTargetRole] = useState("");
  const [experienceLevel, setExperienceLevel] = useState("");
  const [techStack, setTechStack] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState("");
  const [bio, setBio] = useState("");
  const [githubUrl, setGithubUrl] = useState("");
  const [isDragging, setIsDragging] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const tagInputRef = useRef<HTMLInputElement>(null);

  // ── Tag input logic ──────────────────────────────────────────────────────

  const addTag = (raw: string) => {
    const tag = raw.trim();
    if (tag && !techStack.includes(tag) && techStack.length < 20) {
      setTechStack((prev) => [...prev, tag]);
    }
    setTagInput("");
  };

  const handleTagKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addTag(tagInput);
    } else if (e.key === "Backspace" && tagInput === "" && techStack.length > 0) {
      setTechStack((prev) => prev.slice(0, -1));
    }
  };

  const removeTag = (tag: string) => {
    setTechStack((prev) => prev.filter((t) => t !== tag));
  };

  // ── Submission ───────────────────────────────────────────────────────────

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    try {
      const token = await getToken();
      if (!token) throw new Error("Not authenticated");

      const backendUrl =
        process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:3000";

      const body: Record<string, unknown> = {};
      if (targetRole.trim()) body.targetRole = targetRole.trim();
      if (experienceLevel) body.experienceLevel = experienceLevel;
      if (techStack.length > 0) body.techStack = techStack;
      if (bio.trim()) body.bio = bio.trim();
      if (githubUrl.trim()) body.githubUrl = githubUrl.trim();

      const res = await fetch(`${backendUrl}/users/profile`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Server error ${res.status}: ${text}`);
      }

      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setIsSubmitting(false);
    }
  };

  const handleSkip = () => {
    router.push("/dashboard");
  };

  // ── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="flex flex-col gap-8">
      {/* Header */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <BrainCircuit className="w-5 h-5 text-blue-400" />
          <span className="text-xs font-semibold uppercase tracking-widest text-zinc-500">
            AI Interview Platform
          </span>
        </div>
        <h1 className="text-2xl font-semibold text-white tracking-tight">
          Set up your candidate profile
        </h1>
        <p className="text-zinc-400 text-sm">
          This helps the AI tailor interview questions to your background.
          You can update this anytime.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        {/* Target Role + Experience row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="targetRole" className="text-zinc-300">
              Target Role
            </Label>
            <Input
              id="targetRole"
              placeholder="e.g. Senior Backend Engineer"
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              className="bg-zinc-900 border-zinc-700 text-white placeholder:text-zinc-600 focus-visible:ring-blue-500/50"
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="experienceLevel" className="text-zinc-300">
              Experience Level
            </Label>
            <Select value={experienceLevel} onValueChange={setExperienceLevel}>
              <SelectTrigger
                id="experienceLevel"
                className="bg-zinc-900 border-zinc-700 text-white focus:ring-blue-500/50"
              >
                <SelectValue placeholder="Select level…" />
              </SelectTrigger>
              <SelectContent className="bg-zinc-900 border-zinc-700 text-white">
                {EXPERIENCE_LEVELS.map((level) => (
                  <SelectItem
                    key={level}
                    value={level}
                    className="focus:bg-zinc-800 focus:text-white"
                  >
                    {level}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Tech Stack tag input */}
        <div className="flex flex-col gap-2">
          <Label className="text-zinc-300">Tech Stack</Label>
          <div
            className="min-h-[44px] flex flex-wrap items-center gap-2 rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 cursor-text focus-within:ring-2 focus-within:ring-blue-500/50 focus-within:border-blue-500/50 transition-colors"
            onClick={() => tagInputRef.current?.focus()}
          >
            {techStack.map((tag) => (
              <Badge
                key={tag}
                className="gap-1 bg-blue-500/15 border border-blue-500/30 text-blue-300 hover:bg-blue-500/20 pr-1"
              >
                {tag}
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); removeTag(tag); }}
                  className="ml-0.5 rounded-full hover:text-white transition-colors"
                  aria-label={`Remove ${tag}`}
                >
                  <X className="w-3 h-3" />
                </button>
              </Badge>
            ))}
            <input
              ref={tagInputRef}
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={handleTagKeyDown}
              onBlur={() => { if (tagInput.trim()) addTag(tagInput); }}
              placeholder={techStack.length === 0 ? "Type a skill and press Enter…" : ""}
              className="flex-1 min-w-[120px] bg-transparent text-sm text-white placeholder:text-zinc-600 outline-none"
            />
          </div>
          <p className="text-xs text-zinc-600">Press Enter or comma to add. Backspace to remove last.</p>
        </div>

        {/* Bio */}
        <div className="flex flex-col gap-2">
          <Label htmlFor="bio" className="text-zinc-300">
            Bio{" "}
            <span className="text-zinc-600 font-normal">(optional)</span>
          </Label>
          <Textarea
            id="bio"
            placeholder="Brief professional background — the AI uses this to personalise questions."
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            maxLength={500}
            rows={3}
            className="bg-zinc-900 border-zinc-700 text-white placeholder:text-zinc-600 focus-visible:ring-blue-500/50 resize-none"
          />
          <p className="text-xs text-zinc-600 text-right">{bio.length}/500</p>
        </div>

        {/* GitHub URL */}
        <div className="flex flex-col gap-2">
          <Label htmlFor="githubUrl" className="text-zinc-300">
            GitHub URL{" "}
            <span className="text-zinc-600 font-normal">(optional)</span>
          </Label>
          <div className="relative">
            <Link2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-600" />
            <Input
              id="githubUrl"
              type="url"
              placeholder="https://github.com/username"
              value={githubUrl}
              onChange={(e) => setGithubUrl(e.target.value)}
              className="pl-9 bg-zinc-900 border-zinc-700 text-white placeholder:text-zinc-600 focus-visible:ring-blue-500/50"
            />
          </div>
        </div>

        {/* Resume upload (visual placeholder) */}
        <div className="flex flex-col gap-2">
          <Label className="text-zinc-300">
            Resume{" "}
            <span className="text-zinc-600 font-normal">(optional)</span>
          </Label>
          <div
            onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => { e.preventDefault(); setIsDragging(false); }}
            className={[
              "flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed py-8 transition-colors cursor-pointer",
              isDragging
                ? "border-blue-500/60 bg-blue-500/5"
                : "border-zinc-700 bg-zinc-900/40 hover:border-zinc-600 hover:bg-zinc-900/70",
            ].join(" ")}
          >
            <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-zinc-800 border border-zinc-700">
              <Upload className="w-5 h-5 text-zinc-400" />
            </div>
            <div className="text-center">
              <p className="text-sm text-zinc-300">
                Drag & drop your resume, or{" "}
                <span className="text-blue-400 underline underline-offset-2 cursor-pointer">
                  browse
                </span>
              </p>
              <p className="text-xs text-zinc-600 mt-1">PDF · max 5 MB · Upload coming soon</p>
            </div>
          </div>
        </div>

        {/* Error */}
        {error && (
          <p className="text-sm text-red-400 bg-red-950/30 border border-red-900/40 rounded-lg px-4 py-2">
            {error}
          </p>
        )}

        {/* Actions */}
        <div className="flex items-center justify-between gap-3 pt-2">
          <Button
            type="button"
            variant="ghost"
            onClick={handleSkip}
            disabled={isSubmitting}
            className="text-zinc-500 hover:text-zinc-300"
          >
            Skip for now
          </Button>

          <Button
            type="submit"
            disabled={isSubmitting}
            className="gap-2 bg-blue-600 hover:bg-blue-700 text-white min-w-[160px]"
          >
            {isSubmitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <ArrowRight className="w-4 h-4" />
            )}
            {isSubmitting ? "Saving…" : "Save & Continue"}
          </Button>
        </div>
      </form>
    </div>
  );
}
