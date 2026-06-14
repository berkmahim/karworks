# Theme Pre-Paint Bootstrap

Karworks applies the active light/dark theme before the page body is parsed to avoid a light-mode flash during refreshes.

The root layout reads `karworks_theme` from cookies and applies the `dark` class to `<html>` on the server when the user explicitly selected dark mode. It also injects a tiny blocking head script that reads the existing `theme` localStorage key, resolves `system` against `prefers-color-scheme`, and updates `<html>` before the first visible paint.

The client `ThemeProvider` remains script-free. It owns runtime theme changes, keeps `localStorage.theme` for immediate browser reads, and mirrors the selected value into the `karworks_theme` cookie so future server renders can start with the correct class.
