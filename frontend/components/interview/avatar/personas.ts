import type { InterviewCategory } from "@/lib/api";

/**
 * One interviewer persona. The category-aware InterviewerAvatar pulls
 * the right config at render time, so HR sessions always feature
 * "Layla", Technical sessions feature "Aydın", etc. Persona names also
 * surface in the UI label below the avatar — small touch, but the
 * difference between "AI Interviewer" and "Aydın, your Technical
 * Interviewer" is most of the realism win.
 *
 * Shape is shared by every avatar driver (Path A stylized + future Path
 * C streaming). For streaming, only `name`, `role`, and `palette.accent`
 * matter — the SVG features are ignored.
 */
export interface PersonaConfig {
  /** First name shown alongside the avatar. */
  name: string;
  /** Role label ("Technical Interviewer", "HR Partner"). */
  role: string;
  /** One-line bio shown in the corner pill. */
  bio: string;
  /** Brand-aligned palette. */
  palette: {
    accent: string;
    glow: string;
    speakingRing: string;
    listeningRing: string;
    shirt: string;
  };
  /** Stylized-driver-only — SVG character features. */
  features: {
    skin: string;
    skinShadow: string;
    hair: string;
    /** SVG path data for the hair silhouette in a 256×256 viewBox. */
    hairPath: string;
    /** Render eyeglasses overlay. */
    glasses: boolean;
    /** Mouth resting fill colour. */
    mouth: string;
    /** Optional staggered blink delay (sec) so two side-by-side avatars
     *  in a future split view don't blink in lockstep. */
    blinkDelay: number;
  };
}

// Persona art is deliberately STYLIZED, not photo-real, to dodge the
// uncanny valley. Each face is a small set of flat-coloured shapes — a
// recognisable "person" without trying to look human enough to fail.
export const PERSONAS: Record<InterviewCategory, PersonaConfig> = {
  TECHNICAL: {
    name: "Aydın",
    role: "Technical Interviewer",
    bio: "Senior engineer. Cares about depth and trade-offs.",
    palette: {
      accent: "#34d399", // emerald — matches Technical category card
      glow: "rgba(52, 211, 153, 0.22)",
      speakingRing: "rgba(52, 211, 153, 0.55)",
      listeningRing: "rgba(52, 211, 153, 0.32)",
      shirt: "#1f2937",
    },
    features: {
      skin: "#f1d2b0",
      skinShadow: "#dab28b",
      hair: "#1a0f08",
      // Short hair — domed cap that hugs the top of the head.
      hairPath:
        "M70 96 Q70 50 128 50 Q186 50 186 96 L186 110 Q160 96 128 94 Q96 96 70 110 Z",
      glasses: true,
      mouth: "#7c2a2a",
      blinkDelay: 0,
    },
  },
  HR: {
    name: "Layla",
    role: "HR Partner",
    bio: "Talent partner. Reads people, asks for the real story.",
    palette: {
      accent: "#e879f9", // fuchsia — matches HR category card
      glow: "rgba(232, 121, 249, 0.22)",
      speakingRing: "rgba(232, 121, 249, 0.55)",
      listeningRing: "rgba(232, 121, 249, 0.32)",
      shirt: "#374151",
    },
    features: {
      skin: "#f5d4b3",
      skinShadow: "#dbb188",
      hair: "#3b2014",
      // Wavy shoulder-length hair framing the face.
      hairPath:
        "M58 88 Q56 45 128 45 Q200 45 198 88 L202 218 Q176 204 168 178 Q172 132 128 126 Q84 132 88 178 Q80 204 54 218 Z",
      glasses: false,
      mouth: "#9b3636",
      blinkDelay: 2.4,
    },
  },
  AI_USAGE: {
    name: "Ece",
    role: "AI Usage Reviewer",
    bio: "Reviews how you frame prompts, constraints, and validation loops.",
    palette: {
      accent: "#f5f5f5",
      glow: "rgba(245, 245, 245, 0.16)",
      speakingRing: "rgba(245, 245, 245, 0.44)",
      listeningRing: "rgba(245, 245, 245, 0.24)",
      shirt: "#27272a",
    },
    features: {
      skin: "#e7c39f",
      skinShadow: "#c99a72",
      hair: "#171717",
      hairPath:
        "M68 92 Q68 48 128 48 Q188 48 188 92 L190 122 Q160 102 128 100 Q96 102 66 122 Z",
      glasses: true,
      mouth: "#7c2a2a",
      blinkDelay: 1.6,
    },
  },
  ENGLISH_PROFICIENCY: {
    name: "Nora",
    role: "English Proficiency Assessor",
    bio: "Checks technical English clarity, comprehension, and fluency.",
    palette: {
      accent: "#d4d4d8",
      glow: "rgba(212, 212, 216, 0.16)",
      speakingRing: "rgba(212, 212, 216, 0.48)",
      listeningRing: "rgba(212, 212, 216, 0.25)",
      shirt: "#18181b",
    },
    features: {
      skin: "#f0c9a2",
      skinShadow: "#d5a67c",
      hair: "#2b1b13",
      hairPath:
        "M60 90 Q62 48 128 46 Q194 48 196 90 L198 206 Q176 194 170 170 Q174 130 128 126 Q82 130 86 170 Q80 194 58 206 Z",
      glasses: false,
      mouth: "#8a2d2d",
      blinkDelay: 3.1,
    },
  },
  SYSTEM_DESIGN: {
    name: "Mira",
    role: "Staff Engineer",
    bio: "Architecture lead. Cares about how you decompose the problem.",
    palette: {
      accent: "#a3a3a3",
      glow: "rgba(163, 163, 163, 0.18)",
      speakingRing: "rgba(163, 163, 163, 0.52)",
      listeningRing: "rgba(163, 163, 163, 0.28)",
      shirt: "#2d2d2d",
    },
    features: {
      skin: "#e2b48a",
      skinShadow: "#c8966c",
      hair: "#241608",
      // Center-parted shoulder-length hair — silhouette splits over the brow.
      hairPath:
        "M62 88 Q60 45 128 45 Q196 45 194 88 L196 210 Q174 197 167 173 Q170 130 132 126 L130 60 L128 50 L126 60 L124 126 Q86 130 89 173 Q82 197 60 210 Z",
      glasses: false,
      mouth: "#7c2a2a",
      blinkDelay: 4.1,
    },
  },
  // LIVE_CODING never lands on the voice room (it routes to /coding),
  // but include for type completeness + a sensible fallback if a future
  // surface reuses the avatar in that context.
  LIVE_CODING: {
    name: "Devran",
    role: "Coding Interviewer",
    bio: "Watches your code take shape — narrate as you go.",
    palette: {
      accent: "#38bdf8", // sky — matches Live Coding category card
      glow: "rgba(56, 189, 248, 0.22)",
      speakingRing: "rgba(56, 189, 248, 0.55)",
      listeningRing: "rgba(56, 189, 248, 0.32)",
      shirt: "#1e3a5f",
    },
    features: {
      skin: "#f0caa2",
      skinShadow: "#d8aa7e",
      hair: "#1b1f2a",
      hairPath:
        "M70 92 Q70 50 128 50 Q186 50 186 92 L186 110 Q160 96 128 94 Q96 96 70 110 Z",
      glasses: true,
      mouth: "#7c2a2a",
      blinkDelay: 1.2,
    },
  },
};
