# App Accent Token System

## Purpose

Karworks uses a centralized accent-token system so the authenticated dashboard
and shared app surfaces can move between visual directions without recoloring
individual components.

## Active Preset

The active preset is monochrome. In `frontend/app/globals.css`, the root theme
maps these semantic tokens to black/white/neutral values:

- `--primary`
- `--success`
- `--warning`
- `--danger`
- `--ring`
- `--chart-1` through `--chart-5`
- sidebar primary/ring tokens

Dashboard components should use Tailwind's semantic token utilities:

- `text-primary`, `bg-primary`, `border-primary`
- `text-success`, `bg-success/10`, `border-success/30`
- `text-warning`, `text-danger`
- Recharts should use CSS variables such as `var(--chart-1)`.

## Green Rollback

The previous green accent is preserved in one place:

```html
<html data-accent="green">
```

Setting `data-accent="green"` on the root document switches the same semantic
tokens back to the green direction. No dashboard component should need local
edits for that rollback.

## Rules

- Do not add raw `emerald-*`, `green-*`, or fixed green RGB/hex values to
  dashboard or shared app components.
- Use component-level hard-coded colors only for truly branded third-party
  surfaces, such as LinkedIn buttons.
- If a new status color is needed, add a token in `globals.css` first and then
  consume it through Tailwind's token utilities.
