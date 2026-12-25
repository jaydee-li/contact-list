/**
 * @fileoverview SessionStorage persistence and factory helpers for active Add/Edit Contact drafts.
 * Preserves unsaved contact form state across tab switches (e.g., visiting Tags to create a tag).
 */

import { normalizeContactRecord } from '../services/contactStorage.js'
import { DEFAULT_SETTINGS } from '../services/settingsStorage.js'
import { normalizeCountryCode } from '../utils/phoneFormat.js'
import { generateUuidV7 } from '../utils/uuid.js'

/** @typedef {import('../types/models.js').Contact} Contact */
/** @typedef {import('../types/models.js').PhoneEntry} PhoneEntry */
/** @typedef {import('../types/models.js').EmailEntry} EmailEntry */
/** @typedef {import('../types/models.js').EmergencyContact} EmergencyContact */

/**
 * @typedef {Object} ContactDraftPayload
 * @property {'create' | 'edit'} mode
 * @property {string | null} editingContactId
 * @property {Contact} formData
 */

export const DRAFT_STORAGE_KEY = 'ocm_contact_draft'

/**
 * Creates a blank PhoneEntry with a fresh UUIDv7 identifier and default country code.
 * @param {string} [defaultCountryCode=DEFAULT_SETTINGS.defaultCountryCode]
 * @returns {PhoneEntry}
 */
export function createEmptyPhoneEntry(defaultCountryCode = DEFAULT_SETTINGS.defaultCountryCode) {
  return {
    id: generateUuidV7(),
    label: '',
    countryCode: normalizeCountryCode(defaultCountryCode, DEFAULT_SETTINGS.defaultCountryCode),
    number: '',
  }
}

/**
 * Creates a blank EmailEntry with a fresh UUIDv7 identifier.
 * @returns {EmailEntry}
 */
export function createEmptyEmailEntry() {
  return {
    id: generateUuidV7(),
    label: '',
    address: '',
  }
}

/**
 * Creates a blank EmergencyContact with a permanent UUIDv7 identifier and one starter phone row.
 * @param {string} [defaultCountryCode=DEFAULT_SETTINGS.defaultCountryCode]
 * @returns {EmergencyContact}
 */
export function createEmptyEmergencyContact(
  defaultCountryCode = DEFAULT_SETTINGS.defaultCountryCode,
) {
  return {
    id: generateUuidV7(),
    linkedContactId: '',
    name: '',
    relationship: '',
    email: '',
    phones: [createEmptyPhoneEntry(defaultCountryCode)],
  }
}

/**
 * Creates a blank normalized Contact form object seeded with one starter entry
 * for phones, emails, and emergency contacts (so the form shows inputs by default).
 * @param {string} [defaultCountryCode=DEFAULT_SETTINGS.defaultCountryCode]
 * @returns {Contact}
 */
export function createEmptyContactForm(defaultCountryCode = DEFAULT_SETTINGS.defaultCountryCode) {
  return normalizeContactRecord({
    id: '',
    updatedAt: '',
    displayName: '',
    firstName: '',
    middleName: '',
    lastName: '',
    dateOfBirth: '',
    phones: [createEmptyPhoneEntry(defaultCountryCode)],
    emails: [createEmptyEmailEntry()],
    address: '',
    gpsCoordinates: '',
    medicalNotes: '',
    additionalNotes: '',
    tags: [],
    emergencyContacts: [createEmptyEmergencyContact(defaultCountryCode)],
  })
}

/**
 * Reads and normalizes the saved contact draft from `sessionStorage`, or returns `null`.
 * @returns {ContactDraftPayload | null}
 */
export function loadContactDraft() {
  try {
    const raw = window.sessionStorage.getItem(DRAFT_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || !parsed.formData) return null

    const mode = parsed.mode === 'edit' ? 'edit' : 'create'
    const editingContactId =
      mode === 'edit' && typeof parsed.editingContactId === 'string' && parsed.editingContactId
        ? parsed.editingContactId
        : null

    return {
      mode,
      editingContactId,
      formData: normalizeContactRecord(parsed.formData),
    }
  } catch {
    return null
  }
}

/**
 * Persists the active Add/Edit contact form state to `sessionStorage`.
 * @param {ContactDraftPayload} draft
 */
export function saveContactDraft(draft) {
  try {
    const payload = {
      mode: draft.mode === 'edit' ? 'edit' : 'create',
      editingContactId:
        draft.mode === 'edit' && typeof draft.editingContactId === 'string'
          ? draft.editingContactId
          : null,
      formData: normalizeContactRecord(draft.formData),
    }
    window.sessionStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(payload))
  } catch {
    // Ignore sessionStorage quota or private mode errors gracefully
  }
}

/**
 * Clears any saved contact draft from `sessionStorage`.
 */
export function clearContactDraft() {
  try {
    window.sessionStorage.removeItem(DRAFT_STORAGE_KEY)
  } catch {
    // Ignore sessionStorage access errors gracefully
  }
}

/**
 * Composable wrapper exposing session draft helpers for `ContactFormView.vue`.
 */
export function useDraftContact() {
  return {
    createEmptyPhoneEntry,
    createEmptyEmailEntry,
    createEmptyEmergencyContact,
    createEmptyContactForm,
    loadDraft: loadContactDraft,
    saveDraft: saveContactDraft,
    clearDraft: clearContactDraft,
  }
}
