# AGENTS.md — Emergency Contact App

A private, offline-first, mobile-responsive Progressive Web Application (PWA) built with **Vue 3** (Composition API + `<script setup>`), **Vite**, **`vite-plugin-pwa`**, **Pinia** (Setup Stores), **Localbase** (IndexedDB), **Leaflet** (OpenStreetMap + Nominatim), and **Plain JavaScript (ES2022+) with JSDoc**. Designed for field overseers managing ~80–150 contacts in low- or zero-connectivity environments, it supports bilingual UI (**English** and **Tetun Dili**), one-tap communication/GPS actions, full-fidelity `.json` backup/merge import with conflict diffing, selectable `.csv` spreadsheet export, and guided in-app tutorials.

---

## Commands

```bash
npm install
npm run dev
npm run build
npm run preview
npm run test:unit
npm run test:e2e
npm run lint
npm run format
```

---

## Tool Usage Rules
- Always use the built-in `read`, `glob`, and `grep` tools to inspect files and directories.
- Never use `Get-Content`, `cat`, `head`, `tail`, `type`, or other shell commands to read files.

---

## Non-Negotiable Architectural Rules

* **100% Local-First & Offline Capable:** All contact and tag records live locally in browser **IndexedDB** via **Localbase**. Zero cloud databases, zero external backend APIs, zero telemetry, and zero third-party analytics. Built Vite/PWA assets are precached by Workbox (`vite-plugin-pwa`) for offline launch and Home Screen / Desktop installation.
* **No Image Attachments in JSON Backups:** Do not store image binary/base64 attachments in `Contact` records or `.json` exports so backups stay lightweight, fast, and easy to diff.
* **No Automatic Service Worker Cleaning:** Do not add service worker auto-cleaning or self-destroying logic. Configure `vite-plugin-pwa` with `registerType: 'prompt'`.
* **Plain JavaScript + JSDoc Only:** Do **not** use TypeScript (`.ts`, `.tsx`, `tsconfig.json`), React, Flutter, Python, or CSS-in-JS runtimes. Define data contracts with JSDoc `@typedef` blocks in `src/types/models.js`.
* **Pinia Setup Stores Without Persistence Plugins:** Use `defineStore('name', () => { ... })`. Do **not** install or use `pinia-plugin-persistedstate` or automatic persistence plugins; synchronize state explicitly with storage services and roll back on error.
* **Zero-Dependency CSV Export:** Build `.csv` output purely in `src/services/csvExportService.js` using RFC 4180 escaping and a UTF-8 BOM (`\uFEFF`)—no extra CSV/Excel npm packages.
* **Online-Only Map Picker With Offline Fallback:** Always allow manual/pasted GPS coordinate entry offline. Gate Leaflet map rendering and Nominatim search behind `useOnlineStatus.js` (`navigator.onLine`), exclude external tile/Nominatim URLs from Workbox caching, and use a custom CSS `L.divIcon` marker pin (never Leaflet's default PNG marker paths).
* **Lightweight Custom i18n:** Use `useI18n.js` with `src/i18n/en.js` (`en`, default) and `src/i18n/tet.js` (`tet`)—no heavy external i18n libraries.
* **Guided Tutorials Are Local-Only:** Use `driver.js` via `useTutorial.js` / `tutorials/definitions.js` for guided tours. Keep tutorial state/UI local and avoid persistence beyond existing settings keys.

---

## Directory Structure & Storage Ownership

### Project Layout (actual)
* `src/types/models.js` — JSDoc `@typedef` contracts (`PhoneEntry`, `EmailEntry`, `EmergencyContact`, `Contact`, `JsonExportBundle`) and `CONTACT_SCHEMA_VERSION`.
* `src/assets/` — Base styles and CSS custom property definitions.
* `src/composables/` — `useI18n.js`, `useTheme.js`, `useDraftContact.js`, `useOnlineStatus.js`, `usePwaInstall.js`, `usePwaUpdate.js`, `useTutorial.js`, `useFirstRunTour.js`.
* `src/i18n/` — `en.js`, `tet.js`.
* `src/services/` — `contactStorage.js`, `tagStorage.js`, `settingsStorage.js`, `jsonTransferService.js`, `csvExportService.js`.
* `src/stores/` — `useContactsStore.js`, `useTagsStore.js`, `useUiStore.js`.
* `src/tutorials/` — `definitions.js` (guided tutorial IDs/steps for `driver.js`).
* `src/utils/` — `uuid.js`, `phoneFormat.js`, `colorEngine.js`, `gpsLink.js`, `contactSearch.js`, `emergencyContactResolver.js`.
* `src/components/` — `BottomNav.vue`, `ContactQuickCard.vue`, `ContactDetailModal.vue`, `MapPickerModal.vue`, `ImportDiffReview.vue`, `InstallToast.vue`, `IosInstallModal.vue`, `PwaUpdateModal.vue`, `ErrorBanner.vue`, `FirstRunTourModal.vue`, `PhoneActionButtons.vue`, `PhoneEntryRow.vue`, `ScrollToTopButton.vue`.
* `src/views/` — `HomeView.vue`, `TagsView.vue`, `ContactFormView.vue`, `ImportExportView.vue`, `SettingsView.vue`.

### Storage Separation
1. **IndexedDB via Localbase (`src/services/contactStorage.js`, `src/services/tagStorage.js`):**
   * Only storage services may instantiate or call Localbase.
   * `contacts` collection: Keyed by `contact.id` (UUIDv7); write full normalized objects with `.doc(id).set(payload)` (never partial `.update()` merges) so nested arrays never retain stale items.
   * `tags` collection: Stores normalized tag key strings (`raw.trim().toLowerCase()`, e.g., `"bidau"`), not wrapper objects.
   * Pinia actions snapshot state before async writes, roll back on error, and surface errors via `useUiStore().showError(...)`.
   * Contact normalization/sync includes linked emergency-contact resolution (`linkedContactId`) and snapshot refresh/repair when linked source contacts change.
2. **`localStorage` (`src/services/settingsStorage.js`):** Device UI preferences only:
   * `ocm_locale` (`'en' | 'tet'`, default `'en'`)
   * `ocm_base_color` (hex string, or `''` to fall back to `'#162b4c'` dark / `'#e6eef8'` light)
   * `ocm_color_mode` (`'dark' | 'light'`, default `'dark'`)
   * `ocm_default_group` (normalized tag string or `''`)
   * `ocm_default_country_code` (digits string without `'+'`, default `'670'`)
   * `ocm_custom_country_codes` (JSON array of user-added dialing codes)
   * `ocm_pwa_install_dismissed` (`'1'` when install prompt/toast is dismissed, `'0'` otherwise)
   * `ocm_first_run_tour_prompt_seen` (`'accepted'` or `'dismissed'` once the first-run welcome prompt is handled; cleared by **Show welcome again**)
3. **`sessionStorage` (`src/composables/useDraftContact.js`):**
   * `ocm_contact_draft`: `{ mode: 'create' | 'edit', editingContactId: string | null, formData: Contact }` so switching tabs preserves unsaved form input; cleared on save or explicit **Clear / Cancel**.

---

## Data Schemas, Transfer Rules & Theme Engine

### Core JSDoc Schemas (`src/types/models.js`)
```javascript
/**
 * @typedef {Object} PhoneEntry
 * @property {string} id - UUIDv7 identifier
 * @property {string} label - Optional label (e.g., "Mobile", "Home", "Work")
 * @property {string} countryCode - Dialing prefix digits without '+' (e.g., "670")
 * @property {string} number - Phone number string
 */

/**
 * @typedef {Object} EmailEntry
 * @property {string} id - UUIDv7 identifier
 * @property {string} label - Optional label (e.g., "Personal", "Work")
 * @property {string} address - Email address
 */

/**
 * @typedef {Object} EmergencyContact
 * @property {string} id - Permanent UUIDv7 identifier
 * @property {string} [linkedContactId] - Optional linked source Contact.id (snapshot is derived at runtime)
 * @property {string} name - Emergency contact name (manual or fallback snapshot)
 * @property {string} relationship - Relationship (e.g., "Spouse", "Brother")
 * @property {string} email - Optional email address
 * @property {PhoneEntry[]} phones - Emergency contact phone entries
 */

/**
 * @typedef {Object} Contact
 * @property {string} id - Immutable UUIDv7 identifier
 * @property {string} updatedAt - Mutable UUIDv7 timestamp (refreshed on edit or tag bulk update)
 * @property {string} displayName - Required primary display title
 * @property {string} firstName - Optional given name
 * @property {string} middleName - Optional middle name(s)
 * @property {string} lastName - Optional family/last name
 * @property {string} dateOfBirth - Optional date of birth (ISO `YYYY-MM-DD` string)
 * @property {PhoneEntry[]} phones - Phone entries
 * @property {EmailEntry[]} emails - Email entries
 * @property {string} address - Multi-line address
 * @property {string} gpsCoordinates - Decimal lat,lng string (e.g., "-8.556856, 125.560314")
 * @property {string} medicalNotes - Allergies, blood type, medications, or medical alerts
 * @property {string} additionalNotes - General notes
 * @property {string[]} tags - Normalized tag keys
 * @property {EmergencyContact[]} emergencyContacts - Nested emergency contacts
 */

/**
 * @typedef {Object} JsonExportBundle
 * @property {number} schemaVersion - Schema version (1)
 * @property {string} exportedAt - UUIDv7 timestamp
 * @property {string[]} tags - Exported normalized tag keys
 * @property {Contact[]} contacts - Exported contacts
 */
```

### Tags, JSON Import Diffing & CSV Export
* **Tag Lifecycle:** Tags are created in **Tags** (or synced on `.json` import); Add/Edit forms select from existing tags only. Renaming, merging, or deleting a tag updates only affected contacts and refreshes each modified contact's `updatedAt` UUIDv7.
* **Linked Emergency Contacts:** Emergency contacts may reference another saved contact via `linkedContactId`. Linked entries resolve to live source-contact snapshots (name/phones/email) at render/export time, with safe fallback to stored snapshot fields when the linked source is missing/self-referential. Linked source edits and linked-contact deletions trigger best-effort snapshot refresh/repair in `useContactsStore`.
* **`.json` Import Pipeline:** Categorizes imported records by `id` into **New**, **Unchanged**, and **Modified**. Steps through **Modified** records (`1 of N`) in `ImportDiffReview.vue` showing `displayName`, muted legal name subtitle, UUIDv7 `updatedAt` recency comparison, and only changed fields (**Existing / Old** vs. **Incoming / New**) for per-record Accept/Skip, followed by a summary screen before saving.
* **`.json` Validation & Safety:** `jsonTransferService.js` validates supported `schemaVersion` (`1`), bundle shape, duplicate contact IDs, and bounded payload sizes/counts (e.g., file size, contact/tag counts, nested entry counts, text lengths). Import parsing/normalization is defensive and rejects malformed/oversized data with user-facing errors.
* **`.json` Backup (Export + Import):** The JSON backup card provides its own export scope selector (All Contacts, By Tag / Group, or Specific Contacts) for `.json` export and also contains the `.json` import/merge flow.
* **`.csv` Export (13 Columns, Selectable):** The CSV export card provides its own export scope selector (All Contacts, By Tag / Group, or Specific Contacts). Users choose which columns to export via checkboxes (individual selection plus **Select All / Clear**) with human-readable labels from the active UI language. CSV headers are localized to the active UI language (`en` / `tet`) through `useI18n` translation keys. Outputs UTF-8 BOM + RFC 4180 rows (zero-dependency, in `src/services/csvExportService.js`). Columns (in export order): `Display Name`, `Full Name`, `Date of Birth`, `Phone Numbers`, `Email Addresses`, `Groups / Tags`, `Address`, `GPS Coordinates`, `Emergency Contacts`, `Medical Notes`, `Additional Notes`, `Date Created`, `Last Time Updated`. `Date Created` is derived from `contact.id` (UUIDv7 timestamp); `Last Time Updated` is derived from `contact.updatedAt` (UUIDv7 timestamp). Both timestamps are exported as human-readable local timestamps (invalid/missing UUIDv7 timestamps export as empty cells). Field values are exported as-is (no summarization/truncation), including full `medicalNotes`.

### Single-Color Dynamic Theme Engine (`src/utils/colorEngine.js`) & Chrome Sync
* From `baseHex` (or `'#162b4c'` dark / `'#e6eef8'` light fallback), compute relative WCAG luminance $L$:
  * `--bg-color`: `baseHex`
  * `--text-color`: `#ffffff` if $L < 0.45$, else `#0f172a`
  * `--text-muted`: `70%` `--text-color` mixed with `30%` `--bg-color`
  * `--surface-color` & `--border-color`: `--bg-color` mixed with `8%` and `18%` of `--text-color`
  * `--accent-color`: HSL hue $(H + 180) \pmod{360}$, saturation clamped to $[55\%, 85\%]$, lightness clamped to $[42\%, 58\%]$
  * `--accent-text`: `#ffffff` or `#0f172a` from `--accent-color` luminance
* `useTheme.js` updates `<meta name="theme-color">` and `document.documentElement.style.backgroundColor` at runtime, paired with an inline pre-paint `<script>` in `index.html` reading `localStorage` before Vue mounts.

---

## Feature & UX Specifications

* **Shell & 5-Tab Navigation:** Centered `.app-container { max-width: 960px; margin: 0 auto; }` wrapping `<main>` and `<BottomNav>` with 5 tabs: **Home** (`/`, `home`), **Tags** (`/tags`), **Add Contact** (`/add`), **Backups / Import-Export** (`/transfer`), and **Settings** (`/settings`). Edit route: `/contacts/:id/edit`.
* **Home & Detail:** Startup tag filter honors `ocm_default_group` when present; universal search + tag dropdown filter with strict `AND` logic; 1-column mobile / 2-column desktop (`640px+`) card grid. Quick cards show `displayName`, muted full legal name subtitle, primary phone, and `@click.stop` **Call** (`tel:`), **SMS** (`sms:`), and **WhatsApp** (`https://wa.me/...`) buttons. Tapping a card opens **Contact Detail** with grouped sections, **Edit**, confirmed **Delete**, and platform GPS links (`geo:<lat>,<lng>?q=<lat>,<lng>` on mobile; `https://www.google.com/maps/search/?api=1&query=<lat>,<lng>` on desktop). Home includes empty-state guided tour shortcuts and a **Back to top** floating button.
* **Contact Form & Map Picker:** `displayName` is required; `dateOfBirth` is optional. Repeatable phone/email rows and nested emergency contacts are supported. Emergency contacts can be linked to an existing saved contact (`linkedContactId`) or entered manually. Phone country-code inputs default to `ocm_default_country_code` and support custom saved country codes. Offline manual coordinate entry always works; online mode opens `MapPickerModal.vue` (Leaflet + OSM tiles + Nominatim search + custom `L.divIcon` pin, defaulting to `-8.556856, 125.560314`).
* **Settings, Tutorials & Resets:** Settings controls include language/theme/default group/default country code (including custom code save), tutorial launchers (`overview`, `add-contact`, `find-contact`, `backup-restore`, `import-data`) plus **Show welcome again**, **Reset App Settings** (`localStorage` keys only), and **Delete All Local Data** (two-step confirmation wiping IndexedDB `contacts` + `tags` and `sessionStorage` drafts).
* **PWA Install Toast, iOS Guide Modal & Update Modal:**
  * Hidden when already in standalone mode (`display-mode: standalone` or `navigator.standalone`) or dismissed (dismissal persisted).
  * **iOS:** Non-blocking toast opens `IosInstallModal.vue` with step-by-step **Share → Add to Home Screen** instructions.
  * **Other Browsers/Devices (Chrome, Android, Desktop, Firefox, etc.):** Non-blocking install toast triggers `deferredPrompt.prompt()` when available or shows concise install guidance.
  * **Updates (`registerType: 'prompt'`):** `PwaUpdateModal.vue` prompts when `needRefresh` is true with **Update Now** (`updateServiceWorker(true)`) and **Later**.

---

## Implementation Notes (Current)

* `main.js` bootstraps Vue + Pinia + Router, imports `driver.js/dist/driver.css`, and provides the tutorial runtime (`ocmTutorial`).
* `App.vue` composes the global shell: `ErrorBanner`, routed views, install/update prompts, first-run tour modal, and `BottomNav`.
* `vite.config.js` uses `vite-plugin-pwa` with `registerType: 'prompt'`, manifest/icons, and Workbox precache/navigation fallback (external map/search APIs are not precached).
* Keep `AGENTS.md` and `README.md` aligned with real behavior when schemas, routes, storage keys, transfer rules, UI flows, or scripts change.