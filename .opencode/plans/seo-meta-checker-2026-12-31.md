# SEO / Meta / PWA Head & SPA Semantics Remediation Plan

> **STATUS: PLAN ONLY — DO NOT BUILD / IMPLEMENT YET.**
> Audit date: 2026-12-31. Express user permission to plan was given in the invoking prompt; file persistence completed by the parent session.

## Non-Negotiable Constraints (Preserve in Every Phase)

- **Local-first & zero telemetry:** Contact/tag data stays in IndexedDB via Localbase; never put contact names/PII into `<meta>`, `<title>` (for contact-specific records), OG tags, or static files. No analytics, CDNs, external backends, or OSM/Nominatim runtime caching.
- **PWA update & SW rules:** Keep `registerType: 'prompt'`, `PwaUpdateModal` prompt behavior (`updateServiceWorker(true)` / Later), Workbox `navigateFallback: '/index.html'`, and precache config. No SW auto-unregister, self-destroy, or broad cache-wipe logic.
- **Installed-app identity:** Keep manifest `start_url: '/'`, `scope: '/'`, `display: 'standalone'`, icon paths, and default `theme_color`/`background_color` `#162b4c`. Root deployment (`base: '/'`) is assumed.
- **Theme engine:** Preserve the single-color dynamic theme engine, `colorEngine.js` WCAG luminance math, `useTheme.js` CSS variables, runtime `<meta name="theme-color">` updates, `root.style.backgroundColor`, and the inline pre-paint `<script>` in `index.html`. Fix parity; do not remove or defer it.
- **Language & JS rules:** Plain JavaScript + JSDoc only (no `.ts`, `tsconfig.json`, `typescript` install, or TS syntax). Use `useI18n.js` + `src/i18n/en.js` + `src/i18n/tet.js` (add any new key to both). Never rewrite the static manifest file dynamically.
- **Build artifacts & tests:** Never hand-edit `dist/**` (regenerate with `npm run build`). Vitest runs in jsdom; clean up global `document` mutations (root `lang`, `dataset`, inline styles, `<title>`, `<meta>` nodes) after tests.

## Intentional Private-App Tradeoffs (Do Not Change)

- Omit `sitemap.xml`, `canonical`, and Open Graph/Twitter tags; routes are private app screens and `/contacts/:id/edit` contains device-local UUIDs.
- Do not pair `<meta name="robots" content="noindex">` with `robots.txt` `Disallow: /` (blocked crawlers never fetch HTML to see `noindex`). `noindex`/`robots.txt` are not access control.
- Keep `apple-mobile-web-app-status-bar-style="default"` (read only at launch; `.app-main` has no top `env(safe-area-inset-top)` padding for `black-translucent`).

---

## Phase 1 — `<html lang>`, Route `<title>`, `noindex`, and Head/Manifest Alignment (F1, F4, F5)

**Goal:** Keep `<html lang>` and `document.title` synchronized with active locale/route, discourage indexing of the private shell, and align static head/manifest strings. App remains fully functional after this phase.

**Files:** `index.html`, `vite.config.js`, `src/composables/useI18n.js`, `src/router/index.js`, `src/App.vue`, `README.md` (note only), `src/__tests__/App.spec.js` and/or new `src/__tests__/documentMetadata.spec.js`.

- [x] **Pre-paint `lang` (`index.html`):** In the existing inline script `try` block, read `localStorage.getItem('ocm_locale')`, normalize `'tet'` else `'en'`, and set `document.documentElement.lang`. Leave existing theme lines untouched until Phase 2 and keep `catch` non-throwing.
- [x] **Runtime `lang` (`src/composables/useI18n.js`):** Add a `document`-guarded helper setting `document.documentElement.lang = locale === 'tet' ? 'tet' : 'en'`. Call it once at module init after `currentLocale` creation and inside `setLocale()` and `resetLocale()` (the only places `currentLocale` mutates).
- [x] **Route `<title>` (`src/router/index.js`, `src/App.vue`):** Add `meta: { titleKey }` to named routes with existing keys: `home` -> `views.home.title`, `tags` -> `views.tags.title`, `add` -> `views.add.title`, `edit-contact` -> `views.add.editTitle`, `transfer` -> `views.transfer.title`, `settings` -> `views.settings.title`. Keep catch-all redirect unchanged. In `App.vue` `<script setup>`, use `watch` from `vue`, `useRoute` from `vue-router`, and `useI18n` (`locale`, `t`) to watch `[() => route.meta.titleKey, locale]` with `{ immediate: true }` and set `document.title` to ``route.meta.titleKey ? `${t(String(route.meta.titleKey))} — ${t('app.title')}` : t('app.title')`` (guard `typeof document !== 'undefined'`). Never include contact names in `<title>`.
- [x] **Crawler directive (`index.html`):** Add `<meta name="robots" content="noindex, nofollow">`. Do not add `robots.txt` `Disallow: /`, canonical, sitemap, or OG/Twitter tags. Add a short `README.md` note explaining `meta robots` (and optional host `X-Robots-Tag: noindex, nofollow`) vs server access control.
- [x] **Static alignment (`index.html`, `vite.config.js`):** Set both descriptions to `Private, offline-first emergency contact manager for field overseers. Works offline and installs as a PWA.` Add explicit manifest `lang: 'en'`. Set `apple-mobile-web-app-title` to `ECA` to match existing `short_name: 'ECA'` (or if maintainer prefers a word label, use one shared concise label in both). Keep `name`, `short_name`, `start_url`, `scope`, theme colors, and icon URLs unchanged.
- [x] **Tests:** Add Vitest coverage that `setLocale('tet')` sets `<html lang="tet">` and `resetLocale()`/`setLocale('en')` restore `'en'`; mounting `App` with a memory router updates `document.title` across `/`, `/tags`, `/add`, `/contacts/:id/edit`, `/transfer`, `/settings` and on `setLocale('tet')` using `tet.app.title`, with no contact names in titles. Clean up `document.title` and `<html lang>` in teardown.
- [ ] **Required checkpoint (permission gate):** Ask the user for permission to run the **`reviewer`** subagent on the working-tree diff (uncommitted changes + untracked files) before moving to Phase 2. Resolve/re-review any findings before proceeding.

---

## Phase 2 — Pre-Paint Theme & Effective `color-scheme` Parity (F2)

**Goal:** Match pre-paint theme state to `applyThemeToDocument` for fallback dark/light and custom light/dark bases, and set CSS `color-scheme` so native widgets match actual app surfaces.

**Files:** `index.html`, `src/composables/useTheme.js`, `src/assets/variables.css`, new `src/__tests__/useTheme.spec.js` (plain `.js` + JSDoc).

- [x] **Pre-paint parity (`index.html`):** In the inline script after computing normalized `bg`, parse 6-digit hex channels and compute WCAG luminance exactly as `src/utils/colorEngine.js:85-88` (`s = c / 255`, `s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4`, `L = 0.2126*r + 0.7152*g + 0.0722*b`). Set `const effectiveMode = L < 0.45 ? 'dark' : 'light'`, `root.dataset.theme = effectiveMode` (replacing `'custom'`), and `root.style.colorScheme = effectiveMode`. Keep `backgroundColor`, `--bg-color`, `theme-color` meta update, and `try/catch`.
- [x] **Runtime `color-scheme` (`src/composables/useTheme.js`):** In `applyThemeToDocument`, set `root.style.colorScheme = palette.colorMode` (uses derived luminance mode, not the stored mode parameter). Leave `dataset.theme`, CSS Color 5 token removal, fallback palette loop, `backgroundColor`, and `theme-color` updates unchanged.
- [x] **CSS fallback (`src/assets/variables.css`):** Add `color-scheme: dark;` to `:root` and `color-scheme: light;` to `:root[data-theme='light']`. Keep `<meta name="color-scheme" content="dark light">` in `index.html`.
- [x] **Tests:** Create a `<meta name="theme-color">` in test `document.head` (composable only updates an existing tag). Assert for `applyThemeToDocument`:
  - `('', 'dark')` -> `data-theme='dark'`, `style.colorScheme='dark'`, meta `#162b4c`.
  - `('', 'light')` -> `data-theme='light'`, `style.colorScheme='light'`, meta `#e6eef8`.
  - `('#e6eef8', 'dark')` (custom light base, stored dark) -> derived `'light'` for `data-theme`, `colorScheme`, meta `#e6eef8`.
  - `('#162b4c', 'light')` (custom dark base, stored light) -> derived `'dark'` for `data-theme`, `colorScheme`, meta `#162b4c`.
  - Clean up root inline styles/`dataset.theme` and meta nodes after tests.
- [ ] **Required checkpoint (permission gate):** Ask the user for permission to run the **`reviewer`** subagent on the working-tree diff before moving to Phase 3. Resolve/re-review any findings before proceeding.

---

## Phase 3 — Contact Card & Quick-Action Link Semantics (F3)

**Goal:** Use a real `<button>` for opening card details (sibling of action links, not ancestor), keep full-card pointer tapping, and give Call/SMS/WhatsApp links context-specific accessible names.

**Files:** `src/components/ContactQuickCard.vue`, `src/components/PhoneActionButtons.vue`, `src/components/ContactDetailModal.vue`, `src/assets/views.css`, `src/__tests__/HomeView.spec.js`.

- [x] **Card open button (`ContactQuickCard.vue`):** On `<article class="contact-card">`, remove `tabindex="0"`, `:aria-label`, `@keydown.enter.self`, and `@keydown.space.self.prevent`; keep `@click="openDetail"` and class `.contact-card` (do not add `role="button"` to article). Inside `<h2 class="contact-card__display-name">`, render `<button type="button" class="contact-card__title-btn" :aria-label="t('quickCard.openDetails', { name: contact.displayName })" @click.stop="openDetail">{{ contact.displayName }}</button>` (both locales include `{name}` verbatim; `@click.stop` prevents double emit). Keep `.contact-card` and `data-tour` on `.contact-card__actions` so existing root `.trigger('click')` tests and tutorial anchors keep working.
- [x] **Button styling (`src/assets/views.css`):** Add `.contact-card__title-btn { display: block; width: 100%; text-align: left; font: inherit; color: inherit; cursor: pointer; }` (explicit `text-align: left` overrides UA centered button text; `:focus-visible` outline comes from `base.css`).
- [x] **Contextual link names (`PhoneActionButtons.vue` + callers):** Add optional prop `contextLabel: { type: String, default: '' }` with JSDoc. Keep visible text `t('quickCard.call'|'sms'|'whatsapp')`, hrefs, `target`/`rel`, and `@click.stop` unchanged. Compute `aria-label` starting with the visible label: `contextLabel ? `${label} — ${contextLabel}` : label` for each of Call/SMS/WhatsApp. Pass `context-label`:
  - `ContactQuickCard.vue` -> `contact.displayName`
  - `ContactDetailModal.vue` direct phones -> `${contact.displayName} · ${phoneItem.display}`
  - `ContactDetailModal.vue` emergency phones -> `${ec.name} · ${ecPhone.display}`
- [x] **Tests (`HomeView.spec.js`):** Assert card exposes an open `button` with the `quickCard.openDetails` name and `<article>` has no `tabindex`/`aria-label`; activating the button opens the modal once; action link clicks still do not open the modal (existing `@click.stop` test stays green); action `aria-label`s start with `Call`/`SMS`/`WhatsApp` (and `Telefone`/`Mensajen` under `tet`) and include context.
- [ ] **Required checkpoint (permission gate):** Ask the user for permission to run the **`reviewer`** subagent on the working-tree diff before moving to Phase 4. Resolve/re-review any findings before proceeding.

---

## Phase 4 — Dialog Modality, ARIA Roles, Headings/Table Structure, and Localized Labels (F6, F7, F8)

**Goal:** Make ARIA modal/live-region roles match keyboard behavior, remove misleading roles/dead buttons, and localize remaining English-only strings without changing feature flows.

**Files:** `src/components/ContactDetailModal.vue`, `src/components/IosInstallModal.vue`, `src/components/MapPickerModal.vue`, `src/components/InstallToast.vue`, `src/components/PwaUpdateModal.vue`, `src/views/ContactFormView.vue`, `src/components/ImportDiffReview.vue`, `src/views/SettingsView.vue`, `src/i18n/en.js`, `src/i18n/tet.js`, `src/assets/views.css` (optional small JSDoc helper `src/composables/useDialogFocus.js` if sharing focus logic; no new npm dependencies). Tests: existing specs above and/or focused component specs.

- [x] **Dialog focus & Escape (`ContactDetailModal`, `IosInstallModal`, `MapPickerModal`):** Reuse `FirstRunTourModal.vue`'s pattern for initial focus on open, `Tab`/`Shift+Tab` wrapping inside the dialog while open, `Escape` handling only while open, and focus restoration on close/unmount (if target still connected). Keep single `role="dialog"` elements so existing `[role="dialog"]` queries pass. In `IosInstallModal.vue`, store `const props = defineProps(...)`, guard Escape with `if (props.show && event.key === 'Escape')`, add `id="ios-install-modal-title"` to its `h2`, and replace `:aria-label` with `aria-labelledby="ios-install-modal-title"`. Keep existing `role="dialog"` placement or update queries consistently without creating nested dialogs.
- [x] **Inline delete confirmation (`ContactDetailModal.vue:401-404`):** Replace `role="alertdialog" aria-live="polite"` with `role="group" aria-labelledby="contact-detail-delete-prompt"` and add `id="contact-detail-delete-prompt"` to the prompt `<p>`. Keep buttons/disabled/handlers unchanged.
- [x] **Emergency link results (`ContactFormView.vue:999`):** Replace `role="listbox"` with `role="group"` and `:aria-label="t('contactForm.linkExistingLabel')"` (or `aria-labelledby` if using unique IDs — avoid duplicate IDs across emergency rows). Keep `.link-results` and `.link-result-btn` classes and `<p>` hint unchanged.
- [x] **Import diff semantics (`ImportDiffReview.vue:68,97` and `views.css:937,945`):** Change title `<h3 class="detail-header__display-name">` to `<h4 class="detail-header__display-name">` (nests under `ImportExportView`'s `h3` Import; `base.css` resets `h4` margin). Change field `<td class="diff-col-field">` to `<th scope="row" class="diff-col-field">`. In `views.css`, scope uppercase/elevated header styling to `.diff-table thead th` and change `.diff-table tr:last-child td` to `.diff-table tr:last-child td, .diff-table tr:last-child th` so visuals stay identical.
- [x] **Toast live regions (`InstallToast.vue`, `PwaUpdateModal.vue`):** Use plain outer `<div class="pwa-install-banner">` with no `role="status"` around buttons. Add `<span class="sr-only" role="status">{{ title }} — {{ message }}</span>` (for `PwaUpdateModal`, interpolate `t('pwa.update.title')` and `t('pwa.update.message')`). Remove hardcoded `aria-label="Install app prompt"`. Keep all existing classes (`.pwa-install-banner`, `.pwa-install-banner__inner.card`, `.pwa-install-banner__title`, `.pwa-install-banner__actions`), `v-if` behavior, and non-blocking UX per AGENTS.md.
- [x] **Settings labels & preview (`SettingsView.vue`, `en.js`, `tet.js`):** Add `settings.versionBadge` to both dictionaries (`en`: `'App Version {version}'`, `tet`: `'Versaun aplikasaun {version}'`). Replace badge text and remove hardcoded English `aria-label` so `<span>` uses `{{ t('settings.versionBadge', { version: appVersion }) }}`. Replace preview `<button type="button" class="btn btn-primary btn-sm" tabindex="-1">` with `<span class="btn btn-primary btn-sm">{{ t('settings.previewAccentButton') }}</span>`.
- [x] **Tests:** Cover `IosInstallModal` Escape only emitting `close` when `show` is true and `aria-labelledby` resolving to heading text; `ContactForm` `.link-results` having `role="group"` and no `listbox`; detail delete `role="group"` keeping confirm/cancel working; Settings `en`/`tet` version badge and non-button preview span. Confirm existing `PwaUpdateModal.spec.js`, `HomeView.spec.js`, and `ContactFormView.spec.js` selectors still match.
- [ ] **Required checkpoint (permission gate):** Ask the user for permission to run the **`reviewer`** subagent on the working-tree diff before moving to Phase 5. Resolve/re-review any findings before proceeding.

---

## Phase 5 — Final QA Gate (`qa-runner`), Production PWA Verification, and Icon Audit

> **Final phase check:** Once Phases 1–4 are done and reviewed, open **`qa-runner`** to run linting, formatting, typechecking, and tests over all adjustments in this to-do list using actual project scripts and noting missing/mis-scoped scripts.
>
> **Agent availability note:** `.opencode/agents/` has `reviewer.md` and other auditors, but no project-level `qa-runner.md` was found at audit time. Try opening `qa-runner` first (may exist at user/global scope). If unresolvable, report that explicitly and run the exact checks below directly (or via an available general-purpose subagent) so QA is not skipped.

### Actual `package.json` scripts & caveats

- `npm run lint` -> `run-s "lint:*"` runs `lint:oxlint` (`oxlint . --fix`) and `lint:eslint` (`eslint . --fix --cache`). **Both auto-fix files:** inspect diff afterward and re-run tests/build if files change.
- `npm run format` -> `prettier --write --experimental-cli src/`. **Scope gap:** only formats `src/`; `index.html` and `vite.config.js` are not covered. Also run installed local Prettier (`npx prettier --write index.html vite.config.js`) on root files touched, respecting `.prettierrc.json` (`semi: false`, `singleQuote: true`, `printWidth: 100`).
- **Typecheck script: MISSING by design.** No `typecheck`/`type-check` script exists, `jsconfig.json` lacks `checkJs`, and `AGENTS.md` mandates plain JS + JSDoc with **no TypeScript or `tsconfig.json`**. Record typecheck as **N/A (no script; TS prohibited)** — do not add TS tooling. Rely on ESLint/oxlint and JSDoc consistency.
- `npm run test:unit` -> `vitest` (watch mode interactively); use `npm run test:unit -- --run` for one-shot runs.
- `npm run build` -> `vite build`; regenerates `dist/` (`dist/index.html`, `dist/manifest.webmanifest`, `dist/sw.js`). Never edit `dist/` by hand.
- `npm run test:e2e` -> `playwright test`. Runs chromium, firefox, and webkit (browsers must be installed). Non-CI runs **headed** and uses `npm run dev` on port `5173`, where `devOptions.enabled: false` disables manifest/SW. For manifest/offline checks run `npm run build` then test against `npm run preview` (port `4173`) or Playwright with `CI=1` **after** building (CI config uses `npm run preview` and headless). Avoid port conflicts.

### QA Checklist

- [x] Format `src/` via `npm run format` and `index.html`/`vite.config.js` via local Prettier; confirm diff only touches planned files.
- [x] Run `npm run lint`; review and verify any auto-fixes.
- [x] Record **typecheck: N/A — no `typecheck` script and TypeScript forbidden by AGENTS.md** (no TS installation).
- [x] Run `npm run test:unit -- --run`; confirm all tests pass and jsdom global state is clean.
- [x] Run `npm run build` and inspect built output read-only:
  - `dist/index.html` has `robots` `noindex, nofollow`, aligned description, icons, `theme-color`, `color-scheme`, updated inline pre-paint script (locale + luminance `data-theme`/`colorScheme`), and injected `<link rel="manifest">`.
  - `dist/manifest.webmanifest` has aligned name/short_name/description/`lang: 'en'`, `start_url: '/'`, `scope: '/'`, `display: 'standalone'`, `#162b4c` theme/background, and 192/512/maskable icons.
  - `dist/sw.js` precaches `index.html` and icons and retains prompt-based updates only.
- [ ] Run `npm run test:e2e` (note dev-server/headed caveats above; use preview build for production flows). Verify tutorials, import diff, drafts, and update modal still pass.
- [x] Run production preview checks against `npm run preview` (port `4173`, built app with SW enabled):
  - Manifest and icon URLs return `200`; SW controls page after first load; offline reload of `/tags`, `/settings`, `/add` serves shell via `navigateFallback`.
  - Pre-paint parity: seed `localStorage` for `('#e6eef8', 'dark')` and `('#162b4c', 'light')` (baseColor, colorMode), reload with JS bundle temporarily delayed via Playwright route, and verify pre-mount `data-theme` and `colorScheme` match post-mount values and `theme-color` meta matches `bg`.
  - Locale parity: `ocm_locale='tet'` reload yields `<html lang="tet">` pre/post mount and Tetun `document.title`; switching to `en` live updates both immediately.
  - `noindex` meta present at `/`, `/tags`, and an unknown catch-all URL.
- [ ] **Manual/DevTools icon checks (image decoding unavailable during audit):**
  - `pwa-192x192.png` exactly `192x192`; `pwa-512x512.png` exactly `512x512`.
  - `pwa-512x512-maskable.png` exactly `512x512` with essential artwork inside the 80% maskable safe circle.
  - `apple-touch-icon.png` recommended `180x180` with opaque background; `favicon.ico` loads with no 404.
  - Chrome DevTools -> Application -> Manifest shows no icon/installability errors.
- [x] **Required final review checkpoint (permission gate):** After QA passes, ask the user for permission to run the **`reviewer`** subagent on the final cumulative working-tree diff. Report QA results (including N/A or skipped items and reasons) and reviewer status to the user before marking all items `[x]`.
