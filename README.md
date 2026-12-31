# Emergency Contact App

**Emergency Contact App** is a private, offline-first, mobile-responsive contact directory built with Vue 3, Vite, Pinia, and Localbase (IndexedDB). It is designed for overseers and community coordinators managing ~80–150 contacts who need instant offline access to contact details, medical/emergency notes, tag-based groups, one-tap calling/messaging, conflict-reviewed `.json` backup/merge, and selectable `.csv` export.

- **100% Local-First Privacy:** Contacts and tags are stored strictly on your device in browser **IndexedDB** (`overseer-contact-manager`). There is no backend server, cloud sync, telemetry, or analytics.
- **Crawler Directive:** `index.html` includes `<meta name="robots" content="noindex, nofollow">` (and deployments can optionally send `X-Robots-Tag: noindex, nofollow`) to discourage search indexing of the private app shell. These directives are not access control—if a deployment is hosted publicly and needs restricted access, enforce authentication at the server or host layer.
- **Offline-First PWA:** Built assets are precached with `vite-plugin-pwa` (Workbox) for offline launch/install. External map tile/search requests are online-only and not precached.
- **Online Enhancement Only:** When internet connectivity is detected (`navigator.onLine`), the contact form unlocks an interactive **Leaflet + OpenStreetMap** map picker with Nominatim search for selecting GPS coordinates. Offline mode falls back seamlessly to manual coordinate entry.
- **Bilingual UI:** Supports **English (`en`)** and **Tetun Dili (`tet`)** via a lightweight custom `useI18n` composable.
- **Guided Tutorials:** Includes a first-run welcome tour prompt and replayable guided tutorials (powered by `driver.js`) from Settings.

---

## What the App Does (With Examples)

### 1. Instant Search, Tag Filtering & Quick Actions (**Home** — `/`)
Home displays contacts sorted alphabetically in a responsive grid (1 column on mobile, 2 columns on desktop) with `AND` filtering between the search box and the tag dropdown.

- **Universal search** matches substrings across `displayName`, legal name (`firstName`, `middleName`, `lastName`), `dateOfBirth`, phone numbers, email addresses, residential `address`, `medicalNotes`, `additionalNotes`, `tags`, and nested `emergencyContacts` (including linked emergency-contact source details when available).
- **Quick Cards** show the high-contrast **Display Name**, muted combined legal name underneath, primary phone number, and one-tap **Call** (`tel:`), **SMS** (`sms:`), and **WhatsApp** (`https://wa.me/...`) buttons.
- **Contact Detail Modal** opens when clicking a card and groups information into clear sections: Identity & Tags, Location & GPS link (`geo:<lat>,<lng>?q=<lat>,<lng>` on mobile devices, Google Maps search URL on desktop), Phones/Emails, Medical & Additional Notes, and Emergency Contacts.
- **Home extras:** Empty-state guided tour shortcuts (**Tour: Add your first contact** / **Tour: Import from .json**), a clear-filters action, and a floating **Back to top** button after scrolling.

**Example:**
> Searching `"7723"` while filtering by tag `Bidau` shows only contacts tagged `bidau` that have `"7723"` in a phone number or field. Tapping **WhatsApp** on a card for a Timor-Leste number (`countryCode: "670"`, `number: "7723 4567"`) opens `https://wa.me/67077234567` directly without opening the full detail modal.

---

### 2. Normalized Tag Groups (**Tags** — `/tags`)
Tags are whitespace-trimmed and lowercased automatically (for example, `"  Bidau  "` becomes `"bidau"`, displayed in the UI as `"Bidau"`), preventing duplicate groups caused by capitalization differences.

From the **Tags** tab you can:
- Create new tags (the only place tags are created manually, aside from `.json` imports).
- View member counts per tag as well as the **Untagged** count.
- Tap any tag to jump straight to **Home** pre-filtered to that group.
- **Rename** a tag across all contacts, **Merge** one tag into another, or **Delete** a tag from all contacts without deleting the contacts themselves.

---

### 3. Add & Edit Contacts with Draft Persistence (**Add Contact** — `/add`, `/contacts/:id/edit`)
Only `displayName` is required; all other fields are optional and omitted cleanly when empty:
- **Names & DOB:** `displayName`, `firstName`, `middleName`, `lastName`, `dateOfBirth`
- **Phones & Emails:** Multiple entries per contact, each with a label (e.g., `Mobile`, `Home`, `Work`) and a dialing country code selector (defaulting to `670` for Timor-Leste, configurable in Settings; custom codes can be added)
- **Location:** Multi-line `address` and decimal `gpsCoordinates` (e.g., `"-8.556856, 125.560314"`), plus an online-only **Pick on Map** modal using Leaflet + OpenStreetMap + Nominatim search
- **Notes & Tags:** `medicalNotes`, `additionalNotes`, and multi-select tags fed from the `tags` store
- **Emergency Contacts:** Nested entries with `name`, `relationship`, `email`, and multiple phone numbers. You can link an emergency contact to an existing saved contact (`linkedContactId`) to use a live snapshot, or enter details manually.

**Example workflow (draft preservation):**
> While filling out a new contact on **Add Contact**, you realize you need a new tag such as `Santa Cruz`. You switch to the **Tags** tab, create `santa cruz`, and switch back to **Add Contact**—your unsaved form inputs, phone rows, and emergency contacts are still there because active form drafts are saved in `sessionStorage` (`ocm_contact_draft`) until you save or cancel.

---

### 4. Scoped `.json` Export & Diff-Reviewed Import (**Backups** — `/transfer`)
Share or back up contacts between devices as portable `.json` bundles (`overseer-contacts-YYYY-MM-DD.json`) without overwriting changes blindly.

- **Export Scopes (JSON and CSV):** Export **All contacts**, contacts matching **selected tags**, or **individually selected contacts**.
- **Import Conflict Review:** Imported records are matched by immutable UUIDv7 `id`:
  - **New contacts** are staged for addition.
  - **Identical contacts** are skipped automatically.
  - **Modified contacts** (same `id`, different content) open a **side-by-side diff review** comparing changed fields (`Existing` vs. `Incoming`) along with a chronological badge derived from each record's UUIDv7 `updatedAt` timestamp (`Incoming is newer`, `Existing is newer`, or `Same or unknown`). You can accept or skip each modified contact individually before confirming the final import summary.
- **Defensive JSON validation:** The importer validates schema version (`1`), bundle shape, duplicate IDs, and bounded payload size/count limits before applying changes.

**Example JSON export bundle (`schemaVersion: 1`, excerpt):**

```json
{
  "schemaVersion": 1,
  "exportedAt": "01950f8a-7c10-7000-8000-000000000001",
  "tags": ["bidau", "elderly"],
  "contacts": [
    {
      "id": "01950f8a-1234-7000-8000-000000000010",
      "updatedAt": "01950f8a-5678-7000-8000-000000000020",
      "displayName": "Maria Soares",
      "firstName": "Maria",
      "middleName": "da Costa",
      "lastName": "Soares",
      "dateOfBirth": "1984-06-12",
      "phones": [
        {
          "id": "01950f8a-1234-7000-8000-000000000011",
          "label": "Mobile",
          "countryCode": "670",
          "number": "7723 4567"
        }
      ],
      "emails": [
        {
          "id": "01950f8a-1234-7000-8000-000000000012",
          "label": "Personal",
          "address": "maria.soares@example.org"
        }
      ],
      "address": "Rua de Bidau Lecidere\nDili",
      "gpsCoordinates": "-8.556856, 125.560314",
      "medicalNotes": "Penicillin allergy; carries asthma inhaler.",
      "additionalNotes": "Prefers morning visits before 10:00.",
      "tags": ["bidau", "elderly"],
      "emergencyContacts": [
        {
          "id": "01950f8a-1234-7000-8000-000000000013",
          "linkedContactId": "",
          "name": "José Soares",
          "relationship": "Son",
          "email": "",
          "phones": [
            {
              "id": "01950f8a-1234-7000-8000-000000000014",
              "label": "Mobile",
              "countryCode": "670",
              "number": "7711 2233"
            }
          ]
        }
      ]
    }
  ]
}
```

---

### 5. Selectable `.csv` Export (**Backups** — `/transfer`)
The Backups page also includes a CSV export card (separate from JSON import/export).

- **Same scopes as JSON export:** All contacts, selected tags/groups, or selected contacts.
- **13 selectable columns:** Display Name, Full Name, Date of Birth, Phone Numbers, Email Addresses, Groups / Tags, Address, GPS Coordinates, Emergency Contacts, Medical Notes, Additional Notes, Date Created, Last Time Updated.
- **Localized labels/headers:** Column labels and CSV headers follow the active UI language (`en` / `tet`).
- **Spreadsheet-friendly output:** UTF-8 BOM + RFC 4180 escaping, no third-party CSV library. `Date Created` comes from the contact `id` UUIDv7 timestamp; `Last Time Updated` comes from `updatedAt`.

---

### 6. Language, Defaults, Theme, Tutorials & Privacy Wipe (**Settings** — `/settings`)
- **Language:** Switch live between **English (`en`)** and **Tetun Dili (`tet`)**.
- **Default Startup Group:** Choose a tag (e.g., `bidau`) to pre-filter **Home** when the app opens, or show all contacts.
- **Default Country Code:** Set the default dialing prefix for new phone inputs and WhatsApp link normalization. Preset options include `+670`, `+62`, `+61`, `+64`, `+351`, `+1`, plus support for saving custom country codes.
- **Single-Color Dynamic Theme Engine:** Pick any hex color via `<input type="color">` (or use the built-in Dark `#162b4c` / Light `#e6eef8` fallback mode). The theme engine computes WCAG-contrasting text (`--text-color`), muted text (`--text-muted`), card/border surfaces (`--surface-color`, `--border-color`), and a **180° opposite-hue** clamped accent color (`--accent-color`, `--accent-text`).
- **Guided Tutorials:** Replay guided tours (`App Overview`, `Add a Contact`, `Find & Reach Someone`, `Backup & Restore`, `Import Contacts to Start`) and re-open the first-run welcome prompt via **Show welcome again**.
- **Reset App Settings:** Clears local app settings (`localStorage` keys used by the app) without touching IndexedDB contacts or tags.
- **Delete All Local Data:** Requires typing `DELETE` to permanently wipe IndexedDB (`contacts` + `tags`) and any `sessionStorage` draft.

---

## Architecture & Storage Separation

| Storage Layer | Purpose | Persistence Scope |
| --- | --- | --- |
| **IndexedDB** (via Localbase) | `contacts` (keyed by UUIDv7 `id`) and `tags` (normalized strings) | Persistent device domain data (`src/services/contactStorage.js`, `src/services/tagStorage.js`) |
| **`localStorage`** | UI preferences and local-only flags (`ocm_locale`, `ocm_base_color`, `ocm_color_mode`, `ocm_default_group`, `ocm_default_country_code`, `ocm_custom_country_codes`, `ocm_pwa_install_dismissed`, `ocm_first_run_tour_prompt_seen`) | Persistent device settings (`src/services/settingsStorage.js`) |
| **`sessionStorage`** | Unsaved Add/Edit Contact form state (`ocm_contact_draft`) | Current browser tab session (`src/composables/useDraftContact.js`) |

Pinia Setup Stores (`useContactsStore`, `useTagsStore`, `useUiStore`) explicitly `await` Localbase storage services before mutating reactive state, rolling back and surfacing an error banner if a write fails.

Notes:
- `contacts` are stored as full normalized records (no partial nested updates). `updatedAt` is refreshed on edits and bulk tag updates.
- Emergency contacts may be linked to another saved contact (`linkedContactId`); linked snapshots are resolved/refreshed with safe fallback behavior.

---

## Tech Stack

- **Framework:** Vue 3 (`<script setup>`) + Vue Router + Vite
- **Language:** Plain JavaScript (ES2022+) with JSDoc type contracts (`src/types/models.js`)
- **State Management:** Pinia (Setup Stores)
- **Local Database:** Localbase (IndexedDB)
- **IDs & Timestamps:** UUIDv7 (`uuid`)
- **Online Map Picker:** Leaflet (`leaflet`) + OpenStreetMap tiles + Nominatim search
- **Guided Tours:** `driver.js`
- **PWA:** `vite-plugin-pwa` (Workbox)
- **Testing & Tooling:** Vitest, Vue Test Utils, Playwright, ESLint, Oxlint, Prettier

---

## Project Structure

```text
src/
├── assets/          # Base styles, layout rules, and dynamic CSS custom properties
├── components/      # BottomNav, ContactQuickCard, ContactDetailModal, MapPickerModal, ImportDiffReview,
│                    # InstallToast, IosInstallModal, PwaUpdateModal, FirstRunTourModal,
│                    # PhoneActionButtons, PhoneEntryRow, ScrollToTopButton, ErrorBanner
├── composables/     # useI18n, useTheme, useDraftContact, useOnlineStatus, usePwaInstall,
│                    # usePwaUpdate, useTutorial, useFirstRunTour
├── i18n/            # en.js and tet.js dictionaries
├── router/          # 5-tab routes (/, /tags, /add, /contacts/:id/edit, /transfer, /settings)
├── services/        # contactStorage, tagStorage, settingsStorage, jsonTransferService, csvExportService
├── stores/          # useContactsStore, useTagsStore, useUiStore
├── tutorials/       # definitions.js (guided tour steps)
├── types/           # JSDoc @typedef contracts (models.js)
├── utils/           # colorEngine, contactSearch, emergencyContactResolver, gpsLink, phoneFormat, uuid
├── views/           # HomeView, TagsView, ContactFormView, ImportExportView, SettingsView
└── __tests__/       # Vitest unit & component test suites
```

---

## Getting Started

Requires Node.js `^22.18.0` or `>=24.12.0`.

```sh
npm install
```

### Development Server

```sh
npm run dev
```

### Production Build & Preview

```sh
npm run build
npm run preview
```

### Unit & Component Tests (Vitest)

```sh
npm run test:unit
```

### End-to-End Tests (Playwright)

```sh
# Install browser binaries on first run
npx playwright install

# Run all E2E tests
npm run test:e2e
```

### Linting & Formatting

```sh
npm run lint
npm run format
```
