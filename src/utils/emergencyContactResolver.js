/**
 * @fileoverview Pure helpers for resolving linked emergency contact entries.
 * Resolves display fields from a linked source contact with snapshot fallback.
 * These helpers do not mutate inputs or stored records.
 */

import { formatLegalName } from './contactSearch.js'
import { buildMailtoLink } from './phoneFormat.js'

/** @typedef {import('../types/models.js').Contact} Contact */
/** @typedef {import('../types/models.js').EmergencyContact} EmergencyContact */
/** @typedef {import('../types/models.js').PhoneEntry} PhoneEntry */

/**
 * @typedef {Object} ResolvedEmergencyContact
 * @property {string} id - Emergency contact entry ID
 * @property {string} linkedContactId - Source contact ID, or '' for manual entries
 * @property {string} name - Resolved display name
 * @property {string} relationship - Relationship to the primary contact
 * @property {string} email - Resolved email address
 * @property {PhoneEntry[]} phones - Resolved phone entries
 * @property {boolean} isLinked - Whether the entry is linked to a source contact
 * @property {boolean} [linkMissing] - True when linked source contact is unavailable
 */

/**
 * Clones a phone entry into a plain object without mutating the source.
 * @param {Partial<PhoneEntry> | null | undefined} phone
 * @returns {PhoneEntry}
 */
function clonePhoneEntry(phone) {
  return {
    id: String(phone?.id ?? ''),
    label: String(phone?.label ?? ''),
    countryCode: String(phone?.countryCode ?? ''),
    number: String(phone?.number ?? ''),
  }
}

/**
 * Normalizes an unknown emergency contact-like value to a plain snapshot object.
 * @param {Partial<EmergencyContact> | null | undefined} emergencyContact
 * @returns {EmergencyContact}
 */
function normalizeEmergencyContactSnapshot(emergencyContact) {
  return {
    id: String(emergencyContact?.id ?? ''),
    linkedContactId: String(emergencyContact?.linkedContactId ?? ''),
    name: String(emergencyContact?.name ?? ''),
    relationship: String(emergencyContact?.relationship ?? ''),
    email: String(emergencyContact?.email ?? ''),
    phones: Array.isArray(emergencyContact?.phones)
      ? emergencyContact.phones.map(clonePhoneEntry)
      : [],
  }
}

/**
 * Returns the first valid email address from a contact, or ''.
 * @param {Partial<Contact> | null | undefined} contact
 * @returns {string}
 */
function getFirstValidEmail(contact) {
  if (!contact || !Array.isArray(contact.emails)) return ''

  for (const entry of contact.emails) {
    const address = String(entry?.address ?? '').trim()
    if (address && buildMailtoLink(address)) {
      return address
    }
  }

  return ''
}

/**
 * Returns a contact display name, falling back to legal name then empty string.
 * @param {Partial<Contact> | null | undefined} contact
 * @returns {string}
 */
function getContactDisplayName(contact) {
  const displayName = String(contact?.displayName ?? '').trim()
  if (displayName) return displayName
  return formatLegalName(contact)
}

/**
 * Builds a contact lookup map keyed by contact ID.
 * Invalid entries are ignored.
 * @param {Array<Partial<Contact>> | null | undefined} contacts
 * @returns {Map<string, Contact>}
 */
export function buildContactsById(contacts) {
  /** @type {Map<string, Contact>} */
  const map = new Map()
  if (!Array.isArray(contacts)) return map

  for (const contact of contacts) {
    const id = String(contact?.id ?? '')
    if (!id || !contact || typeof contact !== 'object') continue
    map.set(id, /** @type {Contact} */ (contact))
  }

  return map
}

/**
 * Resolves an emergency contact entry to current display fields.
 * Linked entries prefer source contact data; missing/manual entries fall back to snapshots.
 * @param {Partial<EmergencyContact> | null | undefined} emergencyContact
 * @param {Map<string, Contact> | null | undefined} contactsById
 * @returns {ResolvedEmergencyContact}
 */
export function resolveEmergencyContact(emergencyContact, contactsById) {
  const snapshot = normalizeEmergencyContactSnapshot(emergencyContact)
  const linkedContactId = snapshot.linkedContactId

  if (!linkedContactId) {
    return {
      ...snapshot,
      isLinked: false,
    }
  }

  const sourceContact =
    contactsById && typeof contactsById.get === 'function'
      ? contactsById.get(linkedContactId)
      : undefined

  if (sourceContact && typeof sourceContact === 'object') {
    return {
      id: snapshot.id,
      linkedContactId,
      name: getContactDisplayName(sourceContact),
      relationship: snapshot.relationship,
      email: getFirstValidEmail(sourceContact),
      phones: Array.isArray(sourceContact.phones) ? sourceContact.phones.map(clonePhoneEntry) : [],
      isLinked: true,
      linkMissing: false,
    }
  }

  return {
    ...snapshot,
    isLinked: true,
    linkMissing: true,
  }
}

/**
 * Resolves a list of emergency contact entries using a contact lookup map.
 * @param {Array<Partial<EmergencyContact>> | null | undefined} emergencyContacts
 * @param {Map<string, Contact> | null | undefined} contactsById
 * @returns {ResolvedEmergencyContact[]}
 */
export function resolveEmergencyContacts(emergencyContacts, contactsById) {
  if (!Array.isArray(emergencyContacts)) return []
  return emergencyContacts.map((entry) => resolveEmergencyContact(entry, contactsById))
}
