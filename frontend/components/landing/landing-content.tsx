import Link from "next/link";

/**
 * Marketing landing — an editorial "type specimen" direction, deliberately
 * unlike the app UI: warm bone paper, ink, one terracotta accent, a display
 * serif against grotesk body + mono labels, hairline rules and numbered
 * sections. Self-contained palette (hard-coded, theme-independent) and a pure
 * server component — no client state, only CSS motion. Signed-out visitors
 * only; `app/page.tsx` routes authenticated users away first.
 */

const serif = { fontFamily: "var(--font-display-serif)" } as const;

const INK = "#1A1714";
const ACCENT = "#BE4A24";

const DISCIPLINES = [
  "Frontend",
  "Backend",
  "Architecture",
  "Behavioral",
  "Live Coding",
  "Data",
  "DevOps",
  "Mobile",
  "Fullstack",
  "Machine Learning",
];

export function LandingContent({ fontClass }: { fontClass?: string }) {
  return (
    <main
      className={`min-h-screen bg-[#F4F1E8] text-[#1A1714] antialiased ${fontClass ?? ""}`}
      style={{ colorScheme: "light" }}
    >
      <div className="mx-auto w-full max-w-[1180px] px-5 sm:px-8">
        <Masthead />
        <Hero />
      </div>
      <Ticker />
      <div className="mx-auto w-full max-w-[1180px] px-5 sm:px-8">
        <Sections />
        <Stats />
        <ClosingCta />
      </div>
      <Colophon />
    </main>
  );
}

/* ── Masthead ─────────────────────────────────────────────────────────── */

function Masthead() {
  return (
    <header className="flex items-center justify-between border-b border-[#1A1714]/15 py-5">
      <Link href="/" className="group flex items-baseline gap-2.5">
        <span className="font-mono text-[13px] font-semibold uppercase tracking-[0.32em] text-[#1A1714]">
          Karworks
        </span>
        <span className="hidden font-mono text-[10px] uppercase tracking-[0.22em] text-[#1A1714]/45 sm:inline">
          Est. 2026
        </span>
      </Link>
      <nav className="flex items-center gap-6 font-mono text-[11px] uppercase tracking-[0.18em]">
        <a
          href="#candidates"
          className="hidden text-[#1A1714]/65 transition-colors hover:text-[#1A1714] sm:inline"
        >
          Candidates
        </a>
        <a
          href="#recruiters"
          className="hidden text-[#1A1714]/65 transition-colors hover:text-[#1A1714] sm:inline"
        >
          Recruiters
        </a>
        <Link
          href="/sign-in"
          className="text-[#1A1714]/65 transition-colors hover:text-[#1A1714]"
        >
          Sign in
        </Link>
        <Link
          href="/sign-up"
          className="rounded-[2px] bg-[#BE4A24] px-3.5 py-2 text-[#F8F5EC] transition-colors hover:bg-[#A23F1F]"
        >
          Start free
        </Link>
      </nav>
    </header>
  );
}

/* ── Hero ─────────────────────────────────────────────────────────────── */

function Hero() {
  return (
    <section className="grid gap-12 py-14 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-10 lg:py-20">
      <div className="animate-fade-in">
        <p className="font-mono text-[11px] uppercase tracking-[0.26em] text-[#BE4A24]">
          Interview practice &amp; hiring evidence
        </p>
        <h1
          style={serif}
          className="mt-7 text-[clamp(2.9rem,7vw,5.6rem)] font-normal leading-[0.98] tracking-[-0.01em]"
        >
          Where every
          <br />
          interview becomes <em className="italic text-[#BE4A24]">evidence.</em>
        </h1>
        <p className="mt-7 max-w-xl text-[1.05rem] leading-7 text-[#3A332C]">
          Candidates rehearse real voice and coding interviews with an AI that
          waits for the whole answer. Recruiters get scored, replayable evidence
          — and proof that their decisions actually track it.
        </p>
        <div className="mt-9 flex flex-wrap items-center gap-x-7 gap-y-4">
          <Link
            href="/sign-up"
            className="inline-flex items-center gap-2 rounded-[2px] bg-[#1A1714] px-6 py-3.5 text-sm font-medium text-[#F4F1E8] transition-colors hover:bg-[#BE4A24]"
          >
            Start practicing
            <span aria-hidden>→</span>
          </Link>
          <a
            href="#recruiters"
            className="group inline-flex items-center gap-2 border-b border-[#1A1714]/30 pb-1 text-sm font-medium text-[#1A1714] transition-colors hover:border-[#BE4A24] hover:text-[#BE4A24]"
          >
            I’m hiring
            <span
              aria-hidden
              className="transition-transform group-hover:translate-x-0.5"
            >
              →
            </span>
          </a>
        </div>
      </div>
      <div className="animate-slide-up-delay lg:justify-self-end">
        <Specimen />
      </div>
    </section>
  );
}

/* ── The scorecard "specimen" — an editorial artifact, not a fake dashboard ─ */

function Specimen() {
  const skills: Array<[string, number, boolean]> = [
    ["Architecture", 86, true],
    ["Communication", 71, false],
    ["Code quality", 79, false],
    ["Problem solving", 83, false],
  ];
  // Deterministic transcript waveform.
  const bars = [
    5, 9, 6, 12, 8, 14, 7, 11, 16, 9, 6, 13, 10, 18, 8, 12, 7, 15, 9, 11, 6, 14,
    10, 8, 13, 17, 9, 7, 12, 10, 15, 8, 11, 6, 13, 9,
  ];
  return (
    <figure className="relative w-full max-w-[420px]">
      <div className="absolute -right-2 -top-2 h-full w-full border border-[#1A1714]/20" />
      <div className="relative border border-[#1A1714] bg-[#FBFAF4] p-6 sm:p-7">
        <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.2em] text-[#1A1714]/55">
          <span>Scorecard</span>
          <span>No. 0428</span>
        </div>
        <div className="mt-2 border-t border-[#1A1714]/15 pt-3 font-mono text-[11px] tracking-wide text-[#1A1714]/70">
          Senior Backend · Architecture track
        </div>

        <div className="mt-6 flex items-end gap-3">
          <span
            style={serif}
            className="text-[5rem] leading-[0.8] tracking-tight"
          >
            84
          </span>
          <div className="pb-2">
            <span className="font-mono text-[11px] text-[#1A1714]/55">
              / 100
            </span>
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#1A1714]/55">
              overall
            </p>
          </div>
          <span className="mb-1 ml-auto rounded-[2px] bg-[#BE4A24]/12 px-2 py-1 font-mono text-[10px] uppercase tracking-[0.16em] text-[#BE4A24]">
            Advance
          </span>
        </div>

        <dl className="mt-6 space-y-3 border-t border-[#1A1714]/15 pt-5">
          {skills.map(([label, value, strong]) => (
            <div key={label} className="flex items-center gap-3">
              <dt className="w-32 shrink-0 font-mono text-[11px] text-[#1A1714]/70">
                {label}
              </dt>
              <dd className="flex flex-1 items-center gap-3">
                <span className="h-[3px] flex-1 bg-[#1A1714]/10">
                  <span
                    className="block h-full"
                    style={{
                      width: `${value}%`,
                      backgroundColor: strong ? ACCENT : INK,
                    }}
                  />
                </span>
                <span className="w-6 text-right font-mono text-[11px] tabular-nums text-[#1A1714]">
                  {value}
                </span>
              </dd>
            </div>
          ))}
        </dl>

        <div className="mt-6 border-t border-[#1A1714]/15 pt-4">
          <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.18em] text-[#1A1714]/55">
            <span>Transcript</span>
            <span>14 min · replayable</span>
          </div>
          <div className="mt-3 flex h-10 items-end gap-[3px]">
            {bars.map((h, i) => (
              <span
                key={i}
                className="w-full flex-1"
                style={{
                  height: `${h * 5}%`,
                  backgroundColor: i % 7 === 0 ? ACCENT : "rgba(26,23,20,0.45)",
                }}
              />
            ))}
          </div>
        </div>
      </div>
    </figure>
  );
}

/* ── Disciplines ticker ───────────────────────────────────────────────── */

function Ticker() {
  const items = [...DISCIPLINES, ...DISCIPLINES];
  return (
    <div className="my-2 overflow-hidden border-y border-[#1A1714]/15 bg-[#EFEBDF] py-3">
      <div className="kw-marquee-track">
        {items.map((d, i) => (
          <span
            key={i}
            className="mx-7 shrink-0 whitespace-nowrap font-mono text-[11px] uppercase tracking-[0.22em] text-[#1A1714]/55"
          >
            {d}
            <span className="ml-7 text-[#BE4A24]" aria-hidden>
              ✳
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}

/* ── Numbered narrative sections ──────────────────────────────────────── */

function Sections() {
  return (
    <div className="divide-y divide-[#1A1714]/15">
      <Section
        id="candidates"
        no="01"
        kicker="For candidates"
        title="A rehearsal room that talks back."
        body="Run real voice interviews — technical, behavioural, architecture — with an AI interviewer that follows a structured plan and waits for your complete answer instead of cutting you off. Solve live coding problems against real tests. Upload a CV and watch your claims become questions."
        notes={[
          "Voice & live coding",
          "Turkish or English",
          "Replay every answer",
        ]}
        figure={
          <ListSpecimen
            heading="After every session"
            rows={[
              ["Readiness score", "79 — hireable"],
              ["Strengthen", "Architecture trade-offs"],
              ["Improve", "Close answers with impact"],
              ["Next", "Repeat live coding"],
            ]}
          />
        }
      />
      <Section
        id="recruiters"
        no="02"
        kicker="For recruiters"
        title="Pipelines built on evidence, not vibes."
        body="Share a single job link. Candidates interview themselves into your pipeline, and you get structured, scored evidence — transcripts, per-skill ratings, side-by-side comparisons, branded exports. Every stage is org-scoped and audit-logged, so the trail is always there."
        notes={[
          "One link, scored pipeline",
          "Side-by-side evidence",
          "Branded scorecards",
        ]}
        reverse
        figure={
          <ListSpecimen
            heading="Senior frontend · pipeline"
            rows={[
              ["Aylin K.", "91 — shortlisted"],
              ["Berk M.", "84 — advanced"],
              ["Can D.", "78 — new"],
              ["Ready for panel", "3 candidates"],
            ]}
          />
        }
      />
      <Section
        id="difference"
        no="03"
        kicker="The difference"
        title="Decisions that survive scrutiny."
        body="Karworks never rejects anyone — people do. But it shows whether your decisions track the evidence: do the candidates you advance actually outscore the ones you pass on, and which calls run against the scores. That, plus a full audit trail and candidate data rights, is what makes a hire defensible."
        notes={[
          "No automated rejection",
          "Decision ↔ score alignment",
          "GDPR export & erase",
        ]}
        figure={
          <ListSpecimen
            heading="Hiring defensibility"
            rows={[
              ["Advanced median", "82"],
              ["Rejected median", "54"],
              ["Separation", "+28 · strong"],
              ["Evidence coverage", "96%"],
            ]}
          />
        }
      />
    </div>
  );
}

function Section({
  id,
  no,
  kicker,
  title,
  body,
  notes,
  figure,
  reverse,
}: {
  id: string;
  no: string;
  kicker: string;
  title: string;
  body: string;
  notes: string[];
  figure: React.ReactNode;
  reverse?: boolean;
}) {
  return (
    <section id={id} className="scroll-mt-20 py-16 lg:py-20">
      <div
        className={`grid gap-10 lg:grid-cols-[0.55fr_0.45fr] lg:gap-14 ${
          reverse ? "lg:[&>*:first-child]:order-2" : ""
        }`}
      >
        <div>
          <div className="flex items-baseline gap-4">
            <span
              style={serif}
              className="text-[2.5rem] leading-none text-[#BE4A24]"
            >
              {no}
            </span>
            <span className="font-mono text-[11px] uppercase tracking-[0.24em] text-[#1A1714]/55">
              {kicker}
            </span>
          </div>
          <h2
            style={serif}
            className="mt-6 max-w-xl text-[clamp(2rem,4vw,3.1rem)] font-normal leading-[1.02] tracking-[-0.01em]"
          >
            {title}
          </h2>
          <p className="mt-6 max-w-xl text-[1.02rem] leading-7 text-[#3A332C]">
            {body}
          </p>
          <ul className="mt-7 flex flex-wrap gap-x-6 gap-y-2">
            {notes.map((n) => (
              <li
                key={n}
                className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#1A1714]/60"
              >
                <span className="mr-2 text-[#BE4A24]" aria-hidden>
                  ↳
                </span>
                {n}
              </li>
            ))}
          </ul>
        </div>
        <div className="lg:pt-2">{figure}</div>
      </div>
    </section>
  );
}

function ListSpecimen({
  heading,
  rows,
}: {
  heading: string;
  rows: Array<[string, string]>;
}) {
  return (
    <div className="border border-[#1A1714]/25 bg-[#FBFAF4]">
      <div className="border-b border-[#1A1714]/15 px-5 py-3 font-mono text-[10px] uppercase tracking-[0.2em] text-[#1A1714]/55">
        {heading}
      </div>
      <dl className="divide-y divide-[#1A1714]/10">
        {rows.map(([k, v]) => (
          <div
            key={k}
            className="flex items-center justify-between px-5 py-3.5"
          >
            <dt className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#1A1714]/60">
              {k}
            </dt>
            <dd className="text-sm font-medium text-[#1A1714]">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/* ── Stats band ───────────────────────────────────────────────────────── */

function Stats() {
  const stats: Array<[string, string]> = [
    ["18 min", "Typical practice loop"],
    ["TR / EN", "Spoken interview modes"],
    ["12+", "Scored dimensions per interview"],
  ];
  return (
    <section className="grid gap-px border border-[#1A1714]/15 bg-[#1A1714]/15 sm:grid-cols-3">
      {stats.map(([value, label]) => (
        <div key={label} className="bg-[#F4F1E8] px-7 py-10">
          <p
            style={serif}
            className="text-[3.2rem] leading-none tracking-tight"
          >
            {value}
          </p>
          <p className="mt-3 font-mono text-[11px] uppercase tracking-[0.16em] text-[#1A1714]/55">
            {label}
          </p>
        </div>
      ))}
    </section>
  );
}

/* ── Closing CTA ──────────────────────────────────────────────────────── */

function ClosingCta() {
  return (
    <section className="py-20 text-center sm:py-28">
      <p className="font-mono text-[11px] uppercase tracking-[0.26em] text-[#BE4A24]">
        Start with one interview
      </p>
      <h2
        style={serif}
        className="mx-auto mt-6 max-w-3xl text-[clamp(2.4rem,5.5vw,4.4rem)] font-normal leading-[1.02] tracking-[-0.01em]"
      >
        The interview is already
        <br className="hidden sm:block" /> happening.{" "}
        <em className="italic text-[#BE4A24]">Be ready.</em>
      </h2>
      <div className="mt-10 flex flex-wrap items-center justify-center gap-x-7 gap-y-4">
        <Link
          href="/sign-up"
          className="inline-flex items-center gap-2 rounded-[2px] bg-[#1A1714] px-7 py-3.5 text-sm font-medium text-[#F4F1E8] transition-colors hover:bg-[#BE4A24]"
        >
          Create your account
          <span aria-hidden>→</span>
        </Link>
        <Link
          href="/sign-in"
          className="border-b border-[#1A1714]/30 pb-1 text-sm font-medium transition-colors hover:border-[#BE4A24] hover:text-[#BE4A24]"
        >
          Sign in
        </Link>
      </div>
    </section>
  );
}

/* ── Colophon / footer ────────────────────────────────────────────────── */

function Colophon() {
  return (
    <footer className="border-t border-[#1A1714]/15 bg-[#EFEBDF]">
      <div className="mx-auto flex w-full max-w-[1180px] flex-col gap-6 px-5 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <div>
          <p className="font-mono text-[13px] font-semibold uppercase tracking-[0.32em]">
            Karworks
          </p>
          <p className="mt-2 max-w-sm text-xs leading-5 text-[#1A1714]/55">
            AI-assisted interviews for candidates, and defensible hiring
            evidence for teams.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 font-mono text-[11px] uppercase tracking-[0.16em] text-[#1A1714]/60">
          <Link
            href="/legal/privacy"
            className="transition-colors hover:text-[#1A1714]"
          >
            Privacy
          </Link>
          <Link
            href="/legal/terms"
            className="transition-colors hover:text-[#1A1714]"
          >
            Terms
          </Link>
          <Link
            href="/legal/ai-disclosure"
            className="transition-colors hover:text-[#1A1714]"
          >
            AI disclosure
          </Link>
          <span className="text-[#1A1714]/40">© 2026</span>
        </div>
      </div>
    </footer>
  );
}
