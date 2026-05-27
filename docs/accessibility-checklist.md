# Accessibility Checklist

Use this checklist for new karworks UI surfaces:

- Prefer semantic landmarks: `header`, `nav`, `main`, `section`, `aside`.
- Every icon-only button needs a concise `aria-label`.
- Interactive custom elements need keyboard support; prefer `button`, `a`, or
  existing Radix/shadcn primitives first.
- Form controls must have visible labels or an `aria-label`.
- Images need meaningful `alt`; decorative imagery should use empty alt text.
- Touch targets on mobile-critical flows should be at least 44px tall/wide.
- Check dark and light mode contrast against the tokenized palette.
- Keep focus visible and avoid trapping focus outside dialogs/popovers.
