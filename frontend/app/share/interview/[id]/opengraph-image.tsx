import { ImageResponse } from "next/og";
import {
  fetchPublicInterview,
  DISCIPLINE_LABELS,
  INTERVIEW_CATEGORY_LABELS,
  INTERVIEW_DIFFICULTY_LABELS,
  SPECIALIZATION_LABELS,
  type Discipline,
  type InterviewCategory,
  type PublicInterview,
} from "@/lib/api";

export const alt = "AI-Tech-Lead interview scorecard";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/**
 * Discipline-specific gradient accent. Picked at render time so each shared
 * link reads as its own thing in a LinkedIn feed instead of every share
 * looking identical.
 *
 * Keyed by `Discipline` (7 values) rather than `Specialization` (~30) on
 * purpose — color recognition at the discipline level is enough; we'd run
 * out of distinct hues otherwise.
 */
const DISCIPLINE_TINT: Record<Discipline, [string, string]> = {
  FRONTEND: ["#d946ef", "#ec4899"],
  BACKEND: ["#10b981", "#22c55e"],
  FULLSTACK: ["#0ea5e9", "#06b6d4"],
  MOBILE: ["#f59e0b", "#eab308"],
  DEVOPS: ["#6366f1", "#3b82f6"],
  DATA: ["#14b8a6", "#06b6d4"],
  SYSTEM_DESIGN: ["#8b5cf6", "#6366f1"],
};

/**
 * Tint for non-TECHNICAL categories where there's no discipline to key off.
 * TECHNICAL is intentionally absent — that path always picks from
 * DISCIPLINE_TINT (or DEFAULT_TINT if discipline is somehow null).
 */
const CATEGORY_TINT: Partial<Record<InterviewCategory, [string, string]>> = {
  LIVE_CODING: ["#0ea5e9", "#06b6d4"],
  HR: ["#d946ef", "#ec4899"],
};

const DEFAULT_TINT: [string, string] = ["#3b82f6", "#6366f1"];

function scoreColor(score: number): string {
  if (score >= 80) return "#34d399";
  if (score >= 60) return "#60a5fa";
  if (score >= 40) return "#fbbf24";
  return "#f87171";
}

function topicLabelFor(
  p: Pick<PublicInterview, "specialization" | "discipline" | "category">,
): string | null {
  if (p.specialization) return SPECIALIZATION_LABELS[p.specialization];
  if (p.discipline) return DISCIPLINE_LABELS[p.discipline];
  if (p.category) return INTERVIEW_CATEGORY_LABELS[p.category];
  return null;
}

export default async function Image({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const data = await fetchPublicInterview(id);

  // Fallback "share unavailable" card when the interview is missing or not
  // yet evaluated. Better than 500ing inside LinkedIn's image scraper.
  if (!data) {
    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "#020617",
            color: "#cbd5f5",
            fontSize: 48,
            fontFamily: "sans-serif",
          }}
        >
          AI-Tech-Lead
        </div>
      ),
      { ...size },
    );
  }

  // Pick a gradient tint: discipline beats category beats default. TECHNICAL
  // rows always have a discipline so they go through DISCIPLINE_TINT;
  // LIVE_CODING / HR fall through to CATEGORY_TINT for their own brand colour.
  const [tintFrom, tintTo] = data.discipline
    ? DISCIPLINE_TINT[data.discipline]
    : (data.category && CATEGORY_TINT[data.category]) || DEFAULT_TINT;
  const topicLabel = topicLabelFor(data) ?? "Software Engineering";
  const difficultyLabel = data.difficulty
    ? INTERVIEW_DIFFICULTY_LABELS[data.difficulty]
    : "Intermediate";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          background: "#020617",
          padding: 64,
          fontFamily: "sans-serif",
          color: "#e2e8f0",
        }}
      >
        {/* Top-left brand */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            fontSize: 24,
            fontWeight: 600,
            color: "#cbd5f5",
            letterSpacing: "0.02em",
          }}
        >
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              background: `linear-gradient(135deg, ${tintFrom}, ${tintTo})`,
              display: "flex",
            }}
          />
          AI-Tech-Lead
        </div>

        {/* Center: score */}
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 16,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 16,
              padding: "10px 22px",
              borderRadius: 999,
              background: "rgba(99, 102, 241, 0.12)",
              border: "1px solid rgba(99, 102, 241, 0.4)",
              color: "#c7d2fe",
              fontSize: 22,
              fontWeight: 500,
            }}
          >
            {difficultyLabel} · {topicLabel}
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "baseline",
              gap: 12,
              fontWeight: 800,
              color: scoreColor(data.overallScore),
              fontSize: 220,
              lineHeight: 1,
            }}
          >
            {data.overallScore}
            <span style={{ fontSize: 64, color: "#475569", fontWeight: 600 }}>
              /100
            </span>
          </div>

          <div
            style={{
              fontSize: 28,
              color: "#94a3b8",
              fontWeight: 500,
            }}
          >
            Verified interview score
          </div>
        </div>

        {/* Footer: sub-scores */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontSize: 22,
            color: "#94a3b8",
          }}
        >
          <div style={{ display: "flex", gap: 32 }}>
            <SubScore label="CV" value={data.cvScore} />
            <SubScore label="Live" value={data.interviewScore} />
          </div>
          <div style={{ display: "flex" }}>ai-tech-lead.com</div>
        </div>
      </div>
    ),
    { ...size },
  );
}

function SubScore({ label, value }: { label: string; value: number }) {
  return (
    <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
      <span style={{ color: "#64748b", fontSize: 18 }}>{label}</span>
      <span
        style={{ color: scoreColor(value), fontWeight: 700, fontSize: 36 }}
      >
        {value}
      </span>
    </div>
  );
}
