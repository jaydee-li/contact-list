# PROJECT_SPEC.md — Overseer Contact Manager

## 1. Executive Summary
**Overseer Contact Manager** is an offline-first, mobile-responsive Progressive Web Application (PWA) built with **Vue 3**, **Vite**, **Pinia**, **Localbase** (IndexedDB), **Leaflet**, and **Plain JavaScript + JSDoc**. Designed specifically for field overseers managing ~80–150 contacts in environments with intermittent or zero connectivity, it provides fast universal search, strict tag-based grouping (e.g., `"bidau"`), immediate medical and emergency contact access, one-tap communication actions (Call, SMS, WhatsApp, Email, GPS Map), an online map picker with offline coordinate entry fallback, bilingual UI support (**English** and **Tetun Dili**), a single-color dynamic theme generator, and interactive `.json` import/export with field-level conflict resolution.

---

## 2. Core System Requirements

### 2.1 Functional Requirements
1. **100% Local & Offline Operation:** All contact and tag records are persisted locally in IndexedDB via Localbase. No external backend or cloud database is used.
2. **Universal Search + Tag Filtering (`AND` Logic):** Real-time filtering across display names, legal names, phone numbers, emails, notes, emergency contacts, and tags, combined via `AND` logic with an active tag dropdown filter.
3. **Structured Tag Management:** Dedicated `tags` collection storing normalized tag keys (trimmed, case-normalized). New tags are created exclusively in the **Tags** tab (or synced on `.json` import), while Add/Edit forms pick tags from an official dropdown.
4. **Session Draft Preservation:** In-progress Add/Edit contact forms are saved in `sessionStorage` across tab switches so users can jump to **Tags** to create a tag without losing form progress.
5. **Hybrid GPS Input (Online Map Picker + Offline Coordinate Entry):** Latitude and longitude can always be entered or pasted manually offline; when online (`navigator.onLine`), an optional **Pick on Map** modal opens an interactive **Leaflet + OpenStreetMap** map with Nominatim place search to drop/drag a pin and output standard `gpsCoordinates`.
6. **Interactive `.json` Export & Import Merge:** Multi-scope export (all, selected tags, or selected contacts) and multi-step import featuring side-by-side field diff review for modified records (using `updatedAt` UUIDv7 timestamps) followed by a final summary confirmation screen.
7. **Bilingual UI (`useI18n`):** Custom lightweight Vue 3 composable supporting **English (`en`, default)** and **Tetun Dili (`tet`)**.
8. **Single-Color Dynamic Theme Engine:** Derives the entire UI color palette (background, high-contrast text, muted text, card surfaces, borders, and 180° opposite-hue accent color with clamped saturation/lightness) from a single `<input type="color">` value.

### 2.2 Non-Functional Requirements
* **Performance:** Instantaneous client-side search and rendering for 150+ contacts (< 16ms filter response).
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

## 5. Detailed View & Feature Specifications

### 5.1 Navigation Shell & Responsive Grid
* **Constrained Responsive Container:** Both `<main>` and `<BottomNav>` are wrapped in `.app-container { max-width: 960px; margin: 0 auto; }`.
* **5-Tab Bottom Navigation Bar:**
  1. **Home** (`home`)
  2. **Tags** (`tags`)
  3. **Add Contact** (`add`) — Center primary action slot
  4. **Import / Export** (`transfer`)
  5. **Settings** (`settings`)

### 5.2 Tab 1: Home View (`HomeView.vue`) & Contact Detail (`ContactDetailModal.vue`)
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

### 5.3 Tab 2: Tags Management View (`TagsView.vue`)
* **Create New Tag:** Input field + **Add Tag** button; normalizes input (`trim().toLowerCase()`), prevents duplicates, and persists to `useTagsStore` / Localbase.
* **Tag Directory List:**
  * Displays each normalized tag with its member count (e.g., `Bidau (34)`) plus an **Untagged** summary row.
  * **Tap Tag Row:** Calls `useUiStore().jumpToHomeWithTag(tag)` to switch immediately to **Home** filtered by that tag.
  * **Rename Action:** Prompts for new tag name, normalizes it, updates `tags` store and all matching contacts (refreshing `updatedAt` UUIDv7 on modified contacts).
  * **Merge Action:** Allows selecting a target existing tag to merge into; deduplicates `tags` on affected contacts, removes source tag, and refreshes `updatedAt` UUIDv7 on modified contacts.
  * **Delete Tag Action:** Prompts confirmation showing how many contacts will have the tag removed; strips tag from contacts (updating their `updatedAt` UUIDv7) and removes tag from `tags` store without deleting any contacts.

### 5.4 Tab 3: Add / Edit Contact View (`ContactFormView.vue`) & Map Picker (`MapPickerModal.vue`)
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

### 5.5 Tab 4: Import / Export View (`ImportExportView.vue`)
* **Export Section:**
  * Mode selector:
    1. **All Contacts** (exports entire `contacts` and `tags` collections).
    2. **By Tag / Group** (multi-select checkboxes of tags; exports contacts matching at least one selected tag + relevant tags).
    3. **Specific Contacts** (searchable checklist of individual contacts).
  * Downloads `overseer-contacts-YYYY-MM-DD.json` formatted as `JsonExportBundle`.
* **Import Section (3-Stage Interactive Pipeline):**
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

### 5.6 Tab 5: Settings View (`SettingsView.vue`)
1. **Language (`useI18n`):** Toggle/select between **English (`en`)** and **Tetun Dili (`tet`)**; saved to `ocm_locale`.
2. **Default Group:** Dropdown of normalized tags (plus `"None / All Contacts"`); saved to `ocm_default_group`.
3. **Default Country Code:** Dropdown of international dialing prefixes (default `+670` Timor-Leste); saved to `ocm_default_country_code`.
4. **Dynamic Single-Color Theme Picker:**
   * `<input type="color">` bound to `ocm_base_color` + light/dark fallback mode toggle (`ocm_color_mode`) when no custom color is active, plus a live mini preview card showing derived background, text, muted text, and 180° opposite accent button.
5. **Data & Reset Controls (Strictly Separated):**
   * **Reset App Settings:** Clears `ocm_*` keys from `localStorage` and resets UI theme, language, default group, and default country code to defaults. Does **not** touch IndexedDB contacts or tags.
   * **Delete All Local Data (Privacy Wipe):** High-contrast danger button requiring explicit two-step confirmation; wipes all `contacts` and `tags` from Localbase/IndexedDB as well as `sessionStorage` drafts.

---

## 6. Dynamic Single-Color Theme Math (`src/utils/colorEngine.js`)
Given a base hex color `baseHex` (or fallback `#162b4c` in dark mode / `#e6eef8` in light mode when `baseHex` is unset):
1. Convert `baseHex` to RGB and calculate relative WCAG luminance $L$.
2. **`--bg-color`:** `baseHex`.
3. **`--text-color`:** `#ffffff` if $L < 0.45$, else `#0f172a` (ensuring high contrast).
4. **`--text-muted`:** Derived by mixing `70%` `--text-color` with `30%` `--bg-color`.
5. **`--surface-color` & `--border-color`:** Derived by mixing `--bg-color` with `8%` and `18%` of `--text-color` respectively so cards and dividers stand out subtly on both light and dark bases.
6. **`--accent-color`:** Convert `baseHex` to HSL $(H, S, L_{hsl})$, compute opposite hue $H_{accent} = (H + 180) \pmod{360}$, clamp saturation $S_{accent} \in [55\%, 85\%]$ and lightness $L_{accent} \in [42\%, 58\%]$ so the complementary highlight remains vibrant and legible regardless of how dark or pale the user's chosen base color is.
7. **`--accent-text`:** Automatically `#ffffff` or `#0f172a` based on `--accent-color` luminance.

---

## 7. Phased Implementation Plan

### Phase 1: Foundation, Utilities & Storage Layer
1. Scaffold Vite + Vue 3 (plain JS) project and install dependencies: `npm install pinia localbase uuid leaflet`.
2. Implement `src/types/models.js`, `src/utils/uuid.js`, `src/utils/phoneFormat.js`, `src/utils/gpsLink.js`, `src/utils/colorEngine.js`, and `src/utils/contactSearch.js`.
3. Build `src/services/settingsStorage.js`, `src/services/contactStorage.js`, and `src/services/tagStorage.js`.
4. Implement `src/i18n/en.js`, `src/i18n/tet.js`, and `src/composables/useI18n.js`, `src/composables/useTheme.js`, and `src/composables/useOnlineStatus.js`.

### Phase 2: Pinia Stores & Core Navigation Shell
1. Implement `useContactsStore.js`, `useTagsStore.js`, and `useUiStore.js` with full rollback and error-banner handling.
2. Build `App.vue`, `BottomNav.vue`, and `ErrorBanner.vue` within the centered `max-width: 960px` container.

### Phase 3: Home, Detail View, Tags & Contact Form
1. Build `HomeView.vue`, `ContactQuickCard.vue`, and `ContactDetailModal.vue` (1-col mobile / 2-col desktop grid, search + tag `AND` filter, Call/SMS/WhatsApp/GPS links).
2. Build `TagsView.vue` (create, counts, jump-to-Home, rename, merge, delete with UUIDv7 `updatedAt` updates).
3. Build `ContactFormView.vue` and `MapPickerModal.vue` with `useDraftContact.js` (`sessionStorage`), country prefix dropdowns, online Leaflet + Nominatim map picker (using CSS `L.divIcon`), official tag dropdown, and repeatable emergency contacts.

### Phase 4: Import/Export Diff Pipeline & Settings
1. Build `src/services/jsonTransferService.js`, `ImportExportView.vue`, and `ImportDiffReview.vue` (multi-scope export, side-by-side changed-column diff review, and final summary confirmation).
2. Build `SettingsView.vue` (language, default group, default country code, single-color theme picker, separate settings reset vs. full IndexedDB privacy wipe).
3. Configure Vite PWA manifest/service worker for reliable offline caching on mobile and desktop browsers.