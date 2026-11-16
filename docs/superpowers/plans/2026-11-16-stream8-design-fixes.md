# Stream8 — Design Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close the P1, P2 and minor design findings from the Stream8 critique while keeping the calm, precise visual tone.

**Architecture:** Changes stay inside the existing MUI/React structure. Shared behaviour goes in the components and contexts that already own it; no new dependency, router, or design system. New copy is added to all three i18n dictionaries. Purely local logic that can break silently (theme contrast, history restore) gets a Node test.

**Tech Stack:** React 18, MUI 5, Vite 5, Node `node:test`.

**Spec:** `.impeccable/critique/2026-11-16T21-52-07Z__src-app-jsx.md`

## Global Constraints

- Preserve the existing dark/AMOLED palette and the calm tone; no editorial redesign, no bottom navigation.
- Every user-facing string goes through `t()` and is added to `it`, `en` and `fr`.
- No new runtime dependency.
- Keyboard: every interactive control reachable and operable; visible focus retained.
- Targets: never below 24×24 CSS px; prefer 36–44 px where the control is destructive or dense.
- `npm test` and `npm run build` must pass at the end.

## Review Focus

- Light theme: primary text, contained buttons and focus ring must pass WCAG AA/3:1 after the token change.
- Watch loop: an empty service list must never dead-end; the last service must be recognisable and preselected from history.
- History removal: removing a card must be reversible and must not remain on the Home rail.
- Search: the result count and empty state must not claim a total the app has not loaded.
- First run: consent choices stay equal, onboarding can be skipped, language can be changed before the gate.

---

### Task 1: Accessible theme and shared page shell

**Files:**
- Modify: `src/theme.js`, `src/App.jsx`, `src/components/NavBar.jsx`, `src/components/ui/PageHeader.jsx`, `src/utils/router.js` (only if needed)
- Test: `test/theme-contrast.test.js`

- [x] Light palette: `primary.main = #0B6567`, `primary.dark = #084B4D`, `warning.main = #8A5A00`; export focus alpha and use `0.8` for light, `0.72` for dark/AMOLED.
- [x] Add light/dark/AMOLED contrast assertions for primary, contrast text and focus ring.
- [x] App: set `documentElement.lang` from the resolved language; set `document.title` per route and from the detail seed.
- [x] App: add a skip link before the navigation, wrap routed content in `<main id="main" tabIndex={-1}>`, and add a quiet local-first footer on content routes.
- [x] App: route `/` and `Ctrl/Cmd+K` to Search when focus is not in an editable field; make Detail back fall back to Home on a direct/shared link.
- [x] NavBar: one `<header>` banner, a `<nav>` landmark, `aria-current` in the drawer.
- [x] PageHeader: stop rendering a second `<header>`.
- [x] History removal moves off the Home rail; removal remains available in History with undo.

### Task 2: Watch loop — honest labels, context, resume, empty state, Detail error

**Files:**
- Modify: `src/components/WatchOnDialog.jsx`, `src/pages/DetailPage.jsx`, `src/components/HeroSlider.jsx`, `src/pages/HomePage.jsx`, `src/components/MediaCard.jsx`, `src/components/HorizontalList.jsx`, `src/components/HistorySection.jsx`
- Modify: `src/context/HistoryContext.jsx`, `src/utils/historyModel.js`
- Test: `test/history-model.test.js`

- [x] CTA/dialog copy: “Where to watch”, title + `S1 · E4` context, available/unavailable/last-used rows, close label, decorative avatars hidden.
- [x] Dialog empty state → “Open settings”; always offer “Manage services”; explain that mainstream rows open the title page or the service search.
- [x] History cards show `year · via Service · S1 E4`; opening one preselects/focuses the last service in the dialog and opens the dialog.
- [x] Detail: `h1` + `h2` heading order, explicit load failure with Retry, subdued rating, plain-text genres, cast alt fixed, wider cast cells.
- [x] MediaCard becomes a real link (`href`) while preserving SPA navigation; remove the redundant `aria-label`; 36 px remove target.
- [x] HistoryContext: removal returns the removed entries and `restoreEntries` puts them back; HistoryPage shows an undo snackbar.
- [x] Store the last service and episode already present in the history model; do not add a new progress field.
- [x] Hero: user pause/play, 28 px dots, 36 px pager, 8 slides, no dead click zone, shared content gutter.

### Task 3: First run — equal consent, skippable onboarding, language

**Files:**
- Modify: `src/components/ConsentDialog.jsx`, `src/components/OnboardingDialog.jsx`
- Create: `src/components/ui/LanguageSelect.jsx`
- Modify: `src/components/ui/ServiceChoiceGrid.jsx`

- [x] Consent: both choices same visual weight, symmetric labels, consequence above the fold.
- [x] Onboarding: “Skip for now” completes with zero services; confirm still requires a choice.
- [x] Language selector in both first-run dialogs.
- [x] Give `ServiceChoiceGrid` an accessible group name from its caller.

### Task 4: Search — fewer decisions, honest count

**Files:**
- Modify: `src/pages/SearchPage.jsx`

- [x] Default bar: query + type + a single Filters button with active count.
- [x] Year/rating/sort move into a dialog with “Clear filters” and “Done”.
- [x] Track `totalResults` from TMDb and distinguish loaded vs total; filtered empty state says the filter applies to loaded results.
- [x] Keep type outside the dialog; clear-all on the empty state resets everything.

### Task 5: Settings and remaining minor fixes

**Files:**
- Modify: `src/pages/SettingsPage.jsx`, `src/components/SyncSettings.jsx`, `src/pages/HistoryPage.jsx`, `src/pages/InfoPage.jsx`, `src/components/ui/ToggleRow.jsx`, `src/components/ui/ServiceChoiceGrid.jsx`

- [x] Share URL gets a visible label.
- [x] Sync check error goes through i18n.
- [x] Import history uses a button that clicks a focusable file input (keyboard works).
- [x] Empty History offers “Search”.
- [x] Settings shows the zero-services state where it matters.
- [x] Code font uses the system monospace stack; small code size 13 px.
- [x] Fix token drift only in touched files (radii/motion), including skeleton radius.

### Task 6: Verify

- [x] `npm test`
- [x] `npm run build`
- [x] Source scan: no remaining hardcoded user-facing strings in touched files; i18n key parity across `it/en/fr`.
- [x] Re-read the changed flows against the five Review Focus lines.
