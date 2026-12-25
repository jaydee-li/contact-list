/**
 * @fileoverview Localbase (IndexedDB) persistence service for contacts.
 * Encapsulates all raw Localbase access away from Vue components and Pinia stores.
 */

import Localbase from 'localbase'
import { normalizeTagKey } from '../utils/contactSearch.js'

/** @typedef {import('../types/models.js').Contact} Contact */
/** @typedef {import('../types/models.js').PhoneEntry} PhoneEntry */
/** @typedef {import('../types/models.js').EmailEntry} EmailEntry */
/** @typedef {import('../types/models.js').EmergencyContact} EmergencyContact */

const DB_NAME = 'overseer-contact-manager'
const COLLECTION_NAME = 'contacts'

/** @type {Localbase | null} */
let dbInstance = null

/**
 * Returns the shared Localbase instance (with debug logging disabled).
 * @returns {Localbase}
 */
function getDb() {
  if (!dbInstance) {
    dbInstance = new Localbase(DB_NAME)
    dbInstance.config.debug = false
  }
  return dbInstance
}

/**
 * Normalizes a phone entry into a plain JSON-safe object.
 * @param {Partial<PhoneEntry>} phone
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
 * Normalizes an email entry into a plain JSON-safe object.
 * @param {Partial<EmailEntry>} email
 * @returns {EmailEntry}
 */
function cloneEmailEntry(email) {
  return {
    id: String(email?.id ?? ''),
    label: String(email?.label ?? ''),
    address: String(email?.address ?? ''),
  }
}

/**
 * Normalizes an emergency contact into a plain JSON-safe object.
 * @param {Partial<EmergencyContact>} ec
 * @returns {EmergencyContact}
 */
function cloneEmergencyContact(ec) {
  return {
    id: String(ec?.id ?? ''),
    linkedContactId: String(ec?.linkedContactId ?? ''),
    name: String(ec?.name ?? ''),
    relationship: String(ec?.relationship ?? ''),
    email: String(ec?.email ?? ''),
    phones: Array.isArray(ec?.phones) ? ec.phones.map(clonePhoneEntry) : [],
  }
}

/**
 * Produces a plain, normalized Contact object safe for IndexedDB structured cloning.
 * @param {Partial<Contact>} contact
 * @returns {Contact}
 */
export function normalizeContactRecord(contact) {
  const normalizedTags = Array.isArray(contact?.tags)
    ? [...new Set(contact.tags.map(normalizeTagKey).filter(Boolean))]
    : []

  return {
    id: String(contact?.id ?? ''),
    updatedAt: String(contact?.updatedAt ?? ''),
    displayName: String(contact?.displayName ?? ''),
    firstName: String(contact?.firstName ?? ''),
    middleName: String(contact?.middleName ?? ''),
    lastName: String(contact?.lastName ?? ''),
    dateOfBirth: String(contact?.dateOfBirth ?? ''),
    phones: Array.isArray(contact?.phones) ? contact.phones.map(clonePhoneEntry) : [],
    emails: Array.isArray(contact?.emails) ? contact.emails.map(cloneEmailEntry) : [],
    address: String(contact?.address ?? ''),
    gpsCoordinates: String(contact?.gpsCoordinates ?? ''),
    medicalNotes: String(contact?.medicalNotes ?? ''),
    additionalNotes: String(contact?.additionalNotes ?? ''),
    tags: normalizedTags,
    emergencyContacts: Array.isArray(contact?.emergencyContacts)
      ? contact.emergencyContacts.map(cloneEmergencyContact)
      : [],
  }
}

/**
 * Loads all contacts from IndexedDB, normalizing the result to an array.
 * @returns {Promise<Contact[]>}
 */
export async function getAllContacts() {
  const result = await getDb().collection(COLLECTION_NAME).get()
  if (!Array.isArray(result)) return []
  return result.filter((item) => item && typeof item === 'object').map(normalizeContactRecord)
}

/**
 * Persists a complete normalized Contact document keyed by `contact.id`.
 * @param {Contact} contact
 * @returns {Promise<Contact>}
 */
export async function saveContact(contact) {
  const normalized = normalizeContactRecord(contact)
  if (!normalized.id) {
    throw new Error('Cannot save contact without a valid id.')
  }

  // Sequential full-document .set() guarantees nested arrays do not retain stale items
  await getDb().collection(COLLECTION_NAME).doc(normalized.id).set(normalized)
  return normalized
}

/**
 * Persists multiple Contact documents sequentially so any write failure rejects cleanly
 * and avoids mutating Localbase's internal active collection state concurrently.
 * @param {Contact[]} contacts
 * @returns {Promise<Contact[]>}
 */
export async function saveContactsBulk(contacts) {
  if (!Array.isArray(contacts) || contacts.length === 0) return []

  /** @type {Contact[]} */
  const saved = []
  for (const contact of contacts) {
    saved.push(await saveContact(contact))
  }
  return saved
}

/**
 * Deletes a single contact document by ID.
 * @param {string} id
 * @returns {Promise<void>}
 */
export async function deleteContact(id) {
  if (!id || typeof id !== 'string') {
    throw new Error('Cannot delete contact without a valid id.')
  }
  await getDb().collection(COLLECTION_NAME).doc(id).delete()
}

/**
 * Clears all contact documents from IndexedDB for the privacy wipe action.
 * Uses `.set([])` to empty the underlying store without dropping the localForage instance.
 * @returns {Promise<void>}
 */
export async function clearAllContacts() {
  await getDb().collection(COLLECTION_NAME).set([])
}
