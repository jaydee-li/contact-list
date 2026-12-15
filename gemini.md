# GEMINI.md — Overseer Contact Manager (Project Constitution & Engineering Rules)

This document defines the mandatory technical architecture, coding conventions, storage rules, and UI constraints for the **Overseer Contact Manager** web application. Every file generated or edited in this project must strictly adhere to these rules.

---

## 1. Core Identity & Purpose
* **Application Name:** Overseer Contact Manager
* **Purpose:** A private, offline-first, mobile-responsive Progressive Web Application (PWA) for overseers managing ~80–150 contacts, featuring instant search, tag-based grouping, medical/emergency visibility, one-tap communication, conflict-reviewed `.json` import/export, and human-readable `.csv` export.
* **Privacy & Offline Mandate:**
  * **100% Local-First:** Zero cloud databases, zero external backend APIs, zero telemetry, and zero third-party analytics.
  * All contact and tag records live strictly on the user's device inside browser **IndexedDB** (via **Localbase**).
  * **Offline PWA Asset Caching:** Built with `vite-plugin-pwa` (Workbox) so the entire app shell loads instantaneously offline and can be installed across Android, iOS, and Desktop browsers.
  * **Online Enhancement Only:** When an internet connection is detected (`navigator.onLine`), the Add/Edit contact form optionally enables an interactive **Leaflet + OpenStreetMap** map picker (`leaflet`) with Nominatim search to populate latitude/longitude coordinates. Offline mode falls back seamlessly to manual coordinate entry (and service workers must not cache external map tiles/Nominatim calls).

---

## 2. Locked-In Technology Stack
* **Framework:** Vue 3 (Composition API with `<script setup>`) bundled with **Vite**.
* **PWA Layer:** **`vite-plugin-pwa`** configured with `registerType: 'prompt'` (Workbox service worker + Web App Manifest), an interactive **"Update Ready" modal prompt**, and a non-blocking **Install Toast** (with native `beforeinstallprompt` support for Chromium/Android/Desktop, general browser install guidance for other non-iOS browsers like Firefox, and an iOS-specific toast that opens a step-by-step **iOS Install Guide Modal** on tap). No automatic service worker cleaning/self-destroying logic is included.
* **Language:** **Plain JavaScript (ES2022+) with comprehensive JSDoc type annotations** (`@typedef`, `@param`, `@returns`, `@type`).
  * **STRICT PROHIBITION:** Do **not** use TypeScript (`.ts`, `.tsx`, `tsconfig.json`), React, Flutter, Python, or CSS-in-JS runtimes.
* **State Management:** **Pinia** using **Setup Store syntax** (`defineStore('name', () => { ... })`).
  * **STRICT PROHIBITION:** Do **not** install or use `pinia-plugin-persistedstate` or any automatic Pinia persistence plugins. State synchronization with Localbase must be explicit inside Pinia actions.
* **Database Layer:** **Localbase** (IndexedDB wrapper) isolated inside a dedicated storage service layer.
* **ID & Timestamp Generation:** **UUIDv7** (via `uuid` package: `import { v7 as uuidv7 } from 'uuid'`) for all primary record IDs and mutable `updatedAt` timestamps.
* **CSV Generation:** Zero-dependency plain JS RFC 4180 CSV serializer (`src/services/csvExportService.js`) with UTF-8 BOM (`\uFEFF`) for clean Excel/spreadsheet compatibility.
* **Map Picker (Online-Only Helper):** **Leaflet** (`leaflet`) using OpenStreetMap raster tiles and Nominatim `fetch` search—strictly gated behind online connectivity detection.
  * **Vite Asset Rule:** Always use a custom CSS `L.divIcon` marker pin rather than Leaflet's default PNG marker icons so Vite production builds never suffer from broken marker image paths.
* **Internationalization (i18n):** Lightweight custom Vue 3 `useI18n` composable backed by plain JS dictionary modules (`src/i18n/en.js` and `src/i18n/tet.js`), supporting **English (`en`, default)** and **Tetun Dili (`tet`)**.
  * **STRICT PROHIBITION:** Do **not** install heavy external i18n frameworks unless explicitly requested.

---

## 3. Storage Architecture & Separation of Concerns

All persistence is strictly separated into three browser storage mechanisms based on data lifecycle:

### A. IndexedDB via Localbase (Persistent Domain Data)
* **Encapsulation Rule:** Vue components (`.vue`) and Pinia stores must **never** call `new Localbase()` or raw Localbase methods directly. All IndexedDB operations go through dedicated storage service modules (`src/services/contactStorage.js` and `src/services/tagStorage.js`).
* **Collections:**
  1. `contacts`: Keyed explicitly by `contact.id` (UUIDv7). Always write complete normalized objects using `.doc(id).set(payload)` rather than partial `.update()` merges so nested arrays (`phones`, `emails`, `tags`, `emergencyContacts`) never retain stale items.
  2. `tags`: Stores **normalized tag key strings** (trimmed, case-normalized, e.g., `"bidau"`), NOT wrapper objects.
* **Write Failure & Rollback Rule:**
  * Pinia actions must `await` the Localbase storage service *before* mutating reactive state (or roll back cleanly on catch).
  * If any Localbase write, delete, or bulk update fails, retain the prior in-memory Pinia state and display a visible error banner to the user.

### B. `localStorage` (Device UI Preferences Only)
Stored via a lightweight `src/services/settingsStorage.js` helper (never mixed into Localbase `contacts`/`tags`):
* `baseColor`: User-selected hex string from `<input type="color">` (if unset, fallback to `#162b4c` dark / `#e6eef8` light bluish hue). Also syncs dynamically to `<meta name="theme-color">` at runtime.
* `colorMode`: `'dark' | 'light'` fallback preference when `baseColor` is unset.
* `locale`: `'en' | 'tet'` (defaults to `'en'`).
* `defaultGroup`: Normalized tag string (e.g., `'bidau'`) or `''` (all contacts) used to pre-filter Home on startup.
* `defaultCountryCode`: Default dialing prefix (e.g., `'670'`) pre-selected for new phone inputs and WhatsApp normalization.

### C. `sessionStorage` (Active Contact Form Drafts Only)
* Active **Add Contact** or **Edit Contact** form state (including nested phones, emails, tags, and emergency sub-contacts) is persisted in `sessionStorage` so switching to the **Tags** tab to create a new tag preserves unsaved form input.
* Draft state is cleared immediately upon successful save to Localbase or when the user explicitly clicks **Clear / Cancel**.

---

## 4. Data Models & Invariants (JSDoc Contracts)

### Contact Entity (`Contact`)
* `id` (`string`, **Immutable UUIDv7**): Generated once on creation; never changed on edit or import.
* `updatedAt` (`string`, **Mutable UUIDv7**): Generated on creation and regenerated with a fresh UUIDv7 whenever the contact is edited or modified by a bulk tag operation (rename, merge, delete).
* `displayName` (`string`, **Required**): Primary high-contrast title shown on quick cards and detail headers.
* `firstName` (`string`, optional)
* `middleName` (`string`, optional)
* `lastName` (`string`, optional)
* `phones` (`PhoneEntry[]`, optional): Each entry stores `{ id, label, countryCode, number }`.
* `emails` (`EmailEntry[]`, optional): Each entry stores `{ id, label, address }`.
* `address` (`string`, optional, multi-line)
* `gpsCoordinates` (`string`, optional, e.g., `"-8.556856, 125.560314"` — populated either manually or via the online Leaflet map picker; no extra map metadata fields are stored).
* `medicalNotes` (`string`, optional, multi-line)
* `additionalNotes` (`string`, optional, multi-line)
* `tags` (`string[]`, optional): Array of normalized tag keys matching entries in the `tags` collection.
* `emergencyContacts` (`EmergencyContact[]`, optional): Nested array where each item has `{ id: UUIDv7, name, relationship, email, phones: PhoneEntry[] }`.

### Tag Normalization Invariant
* Every tag string must be whitespace-trimmed and case-normalized (e.g., `"  Bidau  "` → `"bidau"`, displayed cleanly in UI) so differences in capitalization never create duplicate groups.
* New tags may **only** be created in the **Tags** tab (or automatically synced when importing `.json` contacts). Add/Edit contact forms select tags exclusively from a dropdown/multi-select fed by the official `tags` store.

---

## 5. UI Architecture, Navigation & Dynamic Theming

### Layout & 5-Tab Bottom Navigation
* **Constrained Responsive Container:** Both the main scrollable viewport and the fixed bottom navigation bar must sit inside a centered max-width container (`max-width: 960px; margin: 0 auto;`) so controls never stretch awkwardly across wide/4K desktop monitors.
* **5 Fixed Bottom Tabs (Left to Right):**
  1. **Home:** Universal search input + Tag filter dropdown (`AND` logic combining search query + selected tag) + responsive contact grid (**1 column** on mobile, **2 columns** on desktop).
  2. **Tags:** Create new normalized tags, view member counts per tag (plus untagged count), tap a tag to jump to Home pre-filtered to that tag, rename a tag across all contacts, merge two tags, or remove a tag from all contacts (never deleting contacts).
  3. **Add Contact:** Form for creating/editing contacts (only `displayName` required; country code prefix dropdown on phone fields; manual GPS coordinate inputs + online-only **"Pick on Map"** Leaflet modal; tag dropdown from official `tags`; `sessionStorage` draft persistence).
  4. **Import / Export:**
     * **Multi-Scope Export (`.json` & `.csv`):** Shares a single scope selector (all contacts, single/multiple tags, or single/multiple contacts) to export either a full-fidelity `.json` backup/sync file or a human-readable, printable `.csv` spreadsheet.
     * **`.json` Import:** Side-by-side diff review for changed matching IDs and final pre-import summary confirmation.
  5. **Settings:** Language switcher (`en` / `tet`), Default Group selector, Default Country Code selector, single `<input type="color">` theme picker, **Reset App Settings** (`localStorage` only), and **Delete All Local Data** (wipes IndexedDB `contacts` + `tags` and `sessionStorage` after strong confirmation).

### Home Quick Card vs. Detail View Rules
* **Home Quick Card:** Displays **Display Name** (large, high-contrast), combined **First + Middle + Last Name** (smaller muted subtitle below), primary phone number, and quick-action buttons for **Call** (`tel:`), **SMS** (`sms:`), and **WhatsApp** (`https://wa.me/...`) using `@click.stop`. Clicking anywhere else on the card opens the **Contact Detail** view.
* **Contact Detail View:** Groups fields into clear sections (Identity & Tags, Location & GPS, Direct Contact Numbers/Emails with one-tap Call/SMS/WhatsApp/Mail actions, Medical & Additional Notes, and Emergency Contacts) plus Edit and Delete (with confirmation prompt) actions.
* **Cross-Platform GPS Link:** Use `geo:<lat>,<lng>?q=<lat>,<lng>` on mobile devices (to trigger native OS map-app choosers on Android/iOS) and `https://www.google.com/maps/search/?api=1&query=<lat>,<lng>` on desktop browsers.

### Dynamic Single-Color Theme Engine & PWA Chrome Integration
* All UI CSS custom properties (`--bg-color`, `--text-color`, `--text-muted`, `--surface-color`, `--border-color`, `--accent-color`, `--accent-text`) are derived dynamically from the single user-selected `baseColor` in `localStorage`.
* `--text-color` is computed for high WCAG contrast against `--bg-color`; `--text-muted` and card/border surfaces are derived via `color-mix()` / luminance helpers; `--accent-color` rotates the base hue by **180°** with clamped saturation and lightness so buttons and active highlights remain legible on any chosen color.
* **PWA Chrome Sync:** Whenever `useTheme` applies `baseColor` on startup or color change, it immediately updates `<meta name="theme-color">` and `document.documentElement.style.backgroundColor` so the browser/PWA status bar and initial boot canvas match the user's chosen color seamlessly (while `manifest.webmanifest` uses the static default `#162b4c` for pre-JS OS splash screens).

### PWA Install Toast, iOS Guide Modal & Update Modal Rules
* **Non-Blocking Install Toast & iOS Guide Modal (`usePwaInstall.js`, `InstallToast.vue`, `IosInstallModal.vue`):**
  * Hidden automatically when already running in standalone/installed mode (`display-mode: standalone` or `navigator.standalone`).
  * **iOS Devices:** Detects iOS/iPadOS touch devices and shows a compact toast offering installation guidance; tapping the toast action opens `IosInstallModal.vue` with step-by-step instructions (**Share → Add to Home Screen**) rather than attempting an unsupported `beforeinstallprompt`.
  * **All Other Devices (Chrome, Android, Desktop, Firefox, etc.):** Shows a non-blocking toast notifying the user that the app can be installed—triggering `deferredPrompt.prompt()` when `beforeinstallprompt` is available, or providing concise browser/menu installation guidance when not. Includes a dismiss button so it never blocks workflows.
* **PWA Update Modal (`PwaUpdateModal.vue`):**
  * `vite-plugin-pwa` uses `registerType: 'prompt'` with `virtual:pwa-register/vue` (`useRegisterSW`).
  * When a new service worker is waiting (`needRefresh`), display a clean, localized **Update Ready Modal** asking the user if they want to update now (**Update Now** triggers `updateServiceWorker(true)` and reloads; **Later** dismisses the modal so active edits are never lost).

---

## 6. Code Quality & Folder Structure
Organize source code cleanly under `src/`:
* `src/assets/` — Base styles and CSS variable definitions.
* `src/composables/` — `useI18n.js`, `useTheme.js`, `useDraftContact.js`, `useOnlineStatus.js`, `usePwaInstall.js`.
* `src/i18n/` — `en.js`, `tet.js`.
* `src/services/` — `contactStorage.js`, `tagStorage.js`, `settingsStorage.js`, `jsonTransferService.js`, `csvExportService.js`.
* `src/stores/` — `useContactsStore.js`, `useTagsStore.js`, `useUiStore.js` (Pinia Setup Stores, no persistence plugins).
* `src/utils/` — `uuid.js`, `phoneFormat.js`, `colorEngine.js`, `gpsLink.js`, `contactSearch.js`.
* `src/components/` — Reusable UI components (`BottomNav.vue`, `ContactQuickCard.vue`, `ContactDetailModal.vue`, `MapPickerModal.vue`, `ImportDiffReview.vue`, `InstallToast.vue`, `IosInstallModal.vue`, `PwaUpdateModal.vue`, `ErrorBanner.vue`, etc.).
* `src/views/` — `HomeView.vue`, `TagsView.vue`, `ContactFormView.vue`, `ImportExportView.vue`, `SettingsView.vue`.

### Mandatory Coding Standards
* Include JSDoc `@typedef` blocks in `src/types/models.js` (plain JS file with JSDoc types only) and reference them across stores, services, and utilities.
* Keep components focused and modular; extract business logic (phone normalization, search matching, JSON diffing, CSV escaping, color wheel math) into pure functions in `src/utils/` and `src/services/`.
* Always sanitize external action links (`tel:`, `sms:`, `mailto:`, `https://wa.me/`, `geo:`) and handle empty/missing optional fields gracefully without broken buttons or `undefined` text.