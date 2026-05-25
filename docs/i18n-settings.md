# Internationalization and Settings

## Purpose

The frontend now has a first-party localization layer for English and Turkish.
The goal is to keep shared application chrome, settings, and newly localized
screens free of inline copy so additional languages can be added without
rewriting components.

## Runtime Model

- `frontend/lib/i18n.ts` owns supported locales, labels, message keys, and the
  English/Turkish dictionaries.
- `frontend/lib/i18n-phrases.ts` owns Turkish translations for older UI phrases
  that have not yet been migrated to typed keys.
- `frontend/lib/legacy-localize.ts` applies those phrase translations to text
  nodes and common attributes (`placeholder`, `aria-label`, `title`, `alt`) so
  legacy screens, dynamic client content, and Clerk-rendered auth surfaces are
  localized consistently.
- `LanguageProvider` in `frontend/components/providers/language-provider.tsx`
  exposes `locale`, `setLocale`, and `t(key)` to client components.
- The selected locale is persisted in both `localStorage` and the
  `karworks_locale` cookie. The cookie lets server-rendered routes read the
  same preference later; localStorage lets the current client shell update
  immediately.
- `app/layout.tsx` reads the cookie and sets the initial `<html lang>` value.

## Settings Page

`frontend/app/(app)/settings/page.tsx` centralizes user preferences:

- Interface language: English or Turkish.
- Theme: system, light, or dark.
- Accessibility: reduced motion and compact data density.
- Interview default language: local default used by setup flows.
- Account shortcuts: profile, billing, and CV analysis.

These settings are local-first for now. When account-wide preferences are added
to the backend, keep the existing local keys as the optimistic client cache and
sync them through an authenticated settings endpoint.

## Adding Localized UI

1. Add a stable key to the English dictionary in `frontend/lib/i18n.ts`.
2. Add the matching Turkish value in the same file.
3. In client components, call `const { t } = useLanguage()` and render
   `t("your.key")`.
4. In server components, read the locale from `karworks_locale` and call the
   shared `translate(locale, key)` helper.

Avoid hardcoded product copy in components. Constants can still be used for
domain values, but user-facing labels should go through dictionary keys. If you
touch an older screen that relies on `i18n-phrases.ts`, migrate that screen to
typed keys as part of the change and remove the phrase entry when it is no
longer needed.
