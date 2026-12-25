# Future Implementation Plan: Link Existing Contacts as Emergency Contacts

**Status:** Implemented (code complete; tests/build not executed in this session due shell policy)  
**Created:** 2026-12-21  
**Project:** Emergency Contact App (`contact-list`)  
**Current phase:** Phase 7 complete (tests/edge-case hardening added). Next up: none (run verification in shell-enabled session).

This plan is for implementation tracking. Implement phases only when explicitly requested.

---

## Goal

Allow a user adding/editing an emergency contact in `ContactFormView.vue` to search and select an **existing contact already stored in the local database**, then keep that emergency contact information synchronized when the selected source contact is updated.

Example:

- Person A exists as a contact.
- Person B uses Person A as an emergency contact.
- Person C also uses Person A as an emergency contact.
- Person A updates their phone number.
- The linked emergency contact entries on Person B and Person C update automatically.

---

## Updated Scope

### In scope

- Search/select only **existing top-level contacts** from `contactsStore.contacts`.
- Link an emergency contact entry to a selected contact via `linkedContactId`.
- Auto-refresh linked emergency contact snapshots when the source contact is updated.
- Silently convert linked entries to manual when the source contact is deleted.
- Keep search, detail display, CSV export, JSON export/import, and drafts consistent with linked data.
- Preserve manual emergency contacts for people not stored as contacts.

### Explicitly out of scope

- Searching/selection of people who exist only as another contact's emergency contact.
- New embedded “emergency-only source” reference types.
- Cloud sync, external APIs, or new npm packages.
- Any automatic service worker cleaning.

---

## Confirmed Design Decisions

1. **Linked emergency contact behavior**
   - When an emergency contact is linked to an existing contact:
     - `relationship` remains editable because it is specific to the referencing person.
     - `name`, `email`, and `phones` come from the linked source contact.
     - The form should make those fields read-only/disabled or display them as managed values.
     - Emergency phone add/remove controls should be hidden or disabled for linked entries.

2. **Source contact deletion**
   - If a linked source contact is deleted:
     - Silently convert affected emergency entries to manual.
     - Keep the existing snapshot fields (`name`, `email`, `phones`).
     - Clear `linkedContactId`.
     - Bump affected contacts' `updatedAt`.
     - Do not show a blocking confirmation or warning prompt.

3. **JSON export/import**
   - Keep `linkedContactId` in exported JSON.
   - Keep snapshot fields in exported JSON.
   - Old records/imports without `linkedContactId` normalize safely to manual (`''`).
   - Imported references to missing contacts should fall back to snapshot data and not crash.

4. **Search**
   - Main contact search should match the **current linked contact info**, not just the snapshot.
   - Searching a contact's current phone/name should match records that reference them as a linked emergency contact.

---

## Data Model Changes

### `src/types/models.js`

Extend `EmergencyContact`:

```js
/**
 * @typedef {Object} EmergencyContact
 * @property {string} id - Permanent UUIDv7 identifier
 * @property {string} linkedContactId - Source contact ID, or '' for manual entries
 * @property {string} name - Snapshot/fallback display name
 * @property {string} relationship - Relationship to the primary contact
 * @property {string} email - Snapshot/fallback email
 * @property {PhoneEntry[]} phones - Snapshot/fallback phone entries
 */
```

`Contact.emergencyContacts` remains `EmergencyContact[]`.

### Backward compatibility

- Missing `linkedContactId` normalizes to `''`.
- Existing manual emergency contacts remain manual.
- Existing snapshots remain valid fallback/display data.
- Keep `JsonExportBundle.schemaVersion` compatible. Treat `linkedContactId` as an optional backward-compatible field. If strict schema versioning is later adopted, importer must accept both old and new versions.

---

## Architecture Constraints

Follow the project rules in `AGENTS.md`:

- Plain JavaScript + JSDoc only. No TypeScript.
- No new npm packages.
- Local-first only. No cloud/backend calls.
- Only storage services instantiate/call Localbase.
- Pinia setup stores only.
- Explicit storage synchronization with rollback on failure.
- No automatic service worker cleaning.
- Localized UI through `src/i18n/en.js` and `src/i18n/tet.js`.
- JSON backups remain lightweight: no image attachments.
- CSV remains zero-dependency with UTF-8 BOM + RFC 4180 escaping.

---

## File-by-File Implementation Plan

### 1. Storage/model normalization

**Files**

- `src/types/models.js`
- `src/services/contactStorage.js`
- `src/composables/useDraftContact.js`

**Changes**

- Add `linkedContactId` to the JSDoc `EmergencyContact` typedef.
- Update `cloneEmergencyContact()` in `contactStorage.js`:
  - normalize `linkedContactId` as `String(ec?.linkedContactId ?? '')`
- Update `createEmptyEmergencyContact()` in `useDraftContact.js`:
  - include `linkedContactId: ''`
- Ensure `normalizeContactRecord()` preserves the field through all storage/load/draft paths.

---

### 2. Create resolver utility

**New file**

- `src/utils/emergencyContactResolver.js`

**Purpose**

Provide pure helpers that resolve an emergency contact entry using the current linked source contact, with snapshot fallback.

**Suggested helpers**

- `buildContactsById(contacts)`
  - Returns `Map<string, Contact>`.
- `resolveEmergencyContact(ec, contactsById)`
  - Returns a plain object with resolved display fields.
  - If `linkedContactId` exists and source contact exists:
    - name from source `displayName`, fallback to legal name
    - email from source contact's first valid email
    - phones from source contact's current phones
    - relationship from the emergency contact entry
    - `isLinked: true`
  - If linked source is missing:
    - use snapshot fields
    - `isLinked: true`, `linkMissing: true`
  - If manual:
    - use snapshot fields
    - `isLinked: false`
- `resolveEmergencyContacts(emergencyContacts, contactsById)`
  - Maps a list through `resolveEmergencyContact()`.

**Important**

The resolver should be pure. It must not mutate stored records during rendering.

---

### 3. Form UI: existing-contact picker

**Files**

- `src/views/ContactFormView.vue`
- `src/i18n/en.js`
- `src/i18n/tet.js`
- Optional: existing shared CSS under `src/assets/`

**Changes**

#### Load contacts

- Ensure contacts are loaded in both create and edit modes.
- Edit mode already loads contacts in `initFormState()`.
- Create mode must also call `contactsStore.loadContacts()` before the picker is usable.

#### Picker behavior

In each emergency-contact card, add:

- A local search input: “Link existing contact”.
- A filtered results list from `contactsStore.contacts` only.
- Exclude the current contact being edited (`props.id`) to prevent self-linking.
- Candidate matching should use source-contact fields only:
  - `displayName`
  - `firstName`, `middleName`, `lastName`
  - phones
  - emails
  - optionally tags
- Do not use `matchesSearchQuery()` directly for candidates because it also searches nested emergency contacts; that could make Person A appear because of a non-contact emergency entry, which is out of scope.
- Show:
  - “No matches” when query has no results.
  - “No contacts available” when there are no eligible contacts.

#### On selecting a source contact

Set on the emergency contact entry:

- `linkedContactId = sourceContact.id`
- Snapshot fields refreshed from source:
  - `name = sourceContact.displayName` or formatted legal name fallback
  - `email = first valid email address` or `''`
  - `phones = cloned phone entries with fresh phone entry IDs`
- Keep `relationship` unchanged.

#### Linked entry display/edit rules

When `ec.linkedContactId` is non-empty:

- Show a “Linked to <contact name>” indicator.
- Keep `relationship` editable.
- Make `name`, `email`, and phone rows read-only/disabled or replace them with read-only display.
- Hide/disable emergency phone add/remove controls.
- Show helper text explaining details are managed from the linked contact.

#### Unlink

- Add an “Unlink” action.
- Clear `linkedContactId` only.
- Keep copied snapshot fields, converting the entry to a normal manual editable emergency contact.
- No data loss.

#### Manual entries

Manual emergency contact behavior remains unchanged:

- User can type name/relationship/email.
- User can add/remove phone rows.
- `linkedContactId` stays `''`.

#### Save payload

In `buildSavePayload()`:

- Preserve `linkedContactId`.
- For linked entries, refresh snapshot fields from the latest source contact in `contactsStore` at save time.
- For manual entries, preserve existing trimming/cleanup behavior.
- If linked source no longer exists at save time, silently convert to manual by clearing `linkedContactId` and keeping snapshot values.

---

### 4. Store propagation and delete behavior

**File**

- `src/stores/useContactsStore.js`

**Pattern**

Use the existing setup-store pattern:

- snapshot state before writes
- persist explicitly through storage services
- update reactive state only after persistence succeeds
- rollback state and show error banner on failure

#### Add reusable internal helpers

Suggested internal store helpers:

- `findContactsReferencing(contacts, sourceContactId)`
  - Returns contacts with any emergency contact where `linkedContactId === sourceContactId`.
- `refreshLinkedSnapshotsOnTargets(targets, sourceContact)`
  - Returns cloned target contacts with linked emergency snapshots refreshed and `updatedAt` regenerated.
- `convertBrokenLinksToManual(targets, sourceContact)`
  - Returns cloned target contacts with:
    - snapshot refreshed from source as final known values
    - `linkedContactId = ''`
    - `updatedAt` regenerated
- `persistAndReplaceContacts(updatedContacts, previousState)`
  - Uses `saveContactsBulk()`
  - Replaces reactive state entries by ID
  - Handles rollback/storage restore on failure where needed

#### `updateContact(contact)`

Current behavior:

- Normalize with fresh `updatedAt`.
- Save source contact.
- Replace/add in reactive state.

Add:

1. Before replacing state, compute affected contacts from current `contacts.value`.
2. Save the source contact.
3. Refresh affected linked emergency snapshots from the saved source.
4. Persist affected contacts via `saveContactsBulk()`.
5. Replace source and affected contacts in reactive state.
6. On failure:
   - restore previous reactive state
   - attempt to restore any partially persisted affected records from the pre-write snapshot
   - show error banner via `useUiStore().showError(...)`

Skip self-links defensively even though the form prevents them.

#### `deleteContact(id)`

Current behavior:

- Delete from Localbase.
- Remove from reactive state.

Add:

1. Find the source contact before deletion.
2. Find contacts referencing it.
3. Convert those linked emergency entries to manual snapshots.
4. Persist affected contacts.
5. Delete source contact.
6. Remove source from reactive state and replace affected contacts.
7. On failure:
   - restore previous reactive state
   - attempt storage rollback as appropriate
   - show error banner

No prompt is shown for this conversion.

#### `importMergedContacts(contactsToUpsert)`

Current behavior:

- Bulk-save accepted imports.
- Merge into reactive state.

Add:

1. After merged state is known, run a link-sync pass.
2. Refresh linked snapshots where the imported/upserted source contact exists.
3. Persist any refreshed affected contacts.
4. Keep imported `linkedContactId` values.
5. Do not clear links just because a source is missing in a partial import; resolver fallback handles this.

#### `applyBulkTagUpdate(updatedContacts)`

No changes needed for link snapshots. Tags do not affect emergency contact name/email/phones.

---

### 5. Detail modal display

**File**

- `src/components/ContactDetailModal.vue`

**Changes**

- Build `contactsById` from `contactsStore.contacts`.
- Map `props.contact.emergencyContacts` through `resolveEmergencyContacts()`.
- Display:
  - resolved name
  - resolved relationship
  - resolved email
  - resolved phones
- Preserve current phone action buttons using resolved phone entries.
- If a linked source is missing, display snapshot data without crashing.

---

### 6. Search behavior

**Files**

- `src/utils/contactSearch.js`
- `src/views/HomeView.vue`
- Existing search tests

**Requirement**

Main contact search must match current linked source info.

**Suggested API approach**

Keep existing APIs backward compatible by adding optional context:

```js
matchesSearchQuery(contact, rawQuery, options = {})
filterContacts(contacts, searchQuery = '', selectedTag = '', options = {})
```

Where `options.contactsById` is a `Map<string, Contact>`.

Behavior:

- Existing top-level fields continue to match as today.
- For each emergency contact:
  - resolve it with `options.contactsById`
  - match against resolved `name`, `email`, and phone number fields
  - also retain matching against stored snapshot as fallback
- If no `contactsById` is supplied:
  - use current snapshot behavior only

**HomeView**

- Pass a `contactsById` map built from `contactsStore.contacts` into `filterContacts()`.

---

### 7. CSV export

**Files**

- `src/services/csvExportService.js`
- `ImportExportView.vue` if export call signatures need updating
- CSV export tests

**Changes**

- Extend `getContactCsvValue()` and `buildContactsCsv()` with optional `contactsById`.
- For `emergencyContacts`, resolve each entry before formatting.
- Keep current output format:
  - full values, no truncation
  - relationship retained
  - email and phones from linked source when available
  - snapshot fallback when link is missing/manual
- Maintain UTF-8 BOM + RFC 4180 escaping.

---

### 8. JSON export/import and diffing

**Files**

- `src/services/jsonTransferService.js`
- `src/services/contactStorage.js`
- JSON transfer tests

**Changes**

- `normalizeContactRecord()` keeps `linkedContactId`.
- Export naturally includes it through normalized contacts.
- Import validation should not reject records missing `linkedContactId`.
- Diffing:
  - Add `linkedContactId` to canonicalized emergency contact comparison.
  - Link changes should produce an `emergencyContacts` diff.
  - Ignore entry ID noise as currently done.
  - Include snapshot content so refresh differences are visible.
- Diff display:
  - Show emergency contacts with relationship and resolved/current values when possible.
  - If link target is missing, show snapshot values safely.
  - Optionally include “Linked to <name>” context.

---

### 9. i18n

**Files**

- `src/i18n/en.js`
- `src/i18n/tet.js`

Add keys under `contactForm` or a suitable nested section for:

- link existing contact label
- search placeholder
- linked-to badge/text
- unlink button
- read-only managed-details hint
- no matching contacts
- no contacts available

Add any detail-modal/helper text keys if needed.

---

## Tests

### Existing test files likely affected

- `src/__tests__/ContactFormView.spec.js`
- `src/__tests__/HomeView.spec.js`
- `src/__tests__/contactSearch.spec.js`
- `src/__tests__/csvExportService.spec.js`
- `src/__tests__/jsonTransferService.spec.js`
- Store tests if already present; otherwise add focused tests for `useContactsStore`.

### Required test cases

#### Form

- Can search and select an existing contact as an emergency contact.
- Selected source populates snapshot name/email/phones.
- Relationship remains editable.
- Linked mode disables/read-only name/email/phones.
- Unlink clears `linkedContactId` and leaves snapshot editable.
- Current contact is not offered as a candidate during edit.
- Manual emergency contacts still work.

#### Store

- Updating source contact refreshes linked emergency snapshots on all referencing contacts.
- Affected contacts receive new `updatedAt`.
- Deleting source contact silently converts references to manual.
- Snapshot data is retained after delete.
- Import merge refreshes linked snapshots when source data changes.
- Storage failure rolls back reactive state and surfaces an error.

#### Search

- Query matches linked source's current phone/name.
- Query still matches manual emergency snapshot data.
- Missing linked source does not crash.

#### CSV

- Linked emergency contacts export current source details.
- Manual emergency contacts export snapshot data.
- CSV still has BOM/RFC 4180 formatting and localized headers.

#### JSON transfer

- `linkedContactId` round-trips through export/import.
- Old records without `linkedContactId` import cleanly.
- Diff detects changes to link target.
- Missing link target falls back to snapshot.

---

## Edge Cases

- Self-link prevention in edit mode.
- Malformed imported self-links should be skipped/cleared defensively.
- Source contact has no email or phone.
- Multiple contacts reference the same source contact.
- Source contact is updated while a draft form is open; save should use latest store data.
- Source contact is deleted while a draft form is open; save should silently convert that entry to manual.
- Linked source exists in snapshot but not in current database; display/search/export use snapshot fallback.
- Phone entries copied into snapshots must get fresh IDs to avoid duplicate-entry ID collisions.
- JSON backup portability: snapshot data must remain useful even if linked source is absent.
- Keep backups lightweight: no images or binary attachments.

---

## Acceptance Criteria

The feature is complete when:

1. A user can search existing contacts from an emergency-contact card.
2. Selecting a contact creates a linked emergency contact.
3. Linked entries show current source data and only allow relationship editing.
4. Unlink converts the entry to manual without losing data.
5. Updating a source contact updates all linked emergency copies.
6. Deleting a source contact silently converts all references to manual.
7. Home search matches current linked source details.
8. Contact detail modal shows current linked source details.
9. CSV exports current linked source details.
10. JSON export/import preserves links and snapshots and remains backward compatible.
11. All relevant tests pass and new tests cover the behaviors above.

---

## Estimated Effort

- **Effort:** approximately 0.5–1.5 development days including tests.
- **Risk:** Medium.
- **Main risk areas:** store propagation/rollback, search resolver plumbing, and JSON diff compatibility.

---

## Implementation Starting Point

When implementation begins, start in this order:

1. `src/types/models.js`
2. `src/services/contactStorage.js`
3. `src/composables/useDraftContact.js`
4. `src/utils/emergencyContactResolver.js`
5. `src/views/ContactFormView.vue`
6. `src/stores/useContactsStore.js`
7. `src/components/ContactDetailModal.vue`
8. `src/utils/contactSearch.js` and `HomeView.vue`
9. `src/services/csvExportService.js`
10. `src/services/jsonTransferService.js`
11. i18n files
12. tests

---

## Implementation Phases / To-Do

**Current status:** Phase 4 complete (store propagation/delete conversion/import link-sync + rollback). Next: **Phase 5**.

- [x] **Phase 0 — Planning & design decisions**
  - Scope, data shape, delete/import behavior, and acceptance criteria captured in this plan.
  - _Boundary:_ No code changes; app unchanged.

- [x] **Phase 1 — Data contract & normalization foundation**
  - **Files:** `src/types/models.js`, `src/services/contactStorage.js`, `src/composables/useDraftContact.js`
  - Add `EmergencyContact.linkedContactId` (JSDoc) and normalize missing values to `''`; include `linkedContactId: ''` in new draft emergency contacts.
  - _Exit boundary:_ No visible behavior change. Existing contacts/drafts load/save normally; old records normalize safely. **App runs.**
  - _Completion note (2026-12-25):_ Added `linkedContactId` to `EmergencyContact` JSDoc; normalized it in `cloneEmergencyContact()` (`String(ec?.linkedContactId ?? '')`); added `linkedContactId: ''` to `createEmptyEmergencyContact()`. Draft load/save and storage normalization preserve it via existing `normalizeContactRecord()` paths. Phase-end to-do updated.

- [x] **Phase 2 — Pure resolver utility**
  - **Files:** `src/utils/emergencyContactResolver.js` (new)
  - Add pure helpers: `buildContactsById`, `resolveEmergencyContact`, `resolveEmergencyContacts` (linked -> source, missing-link -> snapshot fallback, manual -> snapshot; no mutation).
  - _Exit boundary:_ Utility is isolated/testable and not wired in yet. **App runs unchanged.**
  - _Completion note (2026-12-25):_ Added `src/utils/emergencyContactResolver.js` (pure, no wiring). API: `buildContactsById(contacts)` -> `Map<string, Contact>`; `resolveEmergencyContact(emergencyContact, contactsById)` -> resolved plain object (`{ id, linkedContactId, name, relationship, email, phones, isLinked, linkMissing? }`); `resolveEmergencyContacts(emergencyContacts, contactsById)` -> resolved array. Linked entries resolve from source contact (`displayName` fallback to legal name, first valid email, cloned current phones) with `isLinked: true`; missing links fall back to snapshot with `isLinked: true, linkMissing: true`; manual entries fall back to snapshot with `isLinked: false`. No inputs mutated, no existing modules wired. Phase-end to-do updated.

- [x] **Phase 3 — Contact form link/unlink UI + i18n**
  - **Files:** `src/views/ContactFormView.vue`, `src/i18n/en.js`, `src/i18n/tet.js` (scoped CSS in form component)
  - Add existing-contact picker (top-level contacts only), linked/read-only managed fields, editable relationship, unlink action, self-link exclusion, no-match/empty states; save-time snapshot refresh / missing-source-to-manual fallback.
  - _Exit boundary:_ Users can link/unlink/save emergency contacts; manual entries still work. **App runs.** Cross-contact auto-sync waits for Phase 4.
  - _Completion note (2026-12-25):_ Updated `ContactFormView.vue` to load contacts in create mode too; added per-emergency-entry link search state (`emergencyLinkQueries`) synced on init/add/remove; candidate list filters top-level `contactsStore.contacts` only (excludes current `props.id`), matches display/legal name, phones, emails, and tags (no `matchesSearchQuery()` nested-emergency matching). Selecting a candidate sets `linkedContactId`, snapshots `name` (display/legal fallback), first valid email, and clones source phones with fresh phone-entry IDs; relationship stays editable. Linked entries show "Linked to..." badge, unlink action, and managed-details hint; name/email/phones become read-only/managed display and phone add/remove controls are hidden. Unlink clears only `linkedContactId` and keeps snapshot values editable (ensures one phone row). `buildSavePayload()` preserves/normalizes `linkedContactId`, refreshes linked snapshots from latest store source at save time, and silently converts missing/self links to manual (clears `linkedContactId`, keeps trimmed snapshot). Added i18n keys in both locales: `contactForm.linkExistingLabel`, `linkExistingPlaceholder`, `linkedToLabel`, `unlinkButton`, `linkedManagedHint`, `linkNoMatches`, `linkNoContacts`. Added small scoped styles in `ContactFormView.vue` for link results/badge/read-only phone rows. Manual emergency contact flow unchanged. Build/tests not run here because shell commands are blocked by policy in this session; next is Phase 4 store propagation/delete/import-sync.

- [x] **Phase 4 — Store propagation, delete conversion & rollback**
  - **Files:** `src/stores/useContactsStore.js` (storage service not changed; no Localbase in store)
  - On source update: refresh linked snapshots on referencing contacts and bump their `updatedAt`. On source delete: silently convert references to manual (keep snapshot, clear `linkedContactId`, bump `updatedAt`). On import merge: run link-sync pass. Keep snapshot/rollback/error-banner behavior.
  - _Exit boundary:_ Link data stays consistent across edit/delete/import flows. **App runs.**
  - _Completion note (2026-12-25):_ Updated `useContactsStore.js` with pure-ish internal helpers for link sync (`findContactsReferencing`, `snapshotFromSourceContact`, `clonePhoneEntriesWithFreshIds`, `phonesEqualByValue`, `refreshLinkedSnapshotsOnTargets`, `refreshOutgoingLinkedSnapshots`, `convertBrokenLinksToManual`, `attemptRestoreContacts`). `updateContact()` now saves source, finds referencing contacts from pre-write snapshot, refreshes linked emergency snapshots (name/email/phones cloned with fresh IDs) and bumps affected `updatedAt` only when values changed, persists affected contacts via `saveContactsBulk()`, then updates reactive state; on failure it restores previous reactive state, attempts best-effort storage restore for source/affected records, and shows error banner via existing rollback path. `deleteContact()` finds source + referencing contacts, converts linked entries to manual (keeps snapshot, clears `linkedContactId`, bumps `updatedAt`) and persists affected contacts before deleting source; on failure restores reactive state and best-effort restores affected records, shows error banner. `importMergedContacts()` keeps existing upsert behavior, then runs link-sync pass: refreshes outgoing linked snapshots on imported/merged records when sources exist, and refreshes other contacts referencing imported/merged sources; missing linked sources are left intact (snapshot fallback). Added rollback/cleanup attempts for imported/refreshed records on failure. `applyBulkTagUpdate()` unchanged. Build/tests not run (shell policy-blocked in this session). Next: Phase 5.

- [x] **Phase 5 — Read surfaces (detail modal + home search)**
  - **Files:** `src/components/ContactDetailModal.vue`, `src/utils/contactSearch.js`, `src/views/HomeView.vue`, `src/__tests__/contactSearch.spec.js`, `src/__tests__/HomeView.spec.js`
  - Resolved linked emergency contacts for display via `buildContactsById()` + `resolveEmergencyContacts()` in `ContactDetailModal.vue` (snapshot fallback preserved when link is missing). Extended `matchesSearchQuery()`/`filterContacts()` with optional `options.contactsById` (Map or plain object) and matched emergency contacts against snapshot fields plus current linked source name/email/phones; fallback to snapshot when source missing or no `contactsById` provided. `HomeView.vue` now passes `contactsById` from `contactsStore.contacts` into `filterContacts()`.
  - _Exit boundary:_ Detail and Home search show/match current linked info; missing links don't crash. **App runs (static code wiring complete).**
  - _Completion note (2026-12-25):_ Search API is backward-compatible (`options` optional). Detail modal now renders resolved emergency contact data (name/email/phones/relationship) using resolver; missing-link entries render snapshot fallback safely. Added/updated tests in `contactSearch.spec.js` and `HomeView.spec.js` for linked-source-current match + missing-link snapshot fallback. Tests/build not executed in this session because shell commands are policy-blocked; run tests in Phase 7 or a shell-enabled session. Next: Phase 6.

- [x] **Phase 6 — Transfer surfaces (CSV + JSON export/import/diff)**
  - **Files:** `src/services/csvExportService.js`, `src/services/jsonTransferService.js`, `src/views/ImportExportView.vue`, `src/__tests__/csvExportService.spec.js`, `src/__tests__/jsonTransferService.spec.js`
  - CSV export now resolves linked emergency contacts via optional `contactsById` (passed from `ImportExportView` using `buildContactsById(contactsStore.contacts)`; service also falls back to building a map from provided contacts). Linked entries export current source name/email/phones; missing links/manual entries fall back to snapshots. JSON import/export remains snapshot+`linkedContactId` compatible (normalization already preserves `linkedContactId`; old records missing it normalize to `''`). Diff canonicalization now includes `linkedContactId` and emergency-contact snapshot fields so link/snapshot changes are detected; diff display resolves linked entries for readability using merged existing+incoming context and safely falls back to snapshots when source is missing. `ImportDiffReview.vue` required no UI changes.
  - _Exit boundary:_ CSV/JSON round-trip and diff are backward-compatible and lightweight. **App runs (static code wiring complete).**
  - _Completion note (2026-12-25):_ CSV API extended backward-compatibly (`getContactCsvValue`/`buildContactsCsv` accept optional `contactsById`). JSON diff API extended backward-compatibly (`computeContactDiffs` accepts optional `{ contactsById }`; `analyzeImportBundle` builds merged context). Added tests for linked CSV resolution + missing-link fallback and for linked ID preservation/diff detection + legacy missing-`linkedContactId` import compatibility. Tests/build not executed in this session (shell policy-blocked); run in Phase 7/shell-enabled session. Next: Phase 7.

- [x] **Phase 7 — Tests, edge-case hardening & verification**
  - **Files:** `src/__tests__/ContactFormView.spec.js`, `src/__tests__/contactsStore.spec.js` (new), `src/__tests__/contactSearch.spec.js`, `src/__tests__/HomeView.spec.js`, `src/__tests__/csvExportService.spec.js`, `src/__tests__/jsonTransferService.spec.js`, `src/stores/useContactsStore.js` (small defensive hardening)
  - Added/expanded coverage for link/unlink form behavior, save-time refresh from latest source, missing-source-on-save manual fallback, linked search/detail resolution, CSV linked resolution + missing-link fallback, JSON `linkedContactId` preservation + old-record compat + diff detection, store propagation on update/import, delete-to-manual conversion, rollback/error surfacing on failed propagation, and malformed self-link sanitization on store save/import paths.
  - _Exit boundary:_ Code-level acceptance criteria are implemented; automated verification not run in this session (shell command execution blocked by policy). **App expected runnable (no syntax-level edit errors reported by tooling).**
  - _Completion note (2026-12-25):_ Added defensive self-link cleanup in `useContactsStore` (`sanitizeSelfLinkedEmergencyContacts`) for add/update/import. Tests added/updated but not executed here. Recommended verification in a shell-enabled session: `npm test` (or targeted Vitest for changed specs) then `npm run build`. Deferred manual QA: real browser Localbase persistence, draft+delete race in two tabs, and PWA/offline smoke test.

### Phase boundaries (runnable between steps)

- Each phase ends with a runnable app (no half-migrated broken imports/state).
- Phase 1 is intentionally non-visual and backward-compatible.
- Phase 2 is isolated (new pure module, no wiring).
- Phases 3-6 can be merged independently after their dependencies, but the app is safest/runnable after each phase's own exit boundary is satisfied.
- Phase 7 is the integration/verification gate.

### Parallel sub-agent opportunities

**Can run in parallel (after Phase 2, with file ownership):**

| Track | Phase | Owned files (no overlap) | Depends on |
|---|---|---|---|
| A — Form UI | Phase 3 | `ContactFormView.vue`, `en.js`, `tet.js` | Phase 1-2 contract (`linkedContactId`, resolver shape/snapshot rules) |
| B — Store sync | Phase 4 | `useContactsStore.js` | Phase 1-2 contract |
| C — Read surfaces | Phase 5 | `ContactDetailModal.vue`, `contactSearch.js`, `HomeView.vue` | Phase 2 resolver (and Phase 1 shape) |
| D — Transfer | Phase 6 | `csvExportService.js`, `jsonTransferService.js` (+ `ImportDiffReview.vue`/`ImportExportView.vue` only if needed) | Phase 2 resolver for display/export resolution; Phase 1 shape |

**Must be sequential:**
- Phase 1 -> Phase 2 first (defines the contract/API used by all tracks).
- Phase 7 last (cross-cutting tests/fixes; may touch files from any track).

**Coordination rules for parallel work:**
- No two subagents edit the same file (tests are especially conflict-prone; assign test files to the track that owns the feature).
- Agree up front on resolver function names/signatures and the "snapshot + `linkedContactId`" save rule.
- Phase 4 (store import sync) and Phase 6 (JSON transfer parsing/diff) touch import behavior in different layers — confirm the contract: import keeps `linkedContactId` + snapshots, store runs post-merge link-sync pass.
- After parallel tracks merge, run one integration pass (Phase 7) to resolve any interface mismatches.
