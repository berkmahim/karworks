"use client";

import { forwardRef } from "react";
import { cn } from "@/lib/utils";
import { PERSONAS, type PersonaConfig } from "./personas";
import type { InterviewerAvatarProps } from "./types";

/**
 * Path A — illustrated stylized avatar. Renders a flat-art SVG character
 * (head + hair + eyes + mouth, persona-themed) inside a circular glass
 * frame that pulses with the conversation state. The MOUTH scales via
 * the `--amplitude` CSS variable on the root, which the parent room
 * updates at ~60 FPS from the SDK's onAudio chunks — no React re-renders
 * per audio frame.
 *
 * Re-rendering is keyed on `mode` (idle / speaking / listening /
 * connecting / countdown) and `category` only. Audio amplitude is
 * intentionally OFF the React render path.
 */
export const StylizedAvatar = forwardRef<
  HTMLDivElement,
  InterviewerAvatarProps
>(function StylizedAvatar(
  { category, mode, countdownSeconds, className },
  ref,
) {
  const persona = PERSONAS[category];
  return (
    <div
      ref={ref}
      data-mode={mode}
      className={cn("avatar-root group relative", className)}
      style={
        {
          // Default amplitude floor — the parent's rAF loop overwrites
          // this with a 0..1 value while audio is streaming, and lets
          // it decay back to 0 in the gaps.
          "--amplitude": "0",
          "--avatar-accent": persona.palette.accent,
          "--avatar-glow": persona.palette.glow,
          "--avatar-speaking-ring": persona.palette.speakingRing,
          "--avatar-listening-ring": persona.palette.listeningRing,
        } as React.CSSProperties
      }
      aria-label={`${persona.name}, ${persona.role}`}
    >
      {/* Flat live-state layer; no decorative glow outside active rings. */}
      <div className="avatar-glow pointer-events-none absolute inset-0 rounded-full" />

      {/* Concentric pulse rings — same idea as the orb, just sized for a portrait */}
      <div className="avatar-pulse-outer pointer-events-none absolute inset-0 rounded-full border" />
      <div className="avatar-pulse-inner pointer-events-none absolute inset-4 rounded-full border" />

      <svg
        viewBox="0 0 256 256"
        className="avatar-svg relative h-56 w-56 sm:h-64 sm:w-64"
        aria-hidden="true"
      >
        {/* Backplate — flat stroke, aligned with the product hairline system. */}
        <circle
          cx="128"
          cy="128"
          r="120"
          fill="transparent"
          stroke={persona.palette.accent}
          strokeOpacity="0.18"
          strokeWidth="1"
        />

        {/* Body / shoulders — subtle, just enough to anchor the head */}
        <Body persona={persona} />

        {/* The character. Slight head-sway on idle, listening lean. */}
        <g className="avatar-head">
          {/* Hair behind face (back layer) */}
          <path d={persona.features.hairPath} fill={persona.features.hair} />
          {/* Head */}
          <ellipse
            cx="128"
            cy="124"
            rx="58"
            ry="68"
            fill={persona.features.skin}
          />
          {/* Cheek shadow hint */}
          <ellipse
            cx="128"
            cy="158"
            rx="42"
            ry="26"
            fill={persona.features.skinShadow}
            opacity="0.18"
          />
          {/* Eyebrows */}
          <rect
            x="100"
            y="106"
            width="18"
            height="3"
            rx="1.5"
            fill={persona.features.hair}
          />
          <rect
            x="138"
            y="106"
            width="18"
            height="3"
            rx="1.5"
            fill={persona.features.hair}
          />
          {/* Eyes — group keyed by persona so blink-delay CSS can stagger */}
          <g
            className="avatar-eyes"
            style={{ animationDelay: `${persona.features.blinkDelay}s` }}
          >
            <ellipse cx="109" cy="120" rx="5" ry="7" fill="#0f172a" />
            <ellipse cx="147" cy="120" rx="5" ry="7" fill="#0f172a" />
            {/* Catchlights */}
            <circle cx="111" cy="118" r="1.4" fill="#ffffff" />
            <circle cx="149" cy="118" r="1.4" fill="#ffffff" />
          </g>
          {/* Glasses (per persona) */}
          {persona.features.glasses && (
            <g
              className="avatar-glasses"
              stroke={persona.features.hair}
              strokeWidth="2.5"
              fill="none"
            >
              <rect x="92" y="108" width="34" height="24" rx="5" />
              <rect x="130" y="108" width="34" height="24" rx="5" />
              <line x1="126" y1="120" x2="130" y2="120" />
            </g>
          )}
          {/* Nose hint — just two short strokes */}
          <path
            d="M126 138 Q124 152 128 152 Q132 152 130 138"
            fill="none"
            stroke={persona.features.skinShadow}
            strokeWidth="1.5"
            strokeLinecap="round"
            opacity="0.55"
          />
          {/* Mouth — scaleY driven by --amplitude on the avatar root */}
          <g
            className="avatar-mouth"
            style={{ transformOrigin: "128px 168px" }}
          >
            <ellipse
              cx="128"
              cy="170"
              rx="14"
              ry="4"
              fill={persona.features.mouth}
            />
            <ellipse
              cx="128"
              cy="170"
              rx="10"
              ry="2"
              fill="#3a0f0f"
              opacity="0.55"
            />
          </g>
        </g>

        {/* Countdown overlay — replaces face content visually when in countdown mode */}
        {mode === "countdown" && countdownSeconds != null && (
          <g className="avatar-countdown">
            <circle cx="128" cy="128" r="56" fill="rgba(15, 23, 42, 0.78)" />
            <text
              x="128"
              y="142"
              textAnchor="middle"
              fontSize="48"
              fontWeight="700"
              fill={persona.palette.accent}
              style={{ fontVariantNumeric: "tabular-nums" }}
            >
              {countdownSeconds}
            </text>
          </g>
        )}
      </svg>

      {/* Persona caption — name + role pill below the avatar */}
      <div className="avatar-caption mt-4 flex flex-col items-center gap-1 text-center">
        <p className="text-sm font-semibold tracking-tight text-foreground">
          {persona.name}
        </p>
        <p className="text-xs text-muted-foreground">{persona.role}</p>
      </div>

      <StylizedAvatarStyles />
    </div>
  );
});

// ─── Body / shoulders ─────────────────────────────────────────────

function Body({ persona }: { persona: PersonaConfig }) {
  return (
    <g>
      {/* Shoulders (rounded trapezoid coming up from the bottom edge) */}
      <path
        d="M28 256 Q56 200 128 196 Q200 200 228 256 Z"
        fill={persona.palette.shirt}
      />
      {/* Neck */}
      <rect
        x="112"
        y="178"
        width="32"
        height="20"
        fill={persona.features.skin}
      />
      <rect
        x="112"
        y="190"
        width="32"
        height="6"
        fill={persona.features.skinShadow}
        opacity="0.35"
      />
      {/* Collar hint */}
      <path
        d="M104 210 L128 222 L152 210"
        stroke="rgba(255,255,255,0.08)"
        strokeWidth="2"
        fill="none"
      />
    </g>
  );
}

// ─── All styles inlined so the avatar travels as a single file ────

function StylizedAvatarStyles() {
  return (
    <style>{`
      .avatar-root {
        --pulse-color: rgba(255, 255, 255, 0.05);
        display: inline-flex;
        flex-direction: column;
        align-items: center;
        justify-content: flex-start;
      }
      .avatar-svg {
        filter: none;
        transition: transform 600ms ease;
      }
      .avatar-glow {
        background: transparent;
        opacity: 0;
        transition: opacity 300ms ease;
      }
      .avatar-pulse-outer,
      .avatar-pulse-inner {
        border-color: transparent;
        transition: border-color 300ms ease, transform 300ms ease;
      }

      /* SPEAKING — outer ring lights up in the persona accent + ping */
      .avatar-root[data-mode="speaking"] .avatar-svg {
        transform: scale(1.02);
      }
      .avatar-root[data-mode="speaking"] .avatar-pulse-outer {
        border-color: var(--avatar-speaking-ring);
        animation: avatar-ping 1.5s ease-out infinite;
      }
      .avatar-root[data-mode="speaking"] .avatar-pulse-inner {
        border-color: var(--avatar-speaking-ring);
        opacity: 0.5;
      }

      /* LISTENING — slight forward tilt + softer ring */
      .avatar-root[data-mode="listening"] .avatar-head {
        transform: translateY(-2px) rotate(2deg);
        transform-origin: 128px 200px;
        transition: transform 400ms ease;
      }
      .avatar-root[data-mode="listening"] .avatar-pulse-outer {
        border-color: var(--avatar-listening-ring);
        animation: avatar-pulse 2.5s ease-in-out infinite;
      }

      /* CONNECTING — fade slightly while we wait */
      .avatar-root[data-mode="connecting"] .avatar-svg {
        opacity: 0.55;
      }

      /* COUNTDOWN — amber glow ring */
      .avatar-root[data-mode="countdown"] .avatar-pulse-outer {
        border-color: rgba(251, 191, 36, 0.55);
        animation: avatar-pulse 1s ease-in-out infinite;
      }

      /* Head sway — barely perceptible, just enough to feel alive */
      .avatar-head {
        animation: avatar-sway 7s ease-in-out infinite;
        transform-origin: 128px 200px;
      }

      /* Mouth — scaled by --amplitude; rests narrow, opens with audio */
      .avatar-mouth {
        transform: scaleY(calc(0.45 + var(--amplitude, 0) * 2.4));
      }

      /* Blink — eyes flicker closed for ~120ms every 5–7s, persona-staggered */
      .avatar-eyes {
        animation: avatar-blink 6s ease-in-out infinite;
        transform-origin: 128px 120px;
      }

      @keyframes avatar-sway {
        0%, 100% { transform: rotate(-1deg); }
        50%      { transform: rotate(1deg); }
      }
      @keyframes avatar-blink {
        0%, 92%, 100% { transform: scaleY(1); }
        94%, 96%      { transform: scaleY(0.08); }
      }
      @keyframes avatar-ping {
        0%   { transform: scale(1);    opacity: 0.6; }
        70%  { transform: scale(1.08); opacity: 0.1; }
        100% { transform: scale(1.1);  opacity: 0;   }
      }
      @keyframes avatar-pulse {
        0%, 100% { opacity: 0.35; }
        50%      { opacity: 0.85; }
      }

      /* Respect users who'd rather not have motion */
      @media (prefers-reduced-motion: reduce) {
        .avatar-head, .avatar-eyes,
        .avatar-pulse-outer, .avatar-pulse-inner,
        .avatar-svg {
          animation: none !important;
          transform: none !important;
        }
      }
    `}</style>
  );
}
