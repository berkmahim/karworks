# Karworks Design Language

> **Practical reference for building any page in the Karworks frontend.**
> Covers the premium SaaS visual system established across the landing,
> dashboard, and sidebar. Follow these patterns so new pages look consistent
> without guesswork.

---

## 1. Design philosophy

| Principle | What it means in practice |
|-----------|--------------------------|
| **Product over poster** | Show the product (mockups, data, evidence), not stock illustrations or abstract gradients alone. |
| **Calm density** | Rich information, generous whitespace, restrained color. Never cluttered, never empty. |
| **Motion with purpose** | Animations guide attention (entrance reveals, count-ups, scroll progress) — never decorative spinners or parallax for its own sake. |
| **Theme-aware by default** | Every color is a semantic token that inverts in dark mode. No hardcoded hex/oklch outside `globals.css`. |
| **Server-first** | Pages are server components that fetch data; only the parts that *need* browser APIs (animations, charts, interactivity) become client components. |

---

## 2. Color system

### 2.1 Semantic tokens (use these everywhere)

All colors are CSS custom properties defined in `app/globals.css` under `:root` and `.dark`. **Never hardcode hex/oklch in components** — always reference a token.

| Token | Light value | Dark value | Use for |
|-------|------------|------------|---------|
| `--background` | near-white `oklch(0.985 …)` | near-black `oklch(0.13 …)` | Page background |
| `--foreground` | near-black `oklch(0.18 …)` | near-white `oklch(0.96 …)` | Primary text, primary button bg |
| `--card` | pure white | dark surface | Card backgrounds |
| `--muted` | light gray | dark gray | Muted backgrounds, hover states |
| `--muted-foreground` | mid gray | light gray | Secondary text, labels |
| `--border` | light gray `oklch(0.86 …)` | `white/10%` | All borders, hairlines |
| `--primary` | = `--foreground` | = `--foreground` | Active states, primary actions |
| `--primary-foreground` | = `--background` | = `--background` | Text on primary |
| `--success` | dark | white | Success states (checkmarks, badges) |
| `--warning` | dark gray | light gray | Warning banners |
| `--destructive` / `--danger` | red | red | Destructive actions, errors |

**Tailwind usage:** `bg-background`, `text-foreground`, `border-border`, `bg-card`, `text-muted-foreground`, `bg-muted`, `text-primary`, `bg-primary`, `text-primary-foreground`, `text-success`, `bg-success/10`, `text-warning`, `bg-warning/10`, `text-destructive`.

### 2.2 Landing accent (blue/violet pair)

A scoped accent pair is defined inside `.kw-landing` and applied to marketing surfaces. For app-panel pages that want the same accent, set it as an inline CSS var on a top-level wrapper:

```tsx
const ACCENT = "oklch(0.62 0.19 264)";       // blue
const ACCENT_2 = "oklch(0.58 0.16 296)";     // violet

<div style={{ ["--kw-accent" as string]: ACCENT, ["--kw-accent-2" as string]: ACCENT_2 }}>
  {/* children can use var(--kw-accent) */}
</div>
```

| Token | Value | Dark override | Use for |
|-------|-------|---------------|---------|
| `--kw-accent` | `oklch(0.62 0.19 264)` (blue) | same | Icon tints, chart strokes, active bars |
| `--kw-accent-2` | `oklch(0.58 0.16 296)` (violet) | same | Gradient endpoints, secondary fills |
| `--kw-glow-op` | `0.14` | `0.22` | Orb/bloom opacity |
| `--kw-card-shadow` | `0 4px 24px fg/6%` | `0 4px 24px black/30%` | Card elevation |
| `--kw-mockup-shadow` | `0 24px 80px fg/12%` | `0 24px 80px black/50%` | Hero mockups |

**Accent tint background** (for icon squares, active states):
```tsx
style={{ background: `color-mix(in oklch, ${ACCENT} 10%, transparent)` }}
```

---

## 3. Typography

### 3.1 Font families

| Role | Font | CSS var | Where declared |
|------|------|---------|----------------|
| Body / UI | Geist Sans | `--font-geist-sans` | `app/layout.tsx` |
| Mono / labels | Geist Mono | `--font-geist-mono` | `app/layout.tsx` |
| Display serif (marketing) | Instrument Serif | `--font-display-serif` | `lib/fonts.ts` |

### 3.2 Type scale

| Element | Classes | Size |
|---------|---------|------|
| Page H1 (dashboard) | `text-3xl font-semibold tracking-tight sm:text-4xl` | 30–36px |
| Landing H1 | `text-[clamp(2.5rem,6.5vw,4.5rem)] font-semibold leading-[1.04]` | fluid |
| Section H2 | `text-[clamp(2rem,4.5vw,3.5rem)] font-semibold leading-[1.05]` | fluid |
| Card title | `text-base font-semibold` | 16px |
| Body | `text-sm leading-6` or `text-sm leading-7` | 14px |
| Eyebrow / label | `font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground` | 10px |
| KPI value | `text-2xl font-bold tabular-nums tracking-tight` | 24px |

### 3.3 Mono label pattern

The mono eyebrow is the signature label style across the app. Use it for section headers, status labels, and metadata:

```tsx
<span className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
  Product experience
</span>
```

### 3.4 Gradient text

For accent words in headlines:

```tsx
<h1>
  Welcome back, <span className="kw-gradient-text">Candidate</span>
</h1>
```

`.kw-gradient-text` — foreground → accent (for names, key phrases).
`.kw-gradient-accent` — accent → accent-2 (for numbers, stats).

---

## 4. Spacing & layout

### 4.1 Page container

**App panel** (inside `AppShell`): the shell already wraps content in `mx-auto max-w-[1480px]`. Page content starts with:

```tsx
<div className="flex flex-col gap-6">
  {/* sections */}
</div>
```

**Marketing/landing**: own container, no shell:

```tsx
<div className="mx-auto w-full max-w-[1200px] px-5 sm:px-8">
```

### 4.2 Section rhythm

| Level | Spacing |
|-------|---------|
| Between page sections | `gap-6` (24px) in the page wrapper |
| Between cards in a grid | `gap-4` (16px) or `gap-5` (20px) |
| Landing section vertical | `py-20 lg:py-28` |
| Card internal padding | `p-6` (default) or `p-5` (compact) or `sm:p-8` (generous) |

### 4.3 Grid patterns

**KPI row** — 4 cards:
```tsx
<div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
```

**Two-column main + sidebar**:
```tsx
<div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
```

**Three-column**:
```tsx
<div className="grid gap-6 xl:grid-cols-[1fr_1.2fr_1fr]">
```

**Bento grid (landing features)**:
```tsx
<div className="grid gap-5 lg:grid-cols-6">
  {/* col-span-3 + col-span-3, or col-span-2 × 3 */}
</div>
```

---

## 5. Corner radius

The app uses a dual-radius system:

| Element | Radius | Class |
|---------|--------|-------|
| Buttons, badges, small controls | `0.25rem` (4px) | `rounded-sm` (default from `--radius`) |
| Cards, panels, action tiles | `0.625rem` (10px) | `rounded-lg` or `rounded-xl` |
| Pills, status dots | full | `rounded-full` |
| Logo mark | `0.5rem` (8px) | `rounded-lg` |

**Rule of thumb:** structural containers (cards, mockups, banners) get `rounded-xl`; interactive elements inside them get `rounded-lg` or `rounded-md`; tiny inline elements get `rounded-full` or `rounded-sm`.

The existing shadcn `Card` primitive uses `rounded-sm` by default — override with `className="rounded-xl"` when using the premium style:

```tsx
<Card className="rounded-xl">
```

---

## 6. Component patterns

### 6.1 KPI card

The signature data card with icon, count-up value, and sub-text:

```tsx
<Card className="rounded-xl transition-all hover:border-foreground/20 hover:shadow-md">
  <CardHeader className="flex flex-row items-center justify-between pb-3">
    <CardTitle className="text-xs font-medium text-muted-foreground">
      {label}
    </CardTitle>
    <div
      className="flex h-8 w-8 items-center justify-center rounded-lg"
      style={{ background: `color-mix(in oklch, ${ACCENT} 10%, transparent)` }}
    >
      <Icon className="h-4 w-4" style={{ color: ACCENT }} />
    </div>
  </CardHeader>
  <CardContent>
    <p className="text-2xl font-bold tabular-nums tracking-tight">{value}</p>
    <p className="mt-1 text-xs text-muted-foreground">{sub}</p>
  </CardContent>
</Card>
```

### 6.2 Action tile

A link card for navigation shortcuts, with accent and muted variants:

```tsx
<Link
  href={href}
  className={`group flex items-center gap-3 rounded-xl border p-4 transition-all hover:shadow-md ${
    accent
      ? "border-primary/25 bg-primary/5 hover:border-primary/40 hover:bg-primary/10"
      : "border-border bg-card hover:border-foreground/20"
  }`}
>
  <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${
    accent ? "bg-primary/10 text-primary" : "border border-border bg-muted/40 text-muted-foreground group-hover:text-foreground"
  }`}>
    {icon}
  </div>
  <div className="min-w-0 flex-1">
    <p className="text-sm font-medium">{title}</p>
    <p className="mt-0.5 line-clamp-2 text-xs leading-5 text-muted-foreground">{text}</p>
  </div>
  <ArrowRight className="h-4 w-4 text-muted-foreground opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-100" />
</Link>
```

### 6.3 List row (recent items)

A row with status icon, title/metadata, and trailing value or action:

```tsx
<div className="group flex items-center gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-muted/50">
  <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg"
       style={{ background: active ? `color-mix(in oklch, ${ACCENT} 10%, transparent)` : "var(--muted)" }}>
    <Icon className="h-4 w-4" style={{ color: active ? ACCENT : "var(--muted-foreground)" }} />
  </div>
  <div className="min-w-0 flex-1">
    <p className="truncate text-sm font-medium">{title}</p>
    <p className="mt-0.5 text-xs text-muted-foreground">{metadata}</p>
  </div>
  <span className="flex-shrink-0 text-sm font-bold tabular-nums">{value}</span>
</div>
```

### 6.4 Status badge

```tsx
<Badge variant="outline" className="rounded-md">
  <TrendingUp className="h-3 w-3" style={{ color: ACCENT }} />
  +24% improvement
</Badge>
```

| Status | Classes |
|--------|---------|
| Success / scored | `border-success/30 bg-success/10 text-success` |
| Warning / in-progress | `border-warning/30 bg-warning/10 text-warning` |
| Danger / failed | `border-danger/30 bg-danger/10 text-danger` |
| Neutral / outline | `variant="outline"` + `rounded-md` |

### 6.5 Section header

Standard section intro with eyebrow + title + subtitle:

```tsx
<div className="max-w-2xl">
  <span className="font-mono text-[11px] uppercase tracking-[0.24em] text-muted-foreground">
    {eyebrow}
  </span>
  <h2 className="mt-5 text-[clamp(2rem,4.5vw,3.5rem)] font-semibold leading-[1.05] tracking-[-0.02em]">
    {title} <span className="kw-gradient-text">{accentWord}</span>
  </h2>
  <p className="mt-5 text-base leading-7 text-muted-foreground">{subtitle}</p>
</div>
```

### 6.6 Progress bar

```tsx
<div className="h-2.5 overflow-hidden rounded-full bg-muted">
  <div
    className="h-full rounded-full transition-all"
    style={{
      width: `${pct}%`,
      background: `linear-gradient(90deg, ${ACCENT}, ${ACCENT_2})`,
    }}
  />
</div>
```

### 6.7 Empty state

When a section has no data, show a centered icon + message (not a blank card):

```tsx
<div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-muted/50">
    <Icon className="h-6 w-6 text-muted-foreground" />
  </div>
  <div>
    <p className="text-sm font-medium">No data yet</p>
    <p className="mt-1 text-xs text-muted-foreground">Actionable hint goes here.</p>
  </div>
</div>
```

---

## 7. Visual effects

### 7.1 Gradient orb (section background bloom)

A large, blurred, semi-transparent circle that adds depth behind a section:

```tsx
<div className="kw-orb left-[-8%] top-[-5%] h-[480px] w-[480px]" aria-hidden>
  <div
    className="h-full w-full rounded-full"
    style={{ background: ACCENT, opacity: "var(--kw-glow-op)" }}
  />
</div>
```

**Placement:** position `absolute` inside a `relative overflow-hidden` section. Always `aria-hidden` and `pointer-events-none` (the `.kw-orb` class handles the latter). Use 1–2 orbs per section max.

### 7.2 Glass surface (header backdrop)

```tsx
<header className="fixed inset-x-0 top-0 z-50 kw-glass border-b border-border">
```

`.kw-glass` = `background: background/72%` + `backdrop-filter: blur(16px) saturate(180%)`.

### 7.3 Dotted grid (hero background)

```tsx
<div
  className="kw-dot-grid absolute inset-0 opacity-50"
  style={{
    maskImage: "radial-gradient(ellipse 80% 60% at 50% 30%, black 40%, transparent 100%)",
    WebkitMaskImage: "radial-gradient(ellipse 80% 60% at 50% 30%, black 40%, transparent 100%)",
  }}
  aria-hidden
/>
```

The mask fades the grid at the edges so it doesn't hit the section boundary hard.

### 7.4 Glow button (marketing primary CTA)

```tsx
<Link href="/sign-up" className="kw-glow-btn inline-flex h-12 items-center gap-2 px-6 text-sm font-medium">
  Start <ArrowRight className="h-4 w-4" />
</Link>
```

`.kw-glow-btn` = foreground bg / background text + accent box-shadow on hover + 1px lift.

### 7.5 Card hover lift (landing/feature cards)

```tsx
<div className="kw-card-hover rounded-xl border border-border bg-card p-6">
```

`.kw-card-hover:hover` = `translateY(-4px)` + accent border glow + accent-tinted shadow.

### 7.6 Shadow scale

| Level | Value | Use for |
|-------|-------|---------|
| Subtle | `hover:shadow-md` | KPI cards, action tiles |
| Card | `var(--kw-card-shadow)` = `0 4px 24px fg/6%` | Feature cards, panels |
| Mockup | `var(--kw-mockup-shadow)` = `0 24px 80px fg/12%` | Hero product mockups |

---

## 8. Animation

### 8.1 Framer-motion entrance (the standard pattern)

Every section/card animates in on mount with a small upward translate + fade. Stagger by index × 0.08s:

```tsx
import { motion } from "framer-motion";

<motion.div
  initial={{ opacity: 0, y: 20 }}
  animate={{ opacity: 1, y: 0 }}
  transition={{ duration: 0.4, delay: index * 0.08 }}
>
  {/* content */}
</motion.div>
```

**Variants:**

| Context | `initial` | `animate` | `transition.duration` | `delay` |
|---------|-----------|-----------|----------------------|---------|
| Hero elements | `{ opacity: 0, y: 16 }` | `{ opacity: 1, y: 0 }` | `0.5` | `0.08 × n` |
| KPI cards | `{ opacity: 0, y: 20 }` | `{ opacity: 1, y: 0 }` | `0.4` | `0.08 × n` |
| Sections on scroll | `{ opacity: 0, y: 24 }` | via `whileInView` | `0.45` | `0.06–0.12` |

### 8.2 Scroll-triggered reveal (landing)

For sections that should animate when scrolled into view (not on mount):

```tsx
<motion.div
  initial={{ opacity: 0, y: 24 }}
  whileInView={{ opacity: 1, y: 0 }}
  viewport={{ once: true, margin: "-80px" }}
  transition={{ duration: 0.45, delay: index * 0.08 }}
>
```

`once: true` = animate only the first time it enters the viewport.
`margin: "-80px"` = trigger slightly before fully in view.

### 8.3 Count-up animation (KPI numbers)

```tsx
import { useInView } from "framer-motion";
import { useEffect, useRef, useState } from "react";

function CountUp({ to }: { to: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const isInView = useInView(ref, { once: true });
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!isInView) return;
    let frame: number;
    const start = performance.now();
    const duration = 1200;
    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);  // cubic ease-out
      setCount(Math.floor(to * eased));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [isInView, to]);

  return <span ref={ref}>{count}</span>;
}
```

### 8.4 Scroll progress bar (landing header)

```tsx
import { useScroll, useSpring } from "framer-motion";

function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 100, damping: 30, restDelta: 0.001 });
  return (
    <motion.div style={{ scaleX }} className="fixed left-0 top-0 z-[60] h-0.5 w-full origin-left">
      <div className="h-full w-full" style={{ background: `linear-gradient(90deg, ${ACCENT}, ${ACCENT_2})` }} />
    </motion.div>
  );
}
```

### 8.5 CSS keyframe animations

Defined in `globals.css`, use the utility classes directly:

| Class | Effect | Use for |
|-------|--------|---------|
| `.kw-marquee-track` | Horizontal infinite scroll | Disciplines ticker |
| `.kw-wave-bar` | Vertical pulse (scaleY + opacity) | Audio waveform bars |
| `.kw-float` | Gentle up-down (6s loop) | Floating decorative elements |
| `kw-pulse-soft` (keyframe) | Opacity + scale pulse | Live status dots |

**Reduced motion:** all CSS animations are disabled under `@media (prefers-reduced-motion: reduce)`. Framer-motion respects this automatically.

### 8.6 Parallax (hero mockup / orbs)

```tsx
import { useScroll, useTransform } from "framer-motion";

const { scrollY } = useScroll();
const mockupY = useTransform(scrollY, [0, 600], [0, 80]);
const mockupScale = useTransform(scrollY, [0, 600], [1, 0.96]);

<motion.div style={{ y: mockupY, scale: mockupScale }}>
  <ProductMockup />
</motion.div>
```

---

## 9. Charts (recharts)

### 9.1 Area chart (performance trend)

The standard chart for score/time data:

```tsx
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

<ResponsiveContainer width="100%" height="100%">
  <AreaChart data={data} margin={{ top: 10, right: 10, bottom: 0, left: -20 }}>
    <defs>
      <linearGradient id="scoreGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor={ACCENT} stopOpacity={0.3} />
        <stop offset="100%" stopColor={ACCENT} stopOpacity={0} />
      </linearGradient>
    </defs>
    <XAxis dataKey="label" stroke="var(--muted-foreground)" fontSize={11} tickLine={false} axisLine={false} />
    <YAxis stroke="var(--muted-foreground)" fontSize={11} tickLine={false} axisLine={false} domain={[0, 100]} />
    <Tooltip
      contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: "8px", fontSize: "12px" }}
      labelStyle={{ color: "var(--foreground)" }}
    />
    <Area type="monotone" dataKey="score" stroke={ACCENT} strokeWidth={2.5} fill="url(#scoreGrad)"
      dot={{ r: 4, fill: "var(--background)", stroke: ACCENT, strokeWidth: 2 }}
      activeDot={{ r: 6, fill: ACCENT, stroke: "var(--background)", strokeWidth: 2 }}
    />
  </AreaChart>
</ResponsiveContainer>
```

### 9.2 Chart conventions

| Setting | Value | Reason |
|---------|-------|--------|
| Container height | `h-[280px]` (full chart) / `h-10` (sparkline) | Consistent across pages |
| Stroke color | `ACCENT` (`oklch(0.62 0.19 264)`) | Brand accent |
| Gradient fill | `ACCENT` 30% → 0% | Depth without heaviness |
| Axis stroke | `var(--muted-foreground)` | Theme-aware |
| Axis font size | `11` | Compact, secondary |
| Tick/axis lines | `false` | Clean, no chartjunk |
| Tooltip | `var(--card)` bg, `var(--border)` border, `8px` radius | Matches card style |
| Y domain | `[0, 100]` for scores | Consistent scale |

### 9.3 Other chart types

- **Donut (PieChart):** `innerRadius={55} outerRadius={80} paddingAngle={3}` with a centered total overlay.
- **Horizontal bar (BarChart):** `layout="vertical"`, `barSize={16}`, `radius={[0, 6, 6, 0]}`.
- **Radial progress (RadialBarChart):** `innerRadius="70%" outerRadius="100%"` with a centered current/target label.
- **Sparkline (mini AreaChart):** `margin={{ top: 2, bottom: 2, left: 0, right: 0 }}`, no axes, just the area.

---

## 10. Page structure pattern

### 10.1 Server/client split

Most pages follow this pattern — a server component for data, a client component for presentation:

**Server page** (`app/(app)/some-page/page.tsx`):
```tsx
import { auth, currentUser } from "@clerk/nextjs/server";
import { SomeContent } from "@/components/some-page/some-content";
import { fetchSomething } from "@/lib/api";

export default async function SomePage() {
  const [user, { getToken }] = await Promise.all([currentUser(), auth()]);
  const token = await getToken();
  const data = token ? await fetchSomething(token) : null;

  return <SomeContent data={data} displayName={user?.firstName ?? "User"} />;
}
```

**Client component** (`components/some-page/some-content.tsx`):
```tsx
"use client";
import { motion } from "framer-motion";

export function SomeContent({ data, displayName }: Props) {
  return (
    <div className="flex flex-col gap-6" style={{ ["--kw-accent" as string]: ACCENT }}>
      <WelcomeHeader name={displayName} />
      <KpiRow data={data} />
      {/* ... */}
    </div>
  );
}
```

### 10.2 App-panel page template

A typical app-panel page structure:

```
┌─────────────────────────────────────────────┐
│ Welcome header (gradient orb + CTAs)         │  motion entrance
├─────────────────────────────────────────────┤
│ [KPI]  [KPI]  [KPI]  [KPI]                   │  4-col grid, count-up
├─────────────────────────────────────────────┤
│ ┌─── Main chart ───────┐ ┌─ Sidebar ──────┐ │  1.5fr / 1fr split
│ │  AreaChart           │ │  Action tiles  │ │
│ │                      │ │  Daily card    │ │
│ └──────────────────────┘ └────────────────┘ │
├─────────────────────────────────────────────┤
│ Recent items list                            │  full width
├─────────────────────────────────────────────┤
│ Readiness / progress / secondary panel       │  full width
└─────────────────────────────────────────────┘
```

### 10.3 Landing page template

```
┌─────────────────────────────────────────────┐
│ Fixed header (glass on scroll + progress bar)│
├─────────────────────────────────────────────┤
│ Hero (orbs + dotted grid + headline + CTA    │  parallax mockup
│   + product mockup)                          │
├─────────────────────────────────────────────┤
│ Trust strip (3 icon-stats)                   │
├─────────────────────────────────────────────┤
│ Features (bento grid with mini visuals)       │  whileInView reveal
├─────────────────────────────────────────────┤
│ How it works (3-step horizontal flow)         │
├─────────────────────────────────────────────┤
│ Evidence (4-card grid)                        │
├─────────────────────────────────────────────┤
│ Stats (count-up numbers)                      │
├─────────────────────────────────────────────┤
│ Testimonials (3 cards, serif quotes)          │
├─────────────────────────────────────────────┤
│ CTA (gradient orb + dotted grid + button)     │
├─────────────────────────────────────────────┤
│ Footer (4-column links)                       │
└─────────────────────────────────────────────┘
```

---

## 11. Sidebar pattern

### 11.1 Structure

```
┌──────────────────┐
│ Logo (gradient)   │  h-16, border-b
├──────────────────┤
│ MAIN              │  mono group label
│  ▪ Overview       │  active = left accent bar + bg-primary/10
│  ▪ Start interview│
│  ▪ Browse jobs    │
│  ▪ Applications   │
│                   │
│ PRACTICE          │
│  ▪ CV analysis    │
│  ▪ History        │
│  ▪ Career coach   │
│  ▪ Growth         │
│                   │
│ ACCOUNT           │
│  ▪ Profile        │
│  ▪ Billing        │
│  ▪ Settings       │
├──────────────────┤
│ Quick action link │  accent border + icon + chevron
│ User avatar | 🌙  │
│ Collapse button   │
└──────────────────┘
```

### 11.2 Active state

```tsx
<Link
  className={`group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all ${
    active ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
  }`}
>
  {active && (
    <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-primary" />
  )}
  <span className="flex-shrink-0">{icon}</span>
  {!collapsed && <span>{label}</span>}
</Link>
```

### 11.3 Group label

```tsx
<p className="px-3 pb-1 font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground/60">
  {groupLabel}
</p>
```

---

## 12. Header pattern (landing)

### 12.1 Fixed glass header with scroll detection

```tsx
const [scrolled, setScrolled] = useState(false);
useEffect(() => {
  const onScroll = () => setScrolled(window.scrollY > 12);
  window.addEventListener("scroll", onScroll, { passive: true });
  return () => window.removeEventListener("scroll", onScroll);
}, []);

<header className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${
  scrolled ? "border-b border-border kw-glass" : "border-b border-transparent"
}`}>
```

### 12.2 Nav link with animated underline

```tsx
<a className="group relative text-sm text-muted-foreground transition-colors hover:text-foreground">
  {children}
  <span className="absolute -bottom-1 left-0 h-px w-0 bg-foreground transition-all duration-300 group-hover:w-full" />
</a>
```

---

## 13. Icon usage

Icons come from `lucide-react`. Standard sizing:

| Context | Size class | Example icons |
|---------|-----------|---------------|
| Card header icon | `h-4 w-4` | Mic, Award, TrendingUp, FileText |
| Action tile icon | `h-5 w-5` | BriefcaseBusiness, Layers, UserCog |
| Step / large badge | `h-7 w-7` | Sparkles, Mic |
| Inline / badge | `h-3 w-3` or `h-3.5 w-3.5` | Check, ArrowRight, Clock |
| Empty state | `h-6 w-6` | Context icon |

**Icon + accent tint pattern** (used everywhere):
```tsx
<div
  className="flex h-8 w-8 items-center justify-center rounded-lg"
  style={{ background: `color-mix(in oklch, ${ACCENT} 10%, transparent)` }}
>
  <Icon className="h-4 w-4" style={{ color: ACCENT }} />
</div>
```

---

## 14. Do's and don'ts

### Do
- Use semantic tokens (`bg-card`, `text-muted-foreground`, `border-border`) for all colors.
- Use `rounded-xl` on cards and `rounded-lg` on interactive elements inside them.
- Add `tabular-nums` to numeric values so they don't jitter on count-up.
- Set `--kw-accent` as an inline CSS var on the page wrapper if you use the accent.
- Use `aria-hidden` on all decorative elements (orbs, grids, shapes).
- Use `framer-motion` for entrance animations; CSS keyframes for loops.
- Provide empty states with an icon + message + actionable hint.
- Stagger animations by `index * 0.08` for a natural cascade.
- Keep server components for data fetching; extract client components only for interactive/animated parts.

### Don't
- Don't hardcode hex/oklch colors in component files — use tokens or the `ACCENT` constant.
- Don't use `rounded-2xl` or larger — the system caps at `rounded-xl` (10px) for structural elements.
- Don't add heavy shadows — use the defined shadow scale or `hover:shadow-md`.
- Don't use gradients on large backgrounds — gradients are for text, orbs, and progress bars only.
- Don't animate `display` or `visibility` — use `opacity` and `transform`.
- Don't forget `prefers-reduced-motion` — CSS animations are covered; for framer-motion, prefer `whileInView` with `once: true`.
- Don't use emojis or decorative illustrations — the system is icon-driven (lucide).
- Don't mix radius systems — if a card is `rounded-xl`, its children should be `rounded-lg` or smaller.

---

## 15. File map

| File | Role |
|------|------|
| `app/globals.css` | All design tokens, keyframes, utility classes (`.kw-*`) |
| `lib/fonts.ts` | Display serif declaration (`--font-display-serif`) |
| `app/layout.tsx` | Geist Sans + Geist Mono font loading, theme bootstrap |
| `components/ui/card.tsx` | Card primitives (`Card`, `CardHeader`, `CardTitle`, `CardContent`) |
| `components/ui/button.tsx` | Button variants (`default`, `outline`, `ghost`, `secondary`, `destructive`) |
| `components/ui/badge.tsx` | Badge component |
| `components/layout/app-sidebar.tsx` | Sidebar with grouped nav, active states, quick action |
| `components/layout/app-shell.tsx` | Shell wrapper (sidebar + header + main + footer) |
| `components/landing/landing-content.tsx` | Landing page reference implementation |
| `components/dashboard/dashboard-content.tsx` | Dashboard reference implementation |
| `app/(app)/dashboard-sample/page.tsx` | Sample dashboard with mock data (reference) |

---

## 16. Quick-start checklist for a new page

1. **Create the server page** in `app/(app)/your-page/page.tsx` — fetch data via `lib/api.ts`, pass to a client component.
2. **Create the client component** in `components/your-page/your-content.tsx` — add `"use client"`, import `motion` from `framer-motion`.
3. **Set the accent** on the wrapper: `style={{ ["--kw-accent" as string]: "oklch(0.62 0.19 264)" }}`.
4. **Use the page shell**: `<div className="flex flex-col gap-6">` as the root.
5. **Add a welcome header** with gradient-text name + CTA buttons.
6. **Add KPI cards** if there are key metrics — use the count-up pattern.
7. **Add charts** with recharts — use `ACCENT` for strokes, gradient fills, `var(--muted-foreground)` for axes.
8. **Add list/table sections** — use the list-row pattern with status icons.
9. **Add empty states** for sections that might have no data.
10. **Stagger animations** by `index * 0.08`.
11. **Verify**: `npm run build && npm run lint && npm test && node scripts/find-stray-space-nodes.js`.
12. **Document**: add a Done entry to `TODO.md` and a doc in `docs/`.