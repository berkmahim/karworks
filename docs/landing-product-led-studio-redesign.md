# Landing redesign — product-led studio

> Redesign of the public index (`app/page.tsx` → `components/landing/landing-content.tsx`) in the **product-led studio** direction, after the earlier editorial-dossier and Swiss passes.

## Problem

The previous landing read as cluttered and un-premium:
- Hero used **3 absolutely-positioned floating panels** (`InterviewStudio`) with a `kw-studio-orbit` 3D rotation + `translateZ` depth transforms, plus detached colored rectangles (`h-28 w-28`, `h-40 w-16`) — a jigsaw, not a composition.
- Hierarchy was muddy: headline, value prop, two CTAs, and a 3-tile metric strip all competed for the eye.
- Multiple colored accent tokens (`blue`/`coral`/`amber`) were applied as stripes on every block, adding noise without signal.
- Although the type system was editorial, the surface didn't *show the product* — it showed a poster of the product.

## Direction (chosen via user question)

- **Product-led studio** — the hero is the product, not copy.
- **Pain point:** "doesn't feel premium, looks ugly, UX not good."
- **Type system:** keep the editorial pairing (Instrument Serif display + Geist Mono labels) for consistency with `/legal/*` and `sign-in`/`sign-up`.
- **Theme:** respect the user theme (light + dark), unlike the previous fixed-light editorial pass.

## What changed

### Hero
- Replaced the orbiting 3D `InterviewStudio` (absolute positioning + `perspective`/`rotateX`/`translateZ` + floating shapes) with a **single, stable, composed `InterviewRoom`**: one bordered frame with hairline-separated regions.
- Regions, top → bottom:
  1. **Status bar** — live indicator (`animate-ping` pip) + compact waveform (pulse only, no orbit).
  2. **Question** — Instrument Serif prompt ("Explain the trade-off…").
  3. **Code trace** — monospace numbered lines, attached result highlighted in foreground.
  4. **Rubric / evidence packet** — three skills with source labels and a **5-tick bar** (filled ticks = score), plus a "Human review" tag in the corner.
- A single offset border panel behind the frame (`absolute -left-3 -top-3 … border bg-muted/40`) gives depth without 3D math.
- Copy: eyebrow "Voice interviews with a paper trail" / headline "The interview room that remembers." (italic-muted on "remembers.") / one-line subhead / two CTAs.

### Hierarchy & rhythm
- Introduced a shared `MonoLabel` primitive (Geist Mono, 10px, 0.22em tracking, muted-foreground) so every section eyebrow, status label, and source caption uses one consistent label.
- Headlines use `clamp()` size scales tuned for premium scale without overflow.
- Generous vertical rhythm (`py-20 lg:py-28`) and `gap-16` between headline columns.

### Experience section
- Two `FeatureCard`s (candidate / recruiter), each with: a mono-row header (`0{n} — — For {audience}`), serif title, body, and a ruled input/stages/output table mirroring the evidence aesthetic.
- Removed the multi-accent stripe per card — `bg-foreground` hairline `h-px w-10` only.

### Evidence section
- Four steps (Transcript / Rubric / Code / Decision) in a hairline grid, but titles set in Instrument Serif and each prefixed with a thin foreground rule (`h-px w-10`) instead of a colored block — premium, restrained.

### Testimonials
- Quotes set in **Instrument Serif** (previously sans) — ties the "field notes" to the editorial voice.
- Tick bars and accent stripes dropped; a single eyebrow per card.

### Marquee
- Kept (provides rhythm), thinned to `py-3`, separators at 40% opacity.

### Colophon
- `bg-muted/30` (lighter) instead of `bg-muted`; links unchanged.

### Theme behavior
- `ThemeToggle` restored to the masthead. All colors are semantic tokens (`bg-background`, `border-border`, `bg-card`, `text-muted-foreground`, `bg-muted/40`, `bg-foreground`/`text-background` for the marquee) plus `--kw-landing-*` grayscale mixins in `.kw-landing` — all invert automatically in dark mode. No fixed `#F4F1E8`/`#1A1714` palette anywhere on the index any more.

## Motion
- `kw-wave-pulse` on the hero waveform bars (per-bar delay via `--i`).
- `animate-ping` on the live indicator pip.
- `kw-marquee` on the disciplines ticker.
- A11y: `prefers-reduced-motion` disables marquee & waveform pulse (pre-existing rule in `globals.css`, unchanged).

## Verification
- `npm run build` — clean (no errors/warnings on the landing route).
- `npm run lint` — 0 errors (16 pre-existing warnings elsewhere, none in the landing file).
- `npm test` — 152 passed.
- `node scripts/find-stray-space-nodes.js` — 0 findings.
- `app/page.tsx` unchanged (still the signed-out gate that renders `<LandingContent fontClass={displaySerif.variable} />`).

## Files
- `frontend/components/landing/landing-content.tsx` — full rewrite of the public landing surface.
- `frontend/TODO.md` — Done entry + history note.
- `docs/landing-product-led-studio-redesign.md` — this file.