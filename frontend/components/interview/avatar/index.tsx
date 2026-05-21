"use client";

import { forwardRef } from "react";
import { StylizedAvatar } from "./stylized-avatar";
import type { InterviewerAvatarProps } from "./types";

export type { AvatarMode, InterviewerAvatarProps } from "./types";
export { PERSONAS } from "./personas";
export type { PersonaConfig } from "./personas";

/**
 * Which avatar driver renders the interviewer.
 *
 *   - "stylized" (Path A) — illustrated SVG character with idle anims +
 *      audio-amplitude-driven mouth. Ships today, free, no per-minute
 *      cost. Default.
 *
 *   - "streaming" (Path C, future) — real-time AI avatar via
 *      HeyGen / D-ID / Tavus. Photo-real, true phoneme-level lip-sync,
 *      ~$0.05–0.30/min. Will be unlocked behind a premium-realism
 *      toggle once billing is wired.
 *
 * Picked via `NEXT_PUBLIC_AVATAR_DRIVER`. The room never references the
 * concrete driver — it just talks to this component via the shared
 * `InterviewerAvatarProps` contract.
 */
type AvatarDriver = "stylized" | "streaming";

function resolveDriver(): AvatarDriver {
  const raw = process.env.NEXT_PUBLIC_AVATAR_DRIVER;
  if (raw === "streaming") return "streaming";
  return "stylized";
}

const ACTIVE_DRIVER: AvatarDriver = resolveDriver();

/**
 * Public avatar entry point. The room renders `<InterviewerAvatar />`
 * and forgets which driver is wired up.
 */
export const InterviewerAvatar = forwardRef<HTMLDivElement, InterviewerAvatarProps>(
  function InterviewerAvatar(props, ref) {
    if (ACTIVE_DRIVER === "streaming") {
      // Path C placeholder. When the streaming driver ships it will
      // mount a <video> element here and feed the SDK's audio to the
      // provider's lip-sync stream. Until then we fall back to the
      // stylized driver so the room never renders nothing.
      return <StylizedAvatar ref={ref} {...props} />;
    }
    return <StylizedAvatar ref={ref} {...props} />;
  },
);
