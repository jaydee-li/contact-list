/**
 * @fileoverview Pure universal search and normalized tag filtering utilities.
 */

/** @typedef {import('../types/models.js').Contact} Contact */

/** Special filter value matching contacts with zero assigned tags. */
export const UNTAGGED_FILTER = '__untagged__'

/**
 * Normalizes a tag key by trimming outer whitespace and lowercasing.
 * @param {unknown} rawTag
 * @returns {string}
 */
export function normalizeTagKey(rawTag) {
  return String(rawTag ?? '')
    .trim()
    .toLowerCase()
}

/**
 * Formats a contact's combined legal name (`firstName middleName lastName`),
 * returning `''` when all three parts are empty.
 * @param {Partial<Contact> | null | undefined} contact
 * @returns {string}
 */
export function formatLegalName(contact) {
  if (!contact || typeof contact !== 'object') return ''
  return [contact.firstName, contact.middleName, contact.lastName]
    .map((part) => String(part ?? '').trim())
    .filter(Boolean)
    .join(' ')
}

/**
 * Formats a normalized tag key for readable UI display (e.g., `"bidau"` -> `"Bidau"`).
 * @param {unknown} rawTag
 * @returns {string}
 */
export function formatTagLabel(rawTag) {
  return normalizeTagKey(rawTag)
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

/**
 * @param {unknown} value
 * @returns {string}
 */
function normalizeText(value) {
  return String(value ?? '').trim()
}

/**
 * @param {unknown} value
 * @returns {string}
 */
function lowerText(value) {
  return normalizeText(value).toLowerCase()
}

/**
 * Returns a contact display name, falling back to legal name.
 * @param {Partial<Contact> | null | undefined} contact
 * @returns {string}
 */
function getContactNameForSearch(contact) {
  const displayName = normalizeText(contact?.displayName)
  if (displayName) return displayName
  return formatLegalName(contact)
}

/**
 * Resolves a contact lookup map from options.
 * @param {{ contactsById?: Map<string, Contact> | Record<string, Contact> | null } | null | undefined} options
 * @returns {Map<string, Contact> | Record<string, Contact> | null}
 */
function getContactsById(options) {
  const map = options?.contactsById
  if (!map || typeof map !== 'object') return null
  return map
}

/**
 * Looks up a contact by ID from a Map or plain object.
 * @param {Map<string, Contact> | Record<string, Contact> | null} contactsById
 * @param {unknown} id
 * @returns {Contact | null | undefined}
 */
function lookupContactById(contactsById, id) {
  const key = normalizeText(id)
  if (!key || !contactsById) return undefined
  if (contactsById instanceof Map) return contactsById.get(key)
  return /** @type {Record<string, Contact>} */ (contactsById)[key]
}

/**
 * Checks whether a contact matches a case-insensitive substring search query
 * across names, phones, emails, address, notes, tags, and emergency contacts.
 * Emergency contacts are matched against snapshot fields and, when a linked
 * source contact is available, against the source contact's current details.
 * @param {Partial<Contact>} contact
 * @param {string} rawQuery
 * @param {{ contactsById?: Map<string, Contact> | Record<string, Contact> | null }} [options]
 * @returns {boolean}
 */
export function matchesSearchQuery(contact, rawQuery, options = {}) {
  const query = String(rawQuery ?? '')
    .trim()
    .toLowerCase()
  if (!query) return true
  if (!contact || typeof contact !== 'object') return false

  const scalarFields = [
    contact.displayName,
    contact.firstName,
    contact.middleName,
    contact.lastName,
    contact.address,
    contact.medicalNotes,
    contact.additionalNotes,
  ]

  for (const field of scalarFields) {
    if (typeof field === 'string' && field.toLowerCase().includes(query)) {
      return true
    }
  }

  if (Array.isArray(contact.phones)) {
    for (const phone of contact.phones) {
      if (phone && typeof phone.number === 'string' && phone.number.toLowerCase().includes(query)) {
        return true
      }
    }
  }

  if (Array.isArray(contact.emails)) {
    for (const email of contact.emails) {
      if (
        email &&
        typeof email.address === 'string' &&
        email.address.toLowerCase().includes(query)
      ) {
        return true
      }
    }
  }

  if (Array.isArray(contact.tags)) {
    for (const tag of contact.tags) {
      if (typeof tag === 'string' && tag.toLowerCase().includes(query)) {
        return true
      }
    }
  }

  const contactsById = getContactsById(options)

  if (Array.isArray(contact.emergencyContacts)) {
    for (const ec of contact.emergencyContacts) {
      if (!ec || typeof ec !== 'object') continue

      // Snapshot fallback fields (always checked).
      if (lowerText(ec.name).includes(query)) {
        return true
      }
      if (lowerText(ec.email).includes(query)) {
        return true
      }
      if (Array.isArray(ec.phones)) {
        for (const phone of ec.phones) {
          if (lowerText(phone?.number).includes(query)) {
            return true
          }
        }
      }

      // Current linked source fields (when available).
      const linkedContactId = normalizeText(ec.linkedContactId)
      if (!linkedContactId || !contactsById) continue
      const sourceContact = lookupContactById(contactsById, linkedContactId)
      if (!sourceContact || typeof sourceContact !== 'object') continue

      if (getContactNameForSearch(sourceContact).toLowerCase().includes(query)) {
        return true
      }
      if (Array.isArray(sourceContact.emails)) {
        for (const email of sourceContact.emails) {
          if (lowerText(email?.address).includes(query)) {
            return true
          }
        }
      }
      if (Array.isArray(sourceContact.phones)) {
        for (const phone of sourceContact.phones) {
          if (lowerText(phone?.number).includes(query)) {
            return true
          }
        }
      }
    }
  }

  return false
}

/**
 * Checks whether a contact satisfies the active tag filter (`''` = all, `UNTAGGED_FILTER` = untagged).
 * @param {Partial<Contact>} contact
 * @param {string} selectedTag
 * @returns {boolean}
 */
export function matchesTagFilter(contact, selectedTag) {
  if (!selectedTag) return true
  if (!contact || typeof contact !== 'object') return false

  const tags = Array.isArray(contact.tags) ? contact.tags.map(normalizeTagKey).filter(Boolean) : []

  if (selectedTag === UNTAGGED_FILTER) {
    return tags.length === 0
  }

  const targetTag = normalizeTagKey(selectedTag)
  return targetTag ? tags.includes(targetTag) : true
}

/**
 * Filters a contact list using strict `AND` logic combining tag filter and universal search query.
 * @param {Contact[]} contacts
 * @param {string} [searchQuery='']
 * @param {string} [selectedTag='']
 * @param {{ contactsById?: Map<string, Contact> | Record<string, Contact> | null }} [options]
 * @returns {Contact[]}
 */
export function filterContacts(contacts, searchQuery = '', selectedTag = '', options = {}) {
  if (!Array.isArray(contacts)) return []

  const trimmedQuery = String(searchQuery ?? '').trim()
  if (!trimmedQuery && !selectedTag) {
    return contacts.slice()
  }

  return contacts.filter(
    (contact) =>
      matchesTagFilter(contact, selectedTag) && matchesSearchQuery(contact, trimmedQuery, options),
  )
}
