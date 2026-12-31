/**
 * @fileoverview Zero-dependency CSV export for Emergency Contact App.
 * Builds UTF-8 BOM + RFC 4180 CSV content with localized headers and selectable columns.
 */

import { formatTagLabel, normalizeTagKey } from '../utils/contactSearch.js'
import { formatPhoneDisplay } from '../utils/phoneFormat.js'
import { extractUuidV7Timestamp } from '../utils/uuid.js'
import { buildContactsById, resolveEmergencyContacts } from '../utils/emergencyContactResolver.js'

/** @typedef {import('../types/models.js').Contact} Contact */

/**
 * Ordered CSV export field definitions.
 * `labelKey` points to an i18n string in the active locale.
 * @type {ReadonlyArray<{ key: string, labelKey: string }>}
 */
export const CSV_EXPORT_FIELDS = Object.freeze([
  { key: 'displayName', labelKey: 'transfer.csvFields.displayName' },
  { key: 'fullName', labelKey: 'transfer.csvFields.fullName' },
  { key: 'dateOfBirth', labelKey: 'transfer.csvFields.dateOfBirth' },
  { key: 'phones', labelKey: 'transfer.csvFields.phones' },
  { key: 'emails', labelKey: 'transfer.csvFields.emails' },
  { key: 'tags', labelKey: 'transfer.csvFields.tags' },
  { key: 'address', labelKey: 'transfer.csvFields.address' },
  { key: 'gpsCoordinates', labelKey: 'transfer.csvFields.gpsCoordinates' },
  { key: 'emergencyContacts', labelKey: 'transfer.csvFields.emergencyContacts' },
  { key: 'medicalNotes', labelKey: 'transfer.csvFields.medicalNotes' },
  { key: 'additionalNotes', labelKey: 'transfer.csvFields.additionalNotes' },
  { key: 'dateCreated', labelKey: 'transfer.csvFields.dateCreated' },
  { key: 'lastUpdated', labelKey: 'transfer.csvFields.lastUpdated' },
])

/** Default selected CSV column keys (all columns). */
export const DEFAULT_CSV_FIELD_KEYS = Object.freeze(CSV_EXPORT_FIELDS.map((field) => field.key))

/**
 * Formats a local YYYY-MM-DD date string for CSV export filenames.
 * @param {Date} [date=new Date()]
 * @returns {string}
 */
export function formatCsvExportFilename(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `overseer-contacts-${year}-${month}-${day}.csv`
}

/**
 * Formats a UUIDv7 timestamp as a human-readable local datetime string.
 * Returns an empty string for invalid/missing UUIDv7 values.
 * @param {unknown} uuid
 * @param {string} [locale='en']
 * @returns {string}
 */
export function formatUuidTimestampHuman(uuid, locale = 'en') {
  const timestamp = extractUuidV7Timestamp(uuid)
  if (timestamp === null) return ''

  const normalizedLocale = locale === 'tet' ? 'en-GB' : 'en-US'
  try {
    return new Intl.DateTimeFormat(normalizedLocale, {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(timestamp))
  } catch {
    return new Date(timestamp).toLocaleString()
  }
}

/**
 * Checks whether a cell value should be neutralized against spreadsheet formulas.
 * Leaves benign values used by this app (unlabeled `+` phone numbers, decimal GPS
 * coordinates, plain negative numbers) untouched to keep exported fields as-is.
 * @param {string} text
 * @returns {boolean}
 */
function needsFormulaNeutralization(text) {
  // Leading tab/CR/LF control characters are common CSV injection vectors.
  if (/^[\t\r\n]/.test(text)) {
    return true
  }

  const trimmed = text.trimStart()
  const firstChar = trimmed.charAt(0)
  if (firstChar === '=' || firstChar === '@') {
    return true
  }
  if (firstChar !== '+' && firstChar !== '-') {
    return false
  }

  // Unlabeled phone numbers formatted with a leading '+' (e.g. "+670 7723 4567").
  if (/^\+\s*[\d\s().-]+$/.test(trimmed)) {
    return false
  }
  // Decimal GPS coordinate pairs (e.g. "-8.556856, 125.560314").
  if (/^-\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?$/.test(trimmed)) {
    return false
  }
  // Plain negative numbers (e.g. "-12.5").
  if (/^-\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(trimmed)) {
    return false
  }

  return true
}

/**
 * Escapes a single CSV cell using RFC 4180 rules and neutralizes spreadsheet
 * formula/control characters to reduce CSV formula-injection risk.
 * @param {unknown} value
 * @returns {string}
 */
function escapeCsvCell(value) {
  let text = String(value ?? '')

  if (needsFormulaNeutralization(text)) {
    text = `'${text}`
  }

  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`
  }
  return text
}

/**
 * Joins non-empty values with a separator.
 * @param {string[]} values
 * @param {string} [separator='; ']
 * @returns {string}
 */
function joinValues(values, separator = '; ') {
  return values.filter((value) => String(value).trim() !== '').join(separator)
}

/**
 * Formats phone entries as full readable text (no summary/truncation of entries).
 * @param {Contact['phones'] | Array<{label?: string, countryCode?: string, number?: string}>} phones
 * @returns {string}
 */
function formatPhonesForCsv(phones) {
  if (!Array.isArray(phones)) return ''
  return joinValues(
    phones.map((phone) => {
      const formatted = formatPhoneDisplay(phone) || String(phone?.number ?? '').trim()
      if (!formatted) return ''
      const label = String(phone?.label ?? '').trim()
      return label ? `${label}: ${formatted}` : formatted
    }),
  )
}

/**
 * Formats email entries as full readable text.
 * @param {Contact['emails'] | Array<{label?: string, address?: string}>} emails
 * @returns {string}
 */
function formatEmailsForCsv(emails) {
  if (!Array.isArray(emails)) return ''
  return joinValues(
    emails.map((email) => {
      const address = String(email?.address ?? '').trim()
      if (!address) return ''
      const label = String(email?.label ?? '').trim()
      return label ? `${label}: ${address}` : address
    }),
  )
}

/**
 * Formats normalized tags for CSV.
 * @param {string[]} tags
 * @returns {string}
 */
function formatTagsForCsv(tags) {
  if (!Array.isArray(tags)) return ''
  const seen = new Set()
  /** @type {string[]} */
  const labels = []
  for (const rawTag of tags) {
    const normalized = normalizeTagKey(rawTag)
    if (!normalized || seen.has(normalized)) continue
    seen.add(normalized)
    labels.push(formatTagLabel(normalized))
  }
  return joinValues(labels)
}

/**
 * Formats emergency contacts as full readable text (no summary of field content).
 * Resolves linked entries from `contactsById` when provided; falls back to snapshots.
 * @param {Contact['emergencyContacts']} emergencyContacts
 * @param {Map<string, Contact> | Record<string, Contact> | null | undefined} [contactsById]
 * @returns {string}
 */
function formatEmergencyContactsForCsv(emergencyContacts, contactsById) {
  if (!Array.isArray(emergencyContacts)) return ''

  const resolvedList = contactsById
    ? resolveEmergencyContacts(
        emergencyContacts,
        contactsById instanceof Map ? contactsById : buildContactsById(Object.values(contactsById)),
      )
    : emergencyContacts

  return joinValues(
    resolvedList.map((ec) => {
      if (!ec || typeof ec !== 'object') return ''
      const name = String(ec.name ?? '').trim()
      const relationship = String(ec.relationship ?? '').trim()
      const email = String(ec.email ?? '').trim()
      const phones = formatPhonesForCsv(ec.phones)

      const namePart = name || '—'
      const withRelationship = relationship ? `${namePart} (${relationship})` : namePart
      return joinValues([withRelationship, email, phones], ' | ')
    }),
  )
}

/**
 * Formats a contact's full legal name.
 * @param {Partial<Contact> | null | undefined} contact
 * @returns {string}
 */
function formatFullName(contact) {
  if (!contact || typeof contact !== 'object') return ''
  return [contact.firstName, contact.middleName, contact.lastName]
    .map((part) => String(part ?? '').trim())
    .filter(Boolean)
    .join(' ')
}

/**
 * Resolves a CSV value for a single contact field key.
 * @param {Contact} contact
 * @param {string} fieldKey
 * @param {string} [locale='en']
 * @param {Map<string, Contact> | Record<string, Contact> | null} [contactsById=null]
 * @returns {string}
 */
export function getContactCsvValue(contact, fieldKey, locale = 'en', contactsById = null) {
  switch (fieldKey) {
    case 'displayName':
      return String(contact.displayName ?? '')
    case 'fullName':
      return formatFullName(contact)
    case 'dateOfBirth':
      return String(contact.dateOfBirth ?? '')
    case 'phones':
      return formatPhonesForCsv(contact.phones)
    case 'emails':
      return formatEmailsForCsv(contact.emails)
    case 'tags':
      return formatTagsForCsv(contact.tags)
    case 'address':
      return String(contact.address ?? '')
    case 'gpsCoordinates':
      return String(contact.gpsCoordinates ?? '')
    case 'emergencyContacts':
      return formatEmergencyContactsForCsv(contact.emergencyContacts, contactsById)
    case 'medicalNotes':
      return String(contact.medicalNotes ?? '')
    case 'additionalNotes':
      return String(contact.additionalNotes ?? '')
    case 'dateCreated':
      return formatUuidTimestampHuman(contact.id, locale)
    case 'lastUpdated':
      return formatUuidTimestampHuman(contact.updatedAt, locale)
    default:
      return ''
  }
}

/**
 * Builds a UTF-8 BOM CSV string for the selected contacts and selected columns.
 * @param {Object} params
 * @param {Contact[]} params.contacts
 * @param {string[]} params.selectedFieldKeys
 * @param {Record<string, string>} params.headerLabelByKey
 * @param {string} [params.locale='en']
 * @param {Map<string, Contact> | Record<string, Contact> | null} [params.contactsById=null]
 * @returns {string}
 */
export function buildContactsCsv({
  contacts,
  selectedFieldKeys,
  headerLabelByKey,
  locale = 'en',
  contactsById = null,
}) {
  const selectedKeySet = new Set(Array.isArray(selectedFieldKeys) ? selectedFieldKeys : [])
  const orderedFields = CSV_EXPORT_FIELDS.filter((field) => selectedKeySet.has(field.key))

  const resolvedContactsById =
    contactsById || (Array.isArray(contacts) ? buildContactsById(contacts) : null)

  const headerRow = orderedFields.map((field) => {
    const label = headerLabelByKey?.[field.key] || field.labelKey
    return escapeCsvCell(label)
  })

  const rows = (Array.isArray(contacts) ? contacts : []).map((contact) =>
    orderedFields
      .map((field) =>
        escapeCsvCell(getContactCsvValue(contact, field.key, locale, resolvedContactsById)),
      )
      .join(','),
  )

  return `\uFEFF${[headerRow.join(','), ...rows].join('\r\n')}`
}

/**
 * Triggers a browser download for CSV content.
 * @param {string} csvContent
 * @param {string} [filename=formatCsvExportFilename()]
 */
export function downloadCsv(csvContent, filename = formatCsvExportFilename()) {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)

  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.style.display = 'none'
  document.body.appendChild(anchor)
  anchor.click()
  document.body.removeChild(anchor)

  setTimeout(() => {
    URL.revokeObjectURL(url)
  }, 1000)
}
