# Guided Tutorials (driver.js) — Plan

> **STATUS: PLAN ONLY — DO NOT BUILD / IMPLEMENT YET.**
>
> This document records the agreed direction so far. `driver.js` is already installed; **do not start implementation straight away.** Continue asking further questions to refine tutorial copy, labels, and edge cases until the user explicitly says to build.

## Goal

Add a **Tutorials** section near the top of **Settings** (before App Preferences) that lets users launch guided, in-app tours explaining how the Emergency Contact App works, powered by **`driver.js`**. Also add a **first-run welcome modal** asking whether to take the App Overview tour, and enhance the **Home empty state** with onboarding choices for a new/empty directory.

`driver.js` is small, framework-agnostic, works with Vue 3 plain JS, and once bundled by Vite is fully offline/PWA-friendly (no runtime network calls).

---

## Confirmed decisions (so far)

| Topic | Decision |
| --- | --- |
| Tour scope | **Mix of both**: one cross-page **App Overview** tour + short **per-page** feature tours |
| v1 tutorials | **5 tours**: App Overview, Add a Contact, Find & Reach Someone, Backup & Restore, **Import Contacts to Start** |
| Launch entry points | **Settings-only tutorial list** + **first-run welcome modal** (exception to Settings-only) |
| Tutorials placement | **Near the top of SettingsView, before App Preferences** |
| Settings tutorial buttons | **Title + one-line description** per tour |
| First-run modal | Shown **once per install**, regardless of whether contacts exist; friendly drafted welcome + simple **Start a Tutorial / Not now** (Accept / Dismiss) only |
| First-run action | **Start a Tutorial** starts the **App Overview** tour; **Not now** persists dismissal |
| First-run flag storage | `ocm_*` key in `localStorage` via `src/services/settingsStorage.js`; **Reset App Settings clears it**; also a **"Show welcome again"** button in Tutorials section |
| Completion tracking | **None** beyond the first-run prompt flag; no per-tour "Completed" badges |
| App Overview length & order | **5 core steps, one per bottom tab**, in order: **Settings → Tags → Add Contact → Search → Backups**, plus a conditional **Install for offline use** step in Settings when not standalone |
| Tour controls | **Progress (`1 of N`) + Prev/Next + Done on all 5 tours** |
| Mid-tour close (X / Escape) | **Stay on the current screen** (no forced navigation back to Settings) |
| Empty app | **Home empty state** shows three buttons: tour to enter first contact, tour to import `.json`, or **Skip**. **No synthetic/sample data created** |
| Empty-state UI | **Three buttons inside the existing empty-state card** (alongside current "Add Contact" button) |
| Skip persistence | **Current session only** (in-memory flag; resets on reload; no new `localStorage` key) |
| Missing tags in Add Contact tour | **Briefly point to the Tags tab** ("create tags first; your draft is auto-saved"), then return to form |
| Copy tone | **Friendly & action-oriented**, short and encouraging |
| Popover styling | **Follow active theme CSS vars** (dark/light/custom base color), not a fixed dark popover |
| Import tour scope | **"Import Contacts to Start"** covers full flow in app order: choose `.json` → conflict diff review (Accept/Skip; skipped when no modified contacts) → pre-import summary → confirm & save; stays on Backups tab |
| Backup & Restore scope | **Focus on exports** (JSON export scope + CSV columns/scope); only briefly mention import and point to "Import Contacts to Start" |
| Find & Reach Someone (empty) | **Skip data-dependent steps with a tip** pointing to "Add a Contact" / "Import Contacts to Start" |
| Home empty-state tour start | **Jump straight to `/add`** at the Display Name field (no extra Home intro step) |
| i18n | Write **full English + first-pass Tetun Dili** copy now in `src/i18n/en.js` and `src/i18n/tet.js`, ready for later native-speaker review |

---

## Constraints (from `AGENTS.md` / project conventions)

- **Plain JavaScript + Vue 3 Composition API** (`<script setup>`). No TypeScript.
- **Offline-first / zero external runtime calls.** `driver.js` bundled as a normal dependency (no CDN).
- **No new persistence plugin.** First-run flag goes through `src/services/settingsStorage.js` (`localStorage` `ocm_*` key only); Home empty-state Skip stays in memory only.
- **Lightweight custom i18n** via `useI18n().t(...)` — no i18n library.
- **Single-color dynamic theme engine** respected: popover/modal colors use CSS vars (`--bg-color`, `--surface-color`, `--text-color`, `--text-muted`, `--accent-color`, `--accent-text`, `--border-color`).
- **Settings resets:** Reset App Settings clears `ocm_*` preferences including the new first-run tour flag, without touching IndexedDB contacts/tags. Delete All Local Data wipes IndexedDB + sessionStorage drafts (and should also clear the first-run flag, consistent with "wipe local data").
- **No service worker auto-cleaning changes.** PWA config remains `registerType: 'prompt'`.
- **No image/binary attachments** in contact records or JSON backups; tours don't create contact data.

---

## Current relevant app structure (reference)

- Settings UI: `src/views/SettingsView.vue` (App Preferences, Theme, Install App, Reset App Settings, Delete All Local Data).
- Home empty state: `src/views/HomeView.vue` (`contactsStore.contacts.length === 0` branch, currently a single "Add Contact" button).
- App shell: `src/App.vue` (renders `RouterView` + `BottomNav` + global modals/banners).
- Navigation: `src/components/BottomNav.vue` (5 tabs: `home`, `tags`, `add`, `transfer`, `settings`).
- Routes: `src/router/index.js` (`/`, `/tags`, `/add`, `/contacts/:id/edit`, `/transfer`, `/settings`).
- UI state: `src/stores/useUiStore.js` (`activeTab`, `selectedContactId`, search/filter, modals/errors).
- Settings storage: `src/services/settingsStorage.js` (`DEFAULT_SETTINGS`, `loadSettings`, `resetAllSettings`, individual setters).
- i18n: `src/composables/useI18n.js`, `src/i18n/en.js`, `src/i18n/tet.js`.
- Composables: `useTheme.js`, `useDraftContact.js`, `useOnlineStatus.js`, `usePwaInstall.js`, `usePwaUpdate.js`.
- Existing modal patterns: `src/components/IosInstallModal.vue`, `src/components/PwaUpdateModal.vue`, `src/components/ErrorBanner.vue`.
- `driver.js` (`^1.14.0`) is already installed in `package.json` — no package install needed.

---

## Proposed implementation (only after approval)

### 1) Styles

- Import driver CSS once globally (likely `src/main.js`): `import 'driver.js/dist/driver.css'` (`driver.js` is already installed — no npm install needed).
- Add a small theme override (`src/assets/tutorial.css` imported via `src/assets/main.css`) so driver popover/overlay **follows active theme CSS vars** (`--surface-color`, `--text-color`, `--accent-color`, `--border-color`, etc.), inherits radius/shadow/button styles, stays readable in dark/light/custom base-color themes, and works around the fixed bottom nav on mobile.

### 2) Tutorial engine

- `src/tutorials/definitions.js` (new)
  - Exports builder functions for the 5 tour ids: `overview`, `add-contact`, `find-contact`, `backup-restore`, `import-data` (user-facing title for `import-data`: **"Import Contacts to Start"**).
  - Every step's title/description comes from `t(...)` at runtime (localized `en`/`tet`), written in a **friendly, action-oriented tone**.
  - Steps target stable `data-tour="..."` selectors; metadata marks optional/conditional steps and, for `overview`, the route to navigate to.
  - `overview`: **5 core steps, one per bottom tab in order Settings → Tags → Add Contact → Search → Backups** — the only cross-page tour. A conditional **Install for offline use** step appears after Settings only when the app is not running standalone. Accepting the first-run modal navigates to Settings first if needed, then walks this order.
  - The other four are **per-page tours** that highlight the current screen and (where helpful) tell the user which tab to open next.
  - `add-contact`: when no official tags exist, include a brief step pointing to the Tags tab ("create tags first; your draft is auto-saved"), then return to the form.
  - `find-contact`: if the directory is empty, skip quick-card/detail steps and show a friendly tip pointing to "Add a Contact" or "Import Contacts to Start".
  - `backup-restore`: focus on JSON export scope and CSV columns/scope; briefly mention import and point to "Import Contacts to Start" rather than repeating its steps.
  - `import-data` (**"Import Contacts to Start"**): full import flow on the Backups tab in app order — choose `.json` file → conflict diff review (Accept/Skip, skipped when no modified contacts) → pre-import summary → confirm & save, advancing automatically as the import stage changes.

- `src/composables/useTutorial.js` (new)
  - Wraps `driver()` and exposes `startTutorial(id)`, `stopTutorial()`, `isRunning`, `activeTutorialId`.
  - Configures `popoverClass` for theme styling, localized **Prev / Next / Done / Close** labels and **progress (`1 of N`)** on all tours, `allowClose: true`.
  - For cross-page steps: `router.push(...)`, then `await nextTick()` + retry/wait for the target element before showing the step.
  - Skips optional steps whose target is absent (offline map button, install card when standalone, no contacts/tags yet) rather than getting stuck.
  - Cleans up any state it changed (e.g. closing a detail modal opened for a step, clearing temporary filters).
  - If closed midway via X / Escape, **stays on the current screen** (no forced redirect to Settings).
  - Never submits forms or creates/deletes contact data.

### 3) First-run welcome modal & persistence

- `src/components/FirstRunTourModal.vue` (new)
  - Follows the visual pattern of `IosInstallModal.vue` / `PwaUpdateModal.vue` (accessible dialog, `role="dialog"`, `aria-modal`, close/dismiss button, Escape handling).
  - Simple **Accept / Dismiss** only (no tour list): a **friendly drafted welcome** title/message + **Start a Tutorial** and **Not now** buttons, localized in `en`/first-pass `tet`.
  - Shown once per install from `App.vue` (or a dedicated composable `useFirstRunTour.js`) based on a new flag in `settingsStorage.js`, e.g. `ocm_first_run_tour_prompt_seen` (`'accepted' | 'dismissed' | ''`).
  - **Start a Tutorial** → persist flag, close modal, navigate to Settings if needed, call `startTutorial('overview')`.
  - **Not now** → persist flag, close modal.
  - Appears even if contacts already exist.
  - `resetAllSettings()` clears the flag; **Delete All Local Data** also clears it.
  - A **"Show welcome again"** button in the Settings Tutorials section clears the flag and re-opens the modal.

### 4) Settings view: Tutorials section

- Insert a new **Tutorials** card/section **at the top of `SettingsView.vue`, before App Preferences**.
- Contains:
  - heading + short hint (`settings.tutorialsTitle`, `settings.tutorialsHint`)
  - **one launch button per tutorial (5 total), each with a title + one-line description**
  - **"Show welcome again"** button
  - buttons disabled while a tour is running
- Uses existing `.card` / `.form-section` / `.row-wrap` / `.btn` classes.

### 5) Home empty state onboarding

- Enhance the `contactsStore.contacts.length === 0` branch in `src/views/HomeView.vue` (currently a single "Add Contact" button) with **three buttons inside the existing empty-state card**:
  1. **Tour: enter your first contact** → navigate to `/add` and `startTutorial('add-contact')`, beginning at the Display Name field (no extra Home intro step)
  2. **Tour: import from .json** → navigate to `/transfer` and `startTutorial('import-data')` ("Import Contacts to Start")
  3. **Skip** → hides the onboarding buttons for the current session only (in-memory ref, no `localStorage`), leaving the standard "Add Contact" button
- No synthetic contact/tag data is created by tours.

### 6) Stable DOM anchors (`data-tour` attributes)

Add `data-tour` hooks to stable elements (no behavior change):

- `src/components/BottomNav.vue` — nav container + each tab (`nav-home`, `nav-tags`, `nav-add`, `nav-transfer`, `nav-settings`)
- `src/views/HomeView.vue` — `home-search`, `home-tag-filter`, `home-results`, `home-empty-state`
- `src/components/ContactQuickCard.vue` — `quick-card-actions` (call/SMS/WhatsApp)
- `src/components/ContactDetailModal.vue` — `contact-detail-actions` (edit/delete/map link)
- `src/views/ContactFormView.vue` — `form-display-name`, `form-phones`, `form-tags`, `form-gps`, `form-save`
- `src/views/TagsView.vue` — `tags-create`, `tags-list`
- `src/views/ImportExportView.vue` — `json-card`, `json-import`, `json-export`, `csv-card`, `csv-export`, `csv-columns`
- `src/views/SettingsView.vue` — `settings-tutorials`, `settings-preferences`, `settings-theme`, `settings-reset`

### 7) i18n keys (both `en.js` and `tet.js`)

- `settings.tutorialsTitle`, `settings.tutorialsHint`, `settings.tutorials.showWelcomeAgain`
- `settings.tutorials.overview` / `addContact` / `findContact` / `backupRestore` / `importData` (button labels + one-line descriptions; `importData` labeled **"Import Contacts to Start"**)
- `tutorials.common.next`, `prev`, `done`, `close`, `progress`
- `firstRunTour.title`, `message`, `accept` (**"Start a Tutorial"**), `dismiss` (**"Not now"**)
- `home.emptyOnboarding.*` (first-contact tour, import `.json` tour, skip)
- `tutorials.<tourId>.title` and `tutorials.<tourId>.steps.<stepId>.title` / `.description`
- Full natural-language EN + Tetun Dili copy drafted now (user to refine later if needed).

---

## Step-by-step to-do list (7 non-breaking phases)

> **Execution rules:** Begin only after the user explicitly approves implementation. Every phase must leave the app building and working normally (`npm run build` passes; no half-wired controls, missing i18n keys, broken imports, or altered contact/tag records). **At the end of each phase, run the `@reviewer` subagent on the working-tree diff. Only mark its checkbox `[x]` if `@reviewer` passes.** If it fails, record the reason and a suggested adjustment in the review log below, keep the box `[ ]`, apply the fix, and re-run `@reviewer`. Step 7 is gated by `@test-writer`; any fixes it triggers must be re-checked with `@reviewer` before ticking.

- [x] **Step 1 — Invisible groundwork: i18n copy, `data-tour` anchors, first-run flag storage**
  - Add all EN + first-pass Tetun Dili copy to `src/i18n/en.js` and `src/i18n/tet.js` (`settings.tutorials*`, `tutorials.common.*`, `tutorials.<tourId>.steps.*`, `firstRunTour.*`, `home.emptyOnboarding.*`).
  - Add every `data-tour="..."` hook listed in section 6 to stable DOM elements (attributes only, no handler/layout changes).
  - Add `ocm_first_run_tour_prompt_seen` getter/setter/clear to `src/services/settingsStorage.js` and include it in `resetAllSettings()`; no UI calls it yet.
  - *Non-breaking because:* keys are unused, attributes are inert, and the new storage helper is uncalled; no visible UI, navigation, or IndexedDB behavior changes.
  - *Gate:* `@reviewer` verifies `npm run build`, EN/TET key parity, unique/stable `data-tour` selectors, and that `resetAllSettings()` clears only `ocm_*` keys.

- [x] **Step 2 — Tutorial engine & theme styling (inert, no UI entry points)**
  - **`driver.js` is already installed in `package.json` (`^1.14.0`) — no package install in this step.**
  - Import `driver.js/dist/driver.css` in `src/main.js`; add `src/assets/tutorial.css` (popover/overlay CSS-var overrides + mobile bottom-nav clearance) imported via `src/assets/main.css`.
  - Create `src/tutorials/definitions.js` (5 localized tour builders, `data-tour` targets, optional/conditional step metadata, overview route order **Settings → Tags → Add Contact → Search → Backups**) and `src/composables/useTutorial.js` (driver wrapper: `1 of N` progress, localized Prev/Next/Done/Close, cross-page `router.push` + `nextTick` + target-ready wait, conditional-step skipping, cleanup, mid-tour close stays on current screen, zero data mutation).
  - *Non-breaking because:* no screen imports or starts the engine yet; CSS scopes to driver classes only; PWA `registerType: 'prompt'` and precache config unchanged.
  - *Gate:* `@reviewer` verifies `npm run build`, `driver.js` bundled locally (no CDN/runtime network calls), no contact/tag mutation in engine code, no service-worker changes.

- [x] **Step 3 — First-run welcome modal & persistence**
  - Create `src/components/FirstRunTourModal.vue` (accessible dialog, theme CSS vars, Escape handling, **Start a Tutorial / Not now**) and mount in `src/App.vue`; show once per install via the Step 1 flag regardless of contacts.
  - Accept → persist flag, close, navigate to Settings if needed, `startTutorial('overview')`; Dismiss → persist flag, close.
  - *Non-breaking because:* depends only on Steps 1–2; adds no layout changes to existing screens and leaves all normal app flows usable after dismissal.
  - *Gate:* `@reviewer` verifies localized copy, once-per-install behavior, no double tour start, no contact/tag mutation, and `npm run build`.

- [x] **Step 4 — Settings Tutorials section (all 5 tours launchable)**
  - Insert the Tutorials card at the top of `src/views/SettingsView.vue`, before App Preferences: 5 title + one-line description buttons, **Show welcome again**, and disabling while a tour is running.
  - Ensure **Delete All Local Data** also clears the first-run flag (Reset App Settings already does from Step 1), leaving its IndexedDB + sessionStorage wipe behavior unchanged.
  - *Non-breaking because:* additive section only; existing Settings controls, install/update flows, and reset actions keep their behavior.
  - *Gate:* `@reviewer` verifies all 5 tour ids wired, `Show welcome again` reopens the modal, double-start guarded, both resets correct, and `npm run build`.

- [x] **Step 5 — Home empty-state onboarding**
  - Enhance the `contactsStore.contacts.length === 0` branch in `src/views/HomeView.vue` with three buttons inside the existing empty-state card alongside "Add Contact": tour first contact (`/add` + `startTutorial('add-contact')` at Display Name), tour `.json` import (`/transfer` + `startTutorial('import-data')`), and **Skip** (in-memory ref, session only).
  - *Non-breaking because:* only the empty-directory branch changes; populated Home is untouched; no synthetic/sample contact or tag data is created; no new `localStorage` key.
  - *Gate:* `@reviewer` verifies correct routes/tour ids, session-only Skip, zero synthetic data, and `npm run build`.

- [x] **Step 6 — Edge-case hardening & theme/mobile polish**
  - Tune conditional-step skipping (online map picker / offline GPS notice, standalone install card, no contacts/tags), stage-aware import tour progression (choose file → diff → summary/confirm), Add Contact empty-tags detour to the Tags tab and return, App Overview 5-step order and target-ready waits, X/Escape staying on the current screen, popover readability in dark/light/custom themes, mobile fixed-bottom-nav clearance, and offline/PWA asset precaching.
  - *Non-breaking because:* restricted to tutorial code, styles, and anchors; no changes to contact/tag storage, search/filter, import/export, install/update, or reset flows.
  - *Gate:* `@reviewer` walks the verification checklist, confirms no core-flow regressions or data mutation, and confirms `npm run build`.

- [ ] **Step 7 — Final verification with `@test-writer`**
  - Run `@test-writer` to write and run focused Vitest unit + Playwright e2e tests covering: all 5 tours (progress, Prev/Next/Done, mid-tour close staying on screen), first-run modal once-per-install + Accept/Dismiss + resets + Show welcome again, Home empty-state launches + session-only Skip + no synthetic data, `en`/`tet` copy, theme-var styling, no contact/tag mutation, and offline build.
  - If failures surface, fix only tutorial-related code, re-run `@test-writer`, and run `@reviewer` on the resulting diff before ticking.
  - *Gate:* `@test-writer` passes (with `@reviewer` on any fixes) → mark `[x]`.

### Review log

| Step | Gate | Result | Reason / suggested adjustment |
| --- | --- | --- | --- |
| 1 | `@reviewer` | Pass | Invisible groundwork only: i18n EN/TET keys added, inert data-tour anchors added, first-run prompt storage key/get/set/clear added (resetAllSettings clears ocm_*). Re-reviewed after fixing stray Settings text node/BOM and making quick-card anchor first-only. `npm run build` passes. |
| 2 | `@reviewer` | Pass | No findings on re-review after Step 2 fixes (`progressText` interpolation, `disableButtons: ['previous']` on first step, `closeBtnLabel`/`nextBtnText`/`doneBtnText`, runnable-index `isFirst`/`isLast`, `driver.js` runtime JS retained via `app.provide`, `quick-card-actions` moved to `.contact-card__actions`, distinct `import-data` anchors, stray Settings placeholder removed, plus `ranBeforeShow`, `navToken`, `when` guards, modal cleanup on Back, `firstContactWithPhoneId` null fallback, and `clampPopoverAboveBottomNav`). `npm run build` (`index-D8B6a72h.js`, 542.26 kB) and `oxlint` pass; no contact/tag mutation or SW changes. |
| 3 | `@reviewer` | Pass | No findings on re-review (`useFirstRunTour.js`, `FirstRunTourModal.vue`, `App.vue`). Initial review caught undefined `.modal-overlay`/`.modal-panel` classes, missing focus trap/restore, and missing active-tour guard in `reopenFirstRunPrompt()`; all fixed using real `.modal-backdrop`/`.modal-dialog` classes from `layout.css`, `Tab`/`Shift+Tab` trap + restore on dismiss, and `!isRunning`/`!isStartingTour` guards. `npm run build` (`index-C05qiHov.js`, 545.97 kB) and `oxlint` pass; zero contact/tag mutation. *(Note: pre-existing `IosInstallModal.vue`/`PwaUpdateModal.vue` share the old `.modal-overlay`/`.modal-panel` class mismatch.)* |
| 4 | `@reviewer` | Pass | No findings (`SettingsView.vue`): Tutorials card (`data-tour="settings-tutorials"`) above App Preferences, all 5 tour ids wired with localized EN/TET labels + descriptions, "Show welcome again" wired to `reopenFirstRunPrompt()`, double-start disabled/guarded, `confirmPrivacyWipe()` calls `clearFirstRunTourPromptSeen()`, `resetAllSettings()` clears `ocm_first_run_tour_prompt_seen`. `npm run build` (`index-BvZzZco8.js`, 547.81 kB) and `oxlint` pass; no contact/tag mutation. |
| 5 | `@reviewer` | Pass | No findings (`HomeView.vue`): 3 localized EN/TET onboarding buttons added inside the existing empty-directory card alongside "Add Contact"; correct routes/tour ids (`add` + `add-contact`, `transfer` + `import-data`) with `await nextTick()`; session-only in-memory Skip ref (no `localStorage`/`sessionStorage` key); double-start guarded; populated Home untouched; zero synthetic data. `npm run build` (`index-cnSVZ4Sr.js`, 548.90 kB) and `oxlint` pass. |
| 6 | `@reviewer` | Pass | No findings on Step 6 hardening (`useTutorial.js`, `definitions.js`, `tutorial.css`, conditional anchors in `ContactFormView.vue`/`SettingsView.vue`, EN/TET copy, plan reconciliation). Previously failing High/Medium/Low findings resolved: stage-aware `import-data` pipeline with dynamic `diff` insertion and clean cancel/save regression, store preloading before `when` evaluation in `find-contact`, frozen contiguous `1 of N` progress, `isTransitioning` lock + rendered-index/token popover closures, `disableActiveInteraction` on read-only steps + route-change guard, conditional online/offline GPS and standalone install steps, early Escape handling, sticky scrollable footer/hidden shifted arrow, and conservative filter restoration. `npm run build` (`index-8PgCTdP6.js`, 553.96 kB; precache 15 entries) and `oxlint` pass; zero contact/tag mutation or core-flow regressions. |
| 7 | `@test-writer` (+ `@reviewer` on fixes) | Pending | — |

---

## Files likely to change (later, if approved)

- `src/main.js` — import driver CSS (`driver.js` already installed)
- `src/assets/main.css` or new `src/assets/tutorial.css` — popover theme overrides
- `src/composables/useTutorial.js` (new)
- `src/tutorials/definitions.js` (new)
- `src/components/FirstRunTourModal.vue` (new)
- `src/composables/useFirstRunTour.js` (optional, if first-run logic is extracted)
- `src/App.vue` — mount first-run modal
- `src/services/settingsStorage.js` — first-run flag getter/setter + reset handling
- `src/views/SettingsView.vue` — Tutorials section near top; reset/wipe flag handling
- `src/views/HomeView.vue` — empty-state onboarding choice + anchors
- `src/components/BottomNav.vue`, `src/components/ContactQuickCard.vue`, `src/components/ContactDetailModal.vue` — anchors
- `src/views/ContactFormView.vue`, `src/views/TagsView.vue`, `src/views/ImportExportView.vue` — anchors
- `src/i18n/en.js`, `src/i18n/tet.js` — all tutorial/first-run/empty-state copy

---

## Verification checklist (later, if implemented)

- `npm run build` passes; `driver.js` assets precached for offline use.
- All 5 tutorials launch from Settings (title + one-line description each) and can be closed at any step; progress + Prev/Next/Done shown on all; closing midway stays on the current screen.
- First-run modal appears once per install with "Start a Tutorial" / "Not now"; Accept starts App Overview (Settings → Tags → Add Contact → Search → Backups, plus conditional Install step when not standalone), Dismiss persists; Reset App Settings / "Show welcome again" re-enables it.
- App Overview cross-page navigation works reliably (5 core tab steps in the agreed order); each step's target exists before display.
- Per-page tours highlight correct elements on mobile and desktop widths, above the fixed bottom nav.
- Popover/modal readable in dark/light/custom themes.
- Conditional steps skipped gracefully (online map picker vs offline GPS notice, no contacts/tags, standalone install); Import tour follows choose file → diff (when modified contacts exist) → summary/confirm; Add Contact tour handles empty tags by pointing to Tags tab and back.
- Home empty-state onboarding choices launch the right tours; Skip hides them for the session only; no synthetic data created.
- Running tours never mutates contact/tag data.
- i18n works in both `en` and `tet`.
- Existing PWA install/update flows and Reset/Delete All Local Data behavior remain intact.

---

## Remaining question before building

1. **Ready to implement?** All major behavior is now decided (`driver.js` is already installed). Should I proceed with the step-by-step to-do list above, or would you like to review the finalized plan / tweak any wording first?

---
*Plan authored for discussion. No code changes or installs were made when this file was created.*
