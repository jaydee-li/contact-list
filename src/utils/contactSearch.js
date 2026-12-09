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
 * Checks whether a contact matches a case-insensitive substring search query
 * across names, phones, emails, address, notes, tags, and emergency contacts.
 * @param {Partial<Contact>} contact
 * @param {string} rawQuery
 * @returns {boolean}
 */
export function matchesSearchQuery(contact, rawQuery) {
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

  if (Array.isArray(contact.emergencyContacts)) {
    for (const ec of contact.emergencyContacts) {
      if (!ec || typeof ec !== 'object') continue
      if (typeof ec.name === 'string' && ec.name.toLowerCase().includes(query)) {
        return true
      }
      if (Array.isArray(ec.phones)) {
        for (const phone of ec.phones) {
          if (
            phone &&
            typeof phone.number === 'string' &&
            phone.number.toLowerCase().includes(query)
          ) {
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
 * @returns {Contact[]}
 */
export function filterContacts(contacts, searchQuery = '', selectedTag = '') {
  if (!Array.isArray(contacts)) return []

  const trimmedQuery = String(searchQuery ?? '').trim()
  if (!trimmedQuery && !selectedTag) {
    return contacts.slice()
  }

  return contacts.filter(
    (contact) =>
      matchesTagFilter(contact, selectedTag) && matchesSearchQuery(contact, trimmedQuery),
  )
}
