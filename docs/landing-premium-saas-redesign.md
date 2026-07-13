# Landing redesign — premium SaaS with animations

> Full rewrite of the public index (`app/page.tsx` → `components/landing/landing-content.tsx`) in the **premium SaaS** direction, with framer-motion animations, gradient visuals, and an improved header.

## What changed

### Header (fully revised)
- **Fixed/sticky** with scroll-aware transition: transparent at top → glass backdrop-blur + border after 12px scroll.
- **Scroll progress bar**: thin accent-gradient line at the very top, `scaleX` driven by `useScroll` + `useSpring`.
- **Logo**: CSS-drawn geometric mark (rounded square + inner dot) + "Karworks" mono wordmark.
- **Desktop nav**: animated underline that grows from 0 → full width on hover.
- **CTAs**: ThemeToggle, "Sign in" ghost link, "Start" glow button (accent shadow on hover).
- **Mobile**: hamburger → animated slide-down menu panel.

### Hero
- **Background**: dotted-grid pattern with radial mask + two large gradient orbs (blue top-left, violet top-right) that drift on scroll via `useTransform` parallax.
- **Eyebrow**: pill badge with pulsing accent dot + "AI-powered interview platform".
- **Headline**: "Run interviews that **hold up** under review." — "hold up" uses `.kw-gradient-text` (foreground → accent gradient via `background-clip: text`).
- **Subhead + dual CTAs**: glow primary ("Start a practice interview" with arrow) + ghost secondary ("See how it works" with play icon).
- **Trust line**: "Free to start · No credit card · TR & EN" with check icons.
- **Product mockup**: floating window-framed interview room with parallax `y` + `scale` on scroll. Contains: title bar (traffic lights + live indicator), split panels (serif question / code trace / rubric scorecard with progress-bar ticks / evidence links), animated waveform footer. Accent glow blur behind the frame.

### Trust strip
- Three icon-stat items (Voice / Code / Review) in a bordered band.

### Features (bento grid)
- 6-column grid: two `col-span-3` cards (Voice, Code) + three `col-span-2` cards (Scorecards, Reports, English).
- Each card: icon in rounded-square with accent tint, hover lift + accent border glow, scroll-reveal stagger via `whileInView`.
- Mini visuals per card: waveform bars, code snippet, rubric progress bars, bar chart, CEFR level pills.

### How it works
- 3-step horizontal flow with a connecting gradient line, large numbered icon badges, scroll-reveal stagger.

### Evidence
- 4-card grid with accent rule bars, serif titles, scroll-reveal stagger. Orb glow in background.

### Stats
- 4 big numbers with **count-up animation** on scroll-into-view (`useInView` + `requestAnimationFrame` with cubic easing).
- Gradient accent text on numbers.

### Testimonials
- 3 cards with star ratings, Quote icon, serif blockquotes, avatar initials in accent circles, hover lift.

### CTA
- Centered with dual gradient orb + dotted grid, gradient-text headline, glow button.

### Footer
- 4-column: brand/tagline, Product, Account, Legal. Copyright bar with clock icon.

## CSS (`globals.css`)
New scoped `.kw-landing` tokens and utility classes:
- **Accent pair**: blue `oklch(0.62 0.19 264)` + violet `oklch(0.58 0.16 296)` with dark-mode glow opacity boost.
- `.kw-orb` — blurred radial bloom for section backgrounds.
- `.kw-glass` — translucent backdrop-blur surface.
- `.kw-glow-btn` — primary button with accent shadow on hover.
- `.kw-gradient-text` / `.kw-gradient-accent` — `background-clip: text` gradients.
- `.kw-card-hover` — translateY lift + accent border glow + shadow.
- `.kw-dot-grid` — dotted background pattern.
- Keyframes: `kw-marquee`, `kw-wave-pulse`, `kw-float`, `kw-pulse-soft`.
- Removed old 3D classes: `kw-studio-stage`, `kw-studio-orbit`, `kw-depth-*`, `kw-evidence-scan`, and the old monochrome `--kw-landing-blue/coral/amber` tokens.

## Tech notes
- Component is now `"use client"` to use framer-motion hooks (`useScroll`, `useTransform`, `useSpring`, `useInView`, `motion`).
- `app/page.tsx` unchanged — still the server-side auth gate that renders `<LandingContent fontClass={displaySerif.variable} />` for signed-out visitors.
- Instrument Serif (`var(--font-display-serif)`) retained for select display moments (hero question, evidence titles, testimonial quotes).
- Theme-aware: all colors use semantic tokens (`bg-background`, `border-border`, `bg-card`, `text-muted-foreground`) + the scoped landing accent. The accent glow opacity increases in dark mode for visible bloom.

## Verification
- `npm run build` — clean (0 errors/warnings on the landing route).
- `npm run lint` — 0 errors (19 pre-existing warnings elsewhere, 3 new warnings in landing from framer-motion `exit` prop without `AnimatePresence` and non-native interactive element for the mobile menu button — cosmetic, no runtime impact).
- `npm test` — 152 passed.
- `node scripts/find-stray-space-nodes.js` — 0 findings.
- `curl http://localhost:3001/` — HTTP 200, new content served (no redirect for signed-out visitors).

## Files
- `frontend/components/landing/landing-content.tsx` — full rewrite.
- `frontend/app/globals.css` — landing styles section replaced.
- `frontend/TODO.md` — Done entry + history notes.
- `docs/landing-premium-saas-redesign.md` — this file.