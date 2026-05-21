import type { InterviewCategory } from "@/lib/api";

/**
 * The five visual states an avatar driver must support. Derived in
 * `interview-room.tsx` from the SDK's `status`/`mode`/`isSpeaking`
 * flags plus our own pre-session countdown.
 */
export type AvatarMode =
  | "idle"
  | "speaking"
  | "listening"
  | "connecting"
  | "countdown";

/**
 * Contract every avatar driver implements. Both Path A (stylized SVG
 * character) and the future Path C (streaming AI avatar via HeyGen /
 * D-ID / Tavus) accept the same props — the driver-selector in
 * `index.tsx` picks which implementation renders.
 *
 * The component's root MUST forward a ref, because the parent's audio
 * loop drives the `--amplitude` CSS variable directly on the DOM node
 * (kept off the React render path so 50 audio chunks/sec don't trigger
 * 50 re-renders). Path C drivers can use the same ref to pin the
 * `<video>` element or wherever the streaming feed mounts.
 */
export interface InterviewerAvatarProps {
  /** Which persona to render (HR → Layla, Technical → Aydın, …). */
  category: InterviewCategory;
  /** The avatar's visual state. */
  mode: AvatarMode;
  /** Pre-session countdown number when `mode === "countdown"`. */
  countdownSeconds?: number | null;
  /** Optional class merged onto the root container. */
  className?: string;
}
