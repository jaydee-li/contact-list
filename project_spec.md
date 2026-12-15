# PROJECT_SPEC.md — Overseer Contact Manager

## 1. Executive Summary
**Overseer Contact Manager** is an offline-first, mobile-responsive Progressive Web Application (PWA) built with **Vue 3**, **Vite**, **`vite-plugin-pwa`**, **Pinia**, **Localbase** (IndexedDB), **Leaflet**, and **Plain JavaScript + JSDoc**. Designed specifically for field overseers managing ~80–150 contacts in environments with intermittent or zero connectivity, it provides 100% offline installability and app-shell caching with a non-blocking **Install Toast** (including an iOS step-by-step **Install Guide Modal** and general install notification for Chrome, Android, Desktop, Firefox, and other browsers), an interactive **Update Ready** modal prompt, fast universal search, strict tag-based grouping (e.g., `"bidau"`), immediate medical and emergency contact access, one-tap communication actions (Call, SMS, WhatsApp, Email, GPS Map), an online map picker with offline coordinate entry fallback, bilingual UI support (**English** and **Tetun Dili**), a single-color dynamic theme generator synced to the browser/PWA status bar, interactive `.json` backup/merge import/export with field-level conflict resolution, and human-readable `.csv` spreadsheet export for printing and sharing.

---

## 2. Core System Requirements

### 2.1 Functional Requirements
1. **100% Local & Offline PWA Operation:** All contact and tag records are persisted locally in IndexedDB via Localbase, and all static UI assets (HTML, CSS, JS, fonts/icons) are precached via `vite-plugin-pwa` (Workbox) for offline launch and Home Screen / Desktop installation.
2. **Non-Blocking PWA Install Toast & iOS Guide Modal:** When not already running in standalone mode, displays a non-blocking install toast—opening a step-by-step **iOS Install Modal** on iOS devices when tapped, or notifying users on Chrome, Android, Desktop, Firefox, and other browsers that installation is available (triggering `beforeinstallprompt` when supported or providing clear install guidance).
3. **Controlled PWA Update Prompt (`registerType: 'prompt'`):** When a newly deployed service worker is waiting (`needRefresh`), a non-destructive modal dialog prompts the user to **Update Now** or **Later**, preventing unexpected reloads while an overseer is editing a contact.
4. **Universal Search + Tag Filtering (`AND` Logic):** Real-time filtering across display names, legal names, phone numbers, emails, notes, emergency contacts, and tags, combined via `AND` logic with an active tag dropdown filter.
5. **Structured Tag Management:** Dedicated `tags` collection storing normalized tag keys (trimmed, case-normalized). New tags are created exclusively in the **Tags** tab (or synced on `.json` import), while Add/Edit forms pick tags from an official dropdown.
6. **Session Draft Preservation:** In-progress Add/Edit contact forms are saved in `sessionStorage` across tab switches so users can jump to **Tags** to create a tag without losing form progress.
7. **Hybrid GPS Input (Online Map Picker + Offline Coordinate Entry):** Latitude and longitude can always be entered or pasted manually offline; when online (`navigator.onLine`), an optional **Pick on Map** modal opens an interactive **Leaflet + OpenStreetMap** map with Nominatim place search to drop/drag a pin and output standard `gpsCoordinates`.
8. **Dual-Format Export & Interactive `.json` Import Merge:**
   * **`.json` Export / Import:** Full-fidelity backup and sync format preserving UUIDv7 IDs, `updatedAt` timestamps, and nested structures, featuring side-by-side field diff review for modified records followed by a final summary confirmation screen.
   * **`.csv` Export (Export-Only):** Zero-dependency RFC 4180 `.csv` generator with UTF-8 BOM (`\uFEFF`) and clear human-readable headers so overseers can open, print, and hand out contact sheets directly in Excel, LibreOffice Calc, or Google Sheets.
9. **Bilingual UI (`useI18n`):** Custom lightweight Vue 3 composable supporting **English (`en`, default)** and **Tetun Dili (`tet`)**.
10. **Single-Color Dynamic Theme Engine & PWA Chrome Sync:** Derives the entire UI color palette (background, high-contrast text, muted text, card surfaces, borders, and 180° opposite-hue accent color with clamped saturation/lightness) from a single `<input type="color">` value in `localStorage` and synchronizes `<meta name="theme-color">` and root background color at runtime.

### 2.2 Non-Functional Requirements
* **Performance:** Instantaneous client-side search and rendering for 150+ contacts (< 16ms filter response) and instant cold offline boot from service worker precache.
* **Responsive Design:** Mobile-first 1-column card layout scaling to a 2-column grid on desktop, constrained within a centered `max-width: 960px` container.
* **Data Integrity & Safety:** Atomic document writes via `.doc(id).set()`, Pinia state rollback with visible error banners on storage failure, confirmation prompts for contact deletion, and strictly separated reset actions for UI settings vs. total data wipe.

---

## 3. Data Models & Schemas (`src/types/models.js`)

All entities are defined in plain JavaScript using JSDoc `@typedef` blocks:

```javascript
/**
 * @typedef {Object} PhoneEntry
 * @property {string} id - UUIDv7 identifier for the phone entry
 * @property {string} label - Optional label (e.g., "Mobile", "Home", "Work")
 * @property {string} countryCode - Dialing prefix digits without '+' (e.g., "670", "64")
 * @property {string} number - Local/national phone number string as entered
 */

/**
 * @typedef {Object} EmailEntry
 * @property {string} id - UUIDv7 identifier for the email entry
 * @property {string} label - Optional label (e.g., "Personal", "Work")
 * @property {string} address - Email address
 */

/**
 * @typedef {Object} EmergencyContact
 * @property {string} id - Permanent UUIDv7 identifier
 * @property {string} name - Full or display name of emergency contact
 * @property {string} relationship - Relationship to primary contact (e.g., "Spouse", "Brother")
 * @property {string} email - Optional email address
 * @property {PhoneEntry[]} phones - One or more phone numbers for this emergency contact
 */

/**
 * @typedef {Object} Contact
 * @property {string} id - Permanent UUIDv7 identifier (never changes after creation)
 * @property {string} updatedAt - Mutable UUIDv7 timestamp (refreshed on edit or bulk tag update)
 * @property {string} displayName - REQUIRED primary display title
 * @property {string} firstName - Optional given name
 * @property {string} middleName - Optional middle name(s)
 * @property {string} lastName - Optional family/last name
 * @property {PhoneEntry[]} phones - Primary and secondary phone numbers
 * @property {EmailEntry[]} emails - Email addresses
 * @property {string} address - Multi-line residential address
 * @property {string} gpsCoordinates - Decimal lat,lng string (e.g., "-8.556856, 125.560314")
 * @property {string} medicalNotes - Critical allergies, blood type, medications, or medical alerts
 * @property {string} additionalNotes - General pastoral/overseer notes
 * @property {string[]} tags - Array of normalized tag keys (e.g., ["bidau", "elderly"])
 * @property {EmergencyContact[]} emergencyContacts - Nested emergency contact records
 */

/**
 * @typedef {Object} JsonExportBundle
 * @property {number} schemaVersion - Integer schema version (currently 1)
 * @property {string} exportedAt - UUIDv7 timestamp of export generation
 * @property {string[]} tags - Normalized tag keys included in the export
 * @property {Contact[]} contacts - Exported contact records
 */
```

---

## 4. Storage & State Management Specification

### 4.1 IndexedDB Collections (Localbase Wrapper)
* **`src/services/contactStorage.js`**:
  * `getAllContacts()` → `Promise<Contact[]>` (normalizes return value to always return an array).
  * `saveContact(contact)` → Writes complete object via `db.collection('contacts').doc(contact.id).set(contact)`.
  * `saveContactsBulk(contacts)` → Iterates and writes modified `Contact` records cleanly; throws if any write fails so Pinia can roll back and show an error banner.
  * `deleteContact(id)` → Executes `db.collection('contacts').doc(id).delete()`.
  * `clearAllContacts()` → Clears the `contacts` collection for the privacy wipe action.
* **`src/services/tagStorage.js`**:
  * `getAllTags()` → `Promise<string[]>` returning sorted normalized tag keys (e.g., `["bidau", "medical"]`).
  * `saveAllTags(tags)` → Persists the deduplicated, normalized array of tag strings.
  * `clearAllTags()` → Clears the `tags` collection for the privacy wipe action.

### 4.2 Pinia Stores (Setup Store Syntax, Zero Persistence Plugins)
1. **`useContactsStore` (`src/stores/useContactsStore.js`)**:
   * **State:** `contacts` (`ref([])`), `isLoading` (`ref(false)`).
   * **Actions:** `loadContacts()`, `addContact(payload)`, `updateContact(contact)`, `deleteContact(id)`, `applyBulkTagUpdate(updatedContacts)`, `importMergedContacts(contactsToUpsert)`, `wipeAllContacts()`.
   * **Rollback Pattern:** Snapshots `previousContacts = structuredClone(toRaw(contacts.value))` before calling storage services; on error, restores `previousContacts` and calls `useUiStore().showError(...)`.
2. **`useTagsStore` (`src/stores/useTagsStore.js`)**:
   * **State:** `tags` (`ref([])`).
   * **Helpers:** `normalizeTag(raw)` → `raw.trim().toLowerCase()`.
   * **Actions:** `loadTags()`, `createTag(rawName)`, `renameTag(oldTag, newRawName)`, `mergeTags(sourceTag, targetTag)`, `deleteTag(tagToRemove)`, `syncTagsFromImport(incomingTags)`.
   * **Bulk Timestamp Rule:** Whenever `renameTag`, `mergeTags`, or `deleteTag` modifies a contact's `tags` array, that specific contact receives a newly generated **UUIDv7** `updatedAt`, while untouched contacts keep their existing `updatedAt`.
3. **`useUiStore` (`src/stores/useUiStore.js`)**:
   * **State:** `activeTab` (`'home' | 'tags' | 'add' | 'transfer' | 'settings'`), `selectedContactId` (`ref(null)`), `editingContactId` (`ref(null)`), `searchQuery` (`ref('')`), `selectedTagFilter` (`ref('')`), `errorBanner` (`ref(null)`).
   * **Actions:** `navigateToTab(tab)`, `jumpToHomeWithTag(tag)`, `openContactDetail(id)`, `startEditContact(id)`, `showError(message)`, `clearError()`.

### 4.3 `localStorage` & `sessionStorage` Keys
* **`localStorage` (`src/services/settingsStorage.js`):**
  * `ocm_locale`: `'en' | 'tet'` (default `'en'`).
  * `ocm_base_color`: Hex string (e.g., `'#162b4c'`), or `''` if unset.
  * `ocm_color_mode`: `'dark' | 'light'` (default `'dark'`, used when `ocm_base_color` is empty to select a default bluish palette).
  * `ocm_default_group`: Normalized tag string (e.g., `'bidau'`) or `''`.
  * `ocm_default_country_code`: Digits string (default `'670'`).
* **`sessionStorage` (`src/composables/useDraftContact.js`):**
  * `ocm_contact_draft`: JSON-serialized `{ mode: 'create' | 'edit', editingContactId: string | null, formData: Contact }`. Saved reactively on form edits; removed upon save or explicit **Clear / Cancel**.

---

## 5. PWA Configuration, Install Toast & Update Lifecycle

### 5.1 `vite-plugin-pwa` Manifest & Workbox Setup
* **Manifest Settings:**
  * `name`: `'Overseer Contact Manager'`
  * `short_name`: `'Overseer'`
  * `description`: `'Offline-first contact directory for overseers'`
  * `display`: `'standalone'`
  * `start_url`: `'/'`
  * `scope`: `'/'`
  * `theme_color`: `'#162b4c'` (matches default dark bluish base color for OS install prompts and initial launch splash screen)
  * `background_color`: `'#162b4c'`
  * `icons`: Square `192x192` and `512x512` PNG icons (including `purpose: 'any maskable'`) stored under `public/icons/`.
* **Service Worker Caching (`registerType: 'prompt'`):**
  * Precaches all built Vite JS, CSS, HTML, SVG, and icon assets (`globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}']`).
  * Excludes external OpenStreetMap tile URLs and Nominatim API calls from Workbox runtime caching so map requests remain strictly online-only.
  * No automatic service worker cleaning/self-destroying logic is added.

### 5.2 Install Toast & iOS Guide Modal (`usePwaInstall.js`, `InstallToast.vue`, `IosInstallModal.vue`)
* Suppressed automatically if already running in standalone/installed mode (`display-mode: standalone` or `navigator.standalone === true`) or if dismissed by the user.
* **iOS Devices (`isIos`):** Shows a non-blocking toast letting the user know the app can be installed on their device; tapping the guide action opens `IosInstallModal.vue` with clear step-by-step instructions (**Tap Share → Add to Home Screen**).
* **Other Devices (Chrome, Android, Desktop, Firefox, etc.):** Shows a non-blocking toast notifying the user that installation is available—calling `deferredPrompt.prompt()` when `beforeinstallprompt` is captured, or displaying concise browser install steps (such as browser menu / address-bar install options) when no deferred event is provided, plus a **Dismiss** button.

### 5.3 Interactive Update Ready Modal (`src/components/PwaUpdateModal.vue`)
* Uses `useRegisterSW()` from `virtual:pwa-register/vue`.
* When `needRefresh` becomes `true`, renders a localized modal overlay (`PwaUpdateModal.vue`) informing the user that a newer version of the app is ready:
  * **Update Now (`updateServiceWorker(true)`):** Activates the waiting service worker and cleanly reloads the app.
  * **Later (`needRefresh = false`):** Dismisses the modal so the user can finish saving any active contact draft first.

---

## 6. Detailed View & Feature Specifications

### 6.1 Navigation Shell & Responsive Grid
* **Constrained Responsive Container:** Both `<main>` and `<BottomNav>` are wrapped in `.app-container { max-width: 960px; margin: 0 auto; }`.
* **5-Tab Bottom Navigation Bar:**
  1. **Home** (`home`)
  2. **Tags** (`tags`)
  3. **Add Contact** (`add`) — Center primary action slot
  4. **Import / Export** (`transfer`)
  5. **Settings** (`settings`)

### 6.2 Tab 1: Home View (`HomeView.vue`) & Contact Detail (`ContactDetailModal.vue`)
* **Startup Filter Initialization:** On app load, if `ocm_default_group` is set in `localStorage` and exists in `tags`, `selectedTagFilter` initializes to that group (e.g., `'bidau'`).
* **Top Filter Bar:**
  * **Universal Search Input:** Case-insensitive substring matching across `displayName`, `firstName`, `middleName`, `lastName`, `phones[].number`, `emails[].address`, `address`, `medicalNotes`, `additionalNotes`, `tags[]`, and `emergencyContacts[].name` / `phones[].number`.
  * **Tag Filter Dropdown:** Options for `"All Contacts"` plus all normalized tags from `useTagsStore` (displaying formatted labels and member counts). Combines with search input via strict `AND` logic.
* **Contact Grid & Quick Cards (`ContactQuickCard.vue`):**
  * Responsive CSS Grid: `grid-template-columns: 1fr` below `640px`, `grid-template-columns: repeat(2, 1fr)` at `640px+`.
  * **Card Content:**
    * Primary Title: `contact.displayName` (bold, high-contrast `--text-color`).
    * Muted Subtitle: `[firstName, middleName, lastName].filter(Boolean).join(' ')` (smaller font, `--text-muted`, hidden if all three are empty).
    * Primary Phone Display: First phone entry formatted cleanly (if present).
    * Quick Action Buttons (`@click.stop` so tapping doesn't open detail modal):
      * **Call:** `tel:+<countryCode><digits>`
      * **SMS:** `sms:+<countryCode><digits>`
      * **WhatsApp:** `https://wa.me/<countryCode><digits>` (digits only, leading zeros stripped).
* **Contact Detail View:**
  * Opens when tapping a quick card.
  * Grouped sections:
    1. **Header & Tags:** `displayName`, full legal name subtitle, tag pills, **Edit** button, and **Delete** button (triggers confirmation dialog).
    2. **Direct Contact:** All `phones` (each with Call, SMS, WhatsApp buttons) and `emails` (`mailto:` links).
    3. **Location & GPS:** Multi-line `address` and clickable `gpsCoordinates` link (`geo:<lat>,<lng>?q=<lat>,<lng>` on mobile user agents; `https://www.google.com/maps/search/?api=1&query=<lat>,<lng>` on desktop).
    4. **Medical & Notes:** Highlighted `medicalNotes` card (if non-empty) and `additionalNotes`.
    5. **Emergency Contacts:** Sub-cards for each `EmergencyContact` with relationship badge, email link, and one-tap Call/SMS/WhatsApp actions for their phone numbers.

### 6.3 Tab 2: Tags Management View (`TagsView.vue`)
* **Create New Tag:** Input field + **Add Tag** button; normalizes input (`trim().toLowerCase()`), prevents duplicates, and persists to `useTagsStore` / Localbase.
* **Tag Directory List:**
  * Displays each normalized tag with its member count (e.g., `Bidau (34)`) plus an **Untagged** summary row.
  * **Tap Tag Row:** Calls `useUiStore().jumpToHomeWithTag(tag)` to switch immediately to **Home** filtered by that tag.
  * **Rename Action:** Prompts for new tag name, normalizes it, updates `tags` store and all matching contacts (refreshing `updatedAt` UUIDv7 on modified contacts).
  * **Merge Action:** Allows selecting a target existing tag to merge into; deduplicates `tags` on affected contacts, removes source tag, and refreshes `updatedAt` UUIDv7 on modified contacts.
  * **Delete Tag Action:** Prompts confirmation showing how many contacts will have the tag removed; strips tag from contacts (updating their `updatedAt` UUIDv7) and removes tag from `tags` store without deleting any contacts.

### 6.4 Tab 3: Add / Edit Contact View (`ContactFormView.vue`) & Map Picker (`MapPickerModal.vue`)
* **Validation:** `displayName` is the sole required field. Inline validation prevents saving an empty `displayName`.
* **Phone Number Controls:** Repeatable list where each entry has a **Country Code Dropdown** (defaulting to `ocm_default_country_code`, e.g., `+670`), phone number input, and optional label.
* **GPS Coordinates & Online Map Picker (`MapPickerModal.vue`):**
  * Always provides direct Latitude/Longitude input (or pasteable `"lat, lng"` string) so offline entry works 100% of the time without network requests.
  * Uses `useOnlineStatus.js` (`navigator.onLine` + `online`/`offline` listeners): when online, displays a **"Pick on Map"** button beside the GPS field (when offline, shows a subtle offline indicator instead).
  * **Map Picker Implementation (`leaflet`):**
    * Loads OpenStreetMap tiles (`https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png`), centering on the contact's existing coordinates if valid or defaulting to Dili (`-8.556856, 125.560314`).
    * Includes an online place/street search bar powered by debounced `fetch` requests to `https://nominatim.openstreetmap.org/search?format=json&q=...`.
    * Uses a draggable custom CSS `L.divIcon` pin (avoiding Vite default PNG icon bundling issues) that updates coordinates on map click or pin drag and writes formatted `"-8.556856, 125.560314"` back to `gpsCoordinates`.
* **Tag Assignment:** Multi-select dropdown/checklist populated strictly from `useTagsStore.tags` (no free-text tag creation on this form).
* **Emergency Contacts Repeater:** Add/remove multiple `EmergencyContact` blocks, each generating a permanent `UUIDv7` `id` and supporting multiple `PhoneEntry` rows.
* **Draft Lifecycle:** Every change updates `ocm_contact_draft` in `sessionStorage`. **Save** writes to Localbase (setting `id` if new and a fresh `updatedAt` UUIDv7) and clears `sessionStorage`. **Clear / Cancel** resets the form and clears `sessionStorage`.

### 6.5 Tab 4: Import / Export View (`ImportExportView.vue`)
* **Shared Export Scope Selector:**
  1. **All Contacts** (selects entire `contacts` and `tags` collections).
  2. **By Tag / Group** (multi-select checkboxes of tags; selects contacts matching at least one selected tag + relevant tags).
  3. **Specific Contacts** (searchable checklist of individual contacts).
* **Dual Export Actions (using the selected scope):**
  * **Export `.json` (Backup / Sync):** Downloads `overseer-contacts-YYYY-MM-DD.json` formatted as `JsonExportBundle` (for full-fidelity backup and cross-device import/merge).
  * **Export `.csv` (Printable Spreadsheet):** Built by `src/services/csvExportService.js` (zero extra dependencies) and downloads `overseer-contacts-YYYY-MM-DD.csv` prefixed with UTF-8 BOM (`\uFEFF`) for clean Excel/spreadsheet opening.
    * **Standardized Human-Readable Columns:**
      1. `Display Name` (`displayName`)
      2. `Full Name` (`[firstName, middleName, lastName].filter(Boolean).join(' ')`)
      3. `Phone Numbers` (semicolon-separated formatted entries, e.g., `Mobile: +670 7712 3456; Home: +670 331 2345`)
      4. `Emails` (semicolon-separated entries, e.g., `Personal: name@example.com`)
      5. `Groups / Tags` (comma-separated normalized tags, e.g., `bidau, elder`)
      6. `Address` (`address`)
      7. `GPS Coordinates` (`gpsCoordinates`)
      8. `Emergency Contacts` (semicolon-separated summaries, e.g., `Maria Silva (Spouse) - +670 7723 4567`)
      9. `Medical Notes` (`medicalNotes`)
      10. `Additional Notes` (`additionalNotes`)
    * **RFC 4180 Escaping:** Properly wraps cells containing commas, double quotes, or line breaks in double quotes and escapes internal quotes as `""`.
* **`.json` Import Section (3-Stage Interactive Pipeline):**
  1. **File Parse & Analysis (`jsonTransferService.js`):**
     * Validates JSON structure (`contacts` array, valid `id` and `displayName`).
     * Categorizes incoming contacts into:
       * **New (`id` not in local store):** Queued to add.
       * **Unchanged (`id` matches local store and deep field comparison shows no differences):** Skipped automatically.
       * **Modified (`id` matches local store and 1+ fields differ):** Queued for interactive user conflict review.
  2. **Side-by-Side Diff Review (`ImportDiffReview.vue`):**
     * Steps sequentially through each **Modified** contact (`1 of N`).
     * **Top Header:** Contact's `displayName` (high-contrast) + combined `firstName middleName lastName` (muted subtitle) + chronological badge comparing local `updatedAt` vs. incoming `updatedAt` UUIDv7 (highlighting which version is newer).
     * **Diff Table:** Lists **only changed fields**—**Existing / Old** values in the left column, **Incoming / New** values in the right column.
     * User clicks **Accept Incoming Update** or **Keep Existing (Skip)** for each conflict.
  3. **Final Pre-Import Summary & Confirmation:**
     * Displays exact counts: *New contacts to add*, *Updates accepted*, *Updates skipped*, *Unchanged contacts*, and *New normalized tags to sync*.
     * User clicks **Confirm & Save Import** to commit all accepted records to Localbase and sync any new normalized tags into `useTagsStore`.

### 6.6 Tab 5: Settings View (`SettingsView.vue`)
1. **Language (`useI18n`):** Toggle/select between **English (`en`)** and **Tetun Dili (`tet`)**; saved to `ocm_locale`.
2. **Default Group:** Dropdown of normalized tags (plus `"None / All Contacts"`); saved to `ocm_default_group`.
3. **Default Country Code:** Dropdown of international dialing prefixes (default `+670` Timor-Leste); saved to `ocm_default_country_code`.
4. **Dynamic Single-Color Theme Picker:**
   * `<input type="color">` bound to `ocm_base_color` + light/dark fallback mode toggle (`ocm_color_mode`) when no custom color is active, plus a live mini preview card showing derived background, text, muted text, and 180° opposite accent button.
5. **Data & Reset Controls (Strictly Separated):**
   * **Reset App Settings:** Clears `ocm_*` keys from `localStorage` and resets UI theme, language, default group, and default country code to defaults. Does **not** touch IndexedDB contacts or tags.
   * **Delete All Local Data (Privacy Wipe):** High-contrast danger button requiring explicit two-step confirmation; wipes all `contacts` and `tags` from Localbase/IndexedDB as well as `sessionStorage` drafts.

---

## 7. Dynamic Single-Color Theme Math (`src/utils/colorEngine.js`) & PWA Chrome Sync
Given a base hex color `baseHex` (or fallback `#162b4c` in dark mode / `#e6eef8` in light mode when `baseHex` is unset):
1. Convert `baseHex` to RGB and calculate relative WCAG luminance $L$.
2. **`--bg-color`:** `baseHex`.
3. **`--text-color`:** `#ffffff` if $L < 0.45$, else `#0f172a` (ensuring high contrast).
4. **`--text-muted`:** Derived by mixing `70%` `--text-color` with `30%` `--bg-color`.
5. **`--surface-color` & `--border-color`:** Derived by mixing `--bg-color` with `8%` and `18%` of `--text-color` respectively so cards and dividers stand out subtly on both light and dark bases.
6. **`--accent-color`:** Convert `baseHex` to HSL $(H, S, L_{hsl})$, compute opposite hue $H_{accent} = (H + 180) \pmod{360}$, clamp saturation $S_{accent} \in [55\%, 85\%]$ and lightness $L_{accent} \in [42\%, 58\%]$ so the complementary highlight remains vibrant and legible regardless of how dark or pale the user's chosen base color is.
7. **`--accent-text`:** Automatically `#ffffff` or `#0f172a` based on `--accent-color` luminance.
8. **Runtime Browser/PWA Theme Color Sync:** `useTheme.js` updates `<meta name="theme-color" content="...">` and `document.documentElement.style.backgroundColor = baseHex` immediately on boot and whenever `baseColor` changes, while an inline pre-paint `<script>` in `index.html` reads `ocm_base_color` / `ocm_color_mode` from `localStorage` before Vue mounts so there is zero flash of unstyled/mismatched background color.

---

## 8. Phased Implementation Plan

### Phase 1: Foundation, Utilities & Storage Layer
1. Scaffold Vite + Vue 3 (plain JS) project and install dependencies: `npm install pinia localbase uuid leaflet` and `npm install -D vite-plugin-pwa`.
2. Implement `src/types/models.js`, `src/utils/uuid.js`, `src/utils/phoneFormat.js`, `src/utils/gpsLink.js`, `src/utils/colorEngine.js`, and `src/utils/contactSearch.js`.
3. Build `src/services/settingsStorage.js`, `src/services/contactStorage.js`, and `src/services/tagStorage.js`.
4. Implement `src/i18n/en.js`, `src/i18n/tet.js`, and `src/composables/useI18n.js`, `src/composables/useTheme.js`, `src/composables/useOnlineStatus.js`, and `src/composables/usePwaInstall.js`.

### Phase 2: Pinia Stores, PWA Shell & Core Navigation
1. Configure `vite-plugin-pwa` (`registerType: 'prompt'`) and static manifest/icons in `vite.config.js`, plus the pre-paint `localStorage` theme-color script in `index.html`.
2. Implement `useContactsStore.js`, `useTagsStore.js`, and `useUiStore.js` with full rollback and error-banner handling.
3. Build `App.vue`, `BottomNav.vue`, `InstallToast.vue`, `IosInstallModal.vue`, `PwaUpdateModal.vue`, and `ErrorBanner.vue` within the centered `max-width: 960px` container.

### Phase 3: Home, Detail View, Tags & Contact Form
1. Build `HomeView.vue`, `ContactQuickCard.vue`, and `ContactDetailModal.vue` (1-col mobile / 2-col desktop grid, search + tag `AND` filter, Call/SMS/WhatsApp/GPS links).
2. Build `TagsView.vue` (create, counts, jump-to-Home, rename, merge, delete with UUIDv7 `updatedAt` updates).
3. Build `ContactFormView.vue` and `MapPickerModal.vue` with `useDraftContact.js` (`sessionStorage`), country prefix dropdowns, online Leaflet + Nominatim map picker (using CSS `L.divIcon`), official tag dropdown, and repeatable emergency contacts.

### Phase 4: Import/Export Diff Pipeline, CSV Export & Settings
1. Build `src/services/jsonTransferService.js`, `src/services/csvExportService.js`, `ImportExportView.vue`, and `ImportDiffReview.vue` (shared multi-scope selector for `.json` and `.csv` exports, side-by-side changed-column diff review for `.json` imports, and final summary confirmation).
2. Build `SettingsView.vue` (language, default group, default country code, single-color theme picker, separate settings reset vs. full IndexedDB privacy wipe).
3. Verify offline precaching, Home Screen installation (iOS guide modal + general browser install toast), and the `PwaUpdateModal.vue` update flow across mobile and desktop browsers.