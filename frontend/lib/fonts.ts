import { Instrument_Serif } from "next/font/google";

/**
 * Display serif for the public marketing surfaces (landing, legal, auth) —
 * high-contrast and editorial, deliberately unlike the app's grotesk UI type.
 * Shared so the font is declared once and `next/font` can dedupe it. Apply
 * `displaySerif.variable` on a wrapper, then reference `var(--font-display-serif)`.
 */
export const displaySerif = Instrument_Serif({
  weight: "400",
  style: ["normal", "italic"],
  subsets: ["latin"],
  variable: "--font-display-serif",
});
