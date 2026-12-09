# Overseer Contact Manager

**Overseer Contact Manager** is a private, offline-first, mobile-responsive contact directory built with Vue 3, Vite, Pinia, and Localbase (IndexedDB). It is designed for overseers and community coordinators managing ~80–150 contacts who need instant offline access to contact details, medical/emergency notes, tag-based groups, one-tap calling/messaging, and conflict-reviewed `.json` backup and sharing.

- **100% Local-First Privacy:** Contacts and tags are stored strictly on your device in browser **IndexedDB** (`overseer-contact-manager`). There is no backend server, cloud sync, telemetry, or analytics.
- **Online Enhancement Only:** When internet connectivity is detected (`navigator.onLine`), the contact form unlocks an interactive **Leaflet + OpenStreetMap** map picker with Nominatim search for selecting GPS coordinates. Offline mode falls back seamlessly to manual coordinate entry.
- **Bilingual UI:** Supports **English (`en`)** and **Tetun Dili (`tet`)** via a lightweight custom `useI18n` composable.

---

## What the App Does (With Examples)

### 1. Instant Search, Tag Filtering & Quick Actions (**Home** — `/`)
Home displays contacts sorted alphabetically in a responsive grid (1 column on mobile, 2 columns on desktop) with `AND` filtering between the search box and the tag dropdown.

- **Universal search** matches substrings across `displayName`, legal name (`firstName`, `middleName`, `lastName`), phone numbers, email addresses, residential `address`, `medicalNotes`, `additionalNotes`, `tags`, and nested `emergencyContacts`.
- **Quick Cards** show the high-contrast **Display Name**, muted combined legal name underneath, primary phone number, and one-tap **Call** (`tel:`), **SMS** (`sms:`), and **WhatsApp** (`https://wa.me/...`) buttons.
- **Contact Detail Modal** opens when clicking a card and groups information into clear sections: Identity & Tags, Location & GPS link (`geo:<lat>,<lng>?q=<lat>,<lng>` on mobile devices, Google Maps search URL on desktop), Phones/Emails, Medical & Additional Notes, and Emergency Contacts.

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
- **Names:** `displayName`, `firstName`, `middleName`, `lastName`
- **Phones & Emails:** Multiple entries per contact, each with a label (e.g., `Mobile`, `Home`, `Work`) and a dialing country code selector (defaulting to `670` for Timor-Leste, configurable in Settings)
- **Location:** Multi-line `address` and decimal `gpsCoordinates` (e.g., `"-8.556856, 125.560314"`), plus an online-only **Pick on Map** modal using Leaflet + OpenStreetMap + Nominatim search
- **Notes & Tags:** `medicalNotes`, `additionalNotes`, and multi-select tags fed from the `tags` store
- **Emergency Contacts:** Nested entries with `name`, `relationship`, `email`, and multiple phone numbers

**Example workflow (draft preservation):**
> While filling out a new contact on **Add Contact**, you realize you need a new tag such as `Santa Cruz`. You switch to the **Tags** tab, create `santa cruz`, and switch back to **Add Contact**—your unsaved form inputs, phone rows, and emergency contacts are still there because active form drafts are saved in `sessionStorage` (`ocm_contact_draft`) until you save or cancel.

---

### 4. Scoped `.json` Export & Diff-Reviewed Import (**Import / Export** — `/transfer`)
Share or back up contacts between devices as portable `.json` bundles (`overseer-contacts-YYYY-MM-DD.json`) without overwriting changes blindly.

- **Export Scopes:** Export **All contacts**, contacts matching **selected tags**, or **individually selected contacts**.
- **Import Conflict Review:** Imported records are matched by immutable UUIDv7 `id`:
  - **New contacts** are staged for addition.
  - **Identical contacts** are skipped automatically.
  - **Modified contacts** (same `id`, different content) open a **side-by-side diff review** comparing changed fields (`Existing` vs. `Incoming`) along with a chronological badge derived from each record's UUIDv7 `updatedAt` timestamp (`Incoming is newer`, `Existing is newer`, or `Same or unknown`). You can accept or skip each modified contact individually before confirming the final import summary.

**Example JSON export bundle (`schemaVersion: 1`):**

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

### 5. Language, Defaults, Single-Color Theme & Privacy Wipe (**Settings** — `/settings`)
- **Language:** Switch live between **English (`en`)** and **Tetun Dili (`tet`)**.
- **Default Startup Group:** Choose a tag (e.g., `bidau`) to pre-filter **Home** when the app opens, or show all contacts.
- **Default Country Code:** Set the default dialing prefix (e.g., `+670`, `+62`, `+61`, `+64`, `+351`, `+1`) for new phone inputs and WhatsApp link normalization.
- **Single-Color Dynamic Theme Engine:** Pick any hex color via `<input type="color">` (or use the built-in Dark `#162b4c` / Light `#e6eef8` fallback mode). The theme engine computes WCAG-contrasting text (`--text-color`), muted text (`--text-muted`), card/border surfaces (`--surface-color`, `--border-color`), and a **180° opposite-hue** clamped accent color (`--accent-color`, `--accent-text`).
- **Reset App Settings:** Clears `localStorage` preferences without touching IndexedDB contacts or tags.
- **Delete All Local Data:** Requires typing `DELETE` to permanently wipe IndexedDB (`contacts` + `tags`) and any `sessionStorage` draft.

---

## Architecture & Storage Separation

| Storage Layer | Purpose | Persistence Scope |
| --- | --- | --- |
| **IndexedDB** (via Localbase) | `contacts` (keyed by UUIDv7 `id`) and `tags` (normalized strings) | Persistent device domain data (`src/services/contactStorage.js`, `src/services/tagStorage.js`) |
| **`localStorage`** | UI preferences (`ocm_locale`, `ocm_base_color`, `ocm_color_mode`, `ocm_default_group`, `ocm_default_country_code`) | Persistent device settings (`src/services/settingsStorage.js`) |
| **`sessionStorage`** | Unsaved Add/Edit Contact form state (`ocm_contact_draft`) | Current browser tab session (`src/composables/useDraftContact.js`) |

Pinia Setup Stores (`useContactsStore`, `useTagsStore`, `useUiStore`) explicitly `await` Localbase storage services before mutating reactive state, rolling back and surfacing an error banner if a write fails.

---

## Tech Stack

- **Framework:** Vue 3 (`<script setup>`) + Vue Router + Vite
- **Language:** Plain JavaScript (ES2022+) with JSDoc type contracts (`src/types/models.js`)
- **State Management:** Pinia (Setup Stores)
- **Local Database:** Localbase (IndexedDB)
- **IDs & Timestamps:** UUIDv7 (`uuid`)
- **Online Map Picker:** Leaflet (`leaflet`) + OpenStreetMap tiles + Nominatim search
- **Testing & Tooling:** Vitest, Vue Test Utils, Playwright, ESLint, Oxlint, Prettier

---

## Project Structure

```text
src/
├── assets/          # Base styles, layout rules, and dynamic CSS custom properties
├── components/      # BottomNav, ContactQuickCard, ContactDetailModal, MapPickerModal, ImportDiffReview, etc.
├── composables/     # useI18n, useTheme, useDraftContact, useOnlineStatus
├── i18n/            # en.js and tet.js dictionaries
├── router/          # 5-tab routes (/, /tags, /add, /contacts/:id/edit, /transfer, /settings)
├── services/        # contactStorage, tagStorage, settingsStorage, jsonTransferService
├── stores/          # useContactsStore, useTagsStore, useUiStore
├── types/           # JSDoc @typedef contracts (models.js)
├── utils/           # colorEngine, contactSearch, gpsLink, phoneFormat, uuid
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
