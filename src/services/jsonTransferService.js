/**
 * @fileoverview Pure JSON export bundle generation, import validation, deep contact diffing,
 * and UUIDv7 chronological comparison for Emergency Contact App.
 */

import { CONTACT_SCHEMA_VERSION } from '../types/models.js'
import { normalizeContactRecord } from './contactStorage.js'
import { normalizeTagsCollection } from './tagStorage.js'
import { formatLegalName, formatTagLabel, normalizeTagKey } from '../utils/contactSearch.js'
import { formatPhoneDisplay } from '../utils/phoneFormat.js'
import { compareUuidV7, extractUuidV7Timestamp, generateUuidV7 } from '../utils/uuid.js'
import { buildContactsById, resolveEmergencyContact } from '../utils/emergencyContactResolver.js'

/** @typedef {import('../types/models.js').Contact} Contact */
/** @typedef {import('../types/models.js').JsonExportBundle} JsonExportBundle */
/** @typedef {'all' | 'tags' | 'contacts'} ExportScope */

/** Defensive import limits (local DoS / malformed payload hardening). */
export const MAX_IMPORT_FILE_BYTES = 5 * 1024 * 1024 // 5 MB
export const MAX_IMPORT_CONTACTS = 5000
export const MAX_IMPORT_TAGS = 2000
export const MAX_IMPORT_TEXT_LENGTH = 10000
const MAX_IMPORT_PHONES_PER_CONTACT = 50
const MAX_IMPORT_EMAILS_PER_CONTACT = 50
const MAX_IMPORT_EMERGENCY_CONTACTS = 50
const MAX_IMPORT_PHONES_PER_EMERGENCY = 20
const MAX_IMPORT_TAGS_PER_CONTACT = 100

const SUPPORTED_SCHEMA_VERSIONS = new Set([CONTACT_SCHEMA_VERSION])

/**
 * @typedef {Object} ContactFieldDiff
 * @property {'displayName' | 'firstName' | 'middleName' | 'lastName' | 'dateOfBirth' | 'phones' | 'emails' | 'address' | 'gpsCoordinates' | 'medicalNotes' | 'additionalNotes' | 'tags' | 'emergencyContacts'} fieldKey
 * @property {string} existingValue
 * @property {string} incomingValue
 */

/**
 * @typedef {Object} ModifiedContactReviewItem
 * @property {string} id
 * @property {Contact} existing
 * @property {Contact} incoming
 * @property {ContactFieldDiff[]} diffs
 * @property {'incoming-newer' | 'existing-newer' | 'same-or-unknown'} newerSide
 * @property {number | null} existingTimestamp
 * @property {number | null} incomingTimestamp
 */

/**
 * @typedef {Object} ImportAnalysisResult
 * @property {Contact[]} newContacts
 * @property {Contact[]} unchangedContacts
 * @property {ModifiedContactReviewItem[]} modifiedContacts
 * @property {string[]} bundleTags
 */

/**
 * Formats a local YYYY-MM-DD date string for export filenames.
 * @param {Date} [date=new Date()]
 * @returns {string}
 */
export function formatExportFilename(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `overseer-contacts-${year}-${month}-${day}.json`
}

/**
 * Builds a `JsonExportBundle` filtered by `'all'`, `'tags'`, or `'contacts'`.
 * @param {Object} params
 * @param {ExportScope} params.scope
 * @param {Contact[]} params.allContacts
 * @param {string[]} params.allTags
 * @param {string[]} [params.selectedTags=[]]
 * @param {string[]} [params.selectedContactIds=[]]
 * @returns {JsonExportBundle}
 */
export function buildExportBundle({
  scope,
  allContacts,
  allTags,
  selectedTags = [],
  selectedContactIds = [],
}) {
  const normalizedContacts = Array.isArray(allContacts)
    ? allContacts.map(normalizeContactRecord)
    : []

  /** @type {Contact[]} */
  let exportedContacts
  /** @type {string[]} */
  let exportedTags

  if (scope === 'tags') {
    const targetSet = new Set(selectedTags.map(normalizeTagKey).filter(Boolean))
    exportedContacts = normalizedContacts.filter((contact) =>
      contact.tags.some((tag) => targetSet.has(normalizeTagKey(tag))),
    )
    const contactTags = exportedContacts.flatMap((contact) => contact.tags)
    exportedTags = normalizeTagsCollection([...targetSet, ...contactTags])
  } else if (scope === 'contacts') {
    const idSet = new Set(selectedContactIds.filter(Boolean))
    exportedContacts = normalizedContacts.filter((contact) => idSet.has(contact.id))
    exportedTags = normalizeTagsCollection(exportedContacts.flatMap((contact) => contact.tags))
  } else {
    exportedContacts = normalizedContacts
    exportedTags = normalizeTagsCollection([
      ...(Array.isArray(allTags) ? allTags : []),
      ...exportedContacts.flatMap((contact) => contact.tags),
    ])
  }

  return {
    schemaVersion: CONTACT_SCHEMA_VERSION,
    exportedAt: generateUuidV7(),
    tags: exportedTags,
    contacts: exportedContacts,
  }
}

/**
 * Triggers a browser file download for a `JsonExportBundle`.
 * @param {JsonExportBundle} bundle
 * @param {string} [filename=formatExportFilename()]
 */
export function downloadJsonBundle(bundle, filename = formatExportFilename()) {
  const json = JSON.stringify(bundle, null, 2)
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' })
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

/**
 * @param {unknown} value
 * @param {string} fieldLabel
 * @param {number} [maxLength=MAX_IMPORT_TEXT_LENGTH]
 * @returns {string}
 */
function ensureBoundedString(value, fieldLabel, maxLength = MAX_IMPORT_TEXT_LENGTH) {
  const text = typeof value === 'string' ? value : String(value ?? '')
  if (text.length > maxLength) {
    throw new Error(`${fieldLabel} is too long (max ${maxLength} characters).`)
  }
  return text
}

/**
 * @param {unknown} rawList
 * @param {string} fieldLabel
 * @param {number} maxItems
 * @returns {unknown[]}
 */
function ensureBoundedArray(rawList, fieldLabel, maxItems) {
  if (rawList == null) return []
  if (!Array.isArray(rawList)) {
    throw new Error(`${fieldLabel} must be an array.`)
  }
  if (rawList.length > maxItems) {
    throw new Error(`${fieldLabel} has too many entries (max ${maxItems}).`)
  }
  return rawList
}

/**
 * Validates and sanitizes a raw contact before normalization.
 * @param {unknown} rawContact
 * @param {number} index
 * @returns {Contact}
 */
function validateAndNormalizeImportedContact(rawContact, index) {
  if (!rawContact || typeof rawContact !== 'object' || Array.isArray(rawContact)) {
    throw new Error(`Invalid contact entry at index ${index}.`)
  }

  const source = /** @type {Record<string, unknown>} */ (rawContact)
  const id = typeof source.id === 'string' ? source.id.trim() : ''
  const displayName = typeof source.displayName === 'string' ? source.displayName.trim() : ''

  if (!id) {
    throw new Error(`Contact at index ${index} is missing a valid "id".`)
  }
  if (!displayName) {
    throw new Error(`Contact "${id}" is missing a required "displayName".`)
  }

  ensureBoundedString(source.id, `Contact "${id}" id`, 200)
  ensureBoundedString(source.displayName, `Contact "${id}" displayName`, 300)
  ensureBoundedString(source.firstName, `Contact "${id}" firstName`, 300)
  ensureBoundedString(source.middleName, `Contact "${id}" middleName`, 300)
  ensureBoundedString(source.lastName, `Contact "${id}" lastName`, 300)
  ensureBoundedString(source.dateOfBirth, `Contact "${id}" dateOfBirth`, 40)
  ensureBoundedString(source.address, `Contact "${id}" address`, MAX_IMPORT_TEXT_LENGTH)
  ensureBoundedString(source.gpsCoordinates, `Contact "${id}" gpsCoordinates`, 120)
  ensureBoundedString(source.medicalNotes, `Contact "${id}" medicalNotes`, MAX_IMPORT_TEXT_LENGTH)
  ensureBoundedString(
    source.additionalNotes,
    `Contact "${id}" additionalNotes`,
    MAX_IMPORT_TEXT_LENGTH,
  )
  ensureBoundedString(source.updatedAt, `Contact "${id}" updatedAt`, 200)

  const phones = ensureBoundedArray(
    source.phones,
    `Contact "${id}" phones`,
    MAX_IMPORT_PHONES_PER_CONTACT,
  )
  for (let i = 0; i < phones.length; i += 1) {
    const phone = phones[i]
    if (!phone || typeof phone !== 'object' || Array.isArray(phone)) {
      throw new Error(`Contact "${id}" has an invalid phone entry at index ${i}.`)
    }
    const p = /** @type {Record<string, unknown>} */ (phone)
    ensureBoundedString(p.id, `Contact "${id}" phone id`, 200)
    ensureBoundedString(p.label, `Contact "${id}" phone label`, 200)
    ensureBoundedString(p.countryCode, `Contact "${id}" phone countryCode`, 20)
    ensureBoundedString(p.number, `Contact "${id}" phone number`, 100)
  }

  const emails = ensureBoundedArray(
    source.emails,
    `Contact "${id}" emails`,
    MAX_IMPORT_EMAILS_PER_CONTACT,
  )
  for (let i = 0; i < emails.length; i += 1) {
    const email = emails[i]
    if (!email || typeof email !== 'object' || Array.isArray(email)) {
      throw new Error(`Contact "${id}" has an invalid email entry at index ${i}.`)
    }
    const e = /** @type {Record<string, unknown>} */ (email)
    ensureBoundedString(e.id, `Contact "${id}" email id`, 200)
    ensureBoundedString(e.label, `Contact "${id}" email label`, 200)
    ensureBoundedString(e.address, `Contact "${id}" email address`, 320)
  }

  const tags = ensureBoundedArray(source.tags, `Contact "${id}" tags`, MAX_IMPORT_TAGS_PER_CONTACT)
  for (let i = 0; i < tags.length; i += 1) {
    ensureBoundedString(tags[i], `Contact "${id}" tag`, 200)
  }

  const emergencyContacts = ensureBoundedArray(
    source.emergencyContacts,
    `Contact "${id}" emergency contacts`,
    MAX_IMPORT_EMERGENCY_CONTACTS,
  )
  for (let i = 0; i < emergencyContacts.length; i += 1) {
    const ec = emergencyContacts[i]
    if (!ec || typeof ec !== 'object' || Array.isArray(ec)) {
      throw new Error(`Contact "${id}" has an invalid emergency contact at index ${i}.`)
    }
    const e = /** @type {Record<string, unknown>} */ (ec)
    ensureBoundedString(e.id, `Contact "${id}" emergency contact id`, 200)
    ensureBoundedString(e.linkedContactId, `Contact "${id}" emergency linkedContactId`, 200)
    ensureBoundedString(e.name, `Contact "${id}" emergency contact name`, 300)
    ensureBoundedString(e.relationship, `Contact "${id}" emergency relationship`, 200)
    ensureBoundedString(e.email, `Contact "${id}" emergency email`, 320)
    const ecPhones = ensureBoundedArray(
      e.phones,
      `Contact "${id}" emergency contact phones`,
      MAX_IMPORT_PHONES_PER_EMERGENCY,
    )
    for (let j = 0; j < ecPhones.length; j += 1) {
      const phone = ecPhones[j]
      if (!phone || typeof phone !== 'object' || Array.isArray(phone)) {
        throw new Error(`Contact "${id}" has an invalid emergency phone at index ${i}.${j}.`)
      }
      const p = /** @type {Record<string, unknown>} */ (phone)
      ensureBoundedString(p.id, `Contact "${id}" emergency phone id`, 200)
      ensureBoundedString(p.label, `Contact "${id}" emergency phone label`, 200)
      ensureBoundedString(p.countryCode, `Contact "${id}" emergency phone countryCode`, 20)
      ensureBoundedString(p.number, `Contact "${id}" emergency phone number`, 100)
    }
  }

  return normalizeContactRecord({
    ...source,
    id,
    displayName,
  })
}

/**
 * Parses and validates an imported `.json` text payload into a normalized `JsonExportBundle`.
 * Throws descriptive errors when JSON syntax or required contact fields are invalid.
 * @param {string} rawText
 * @param {{ maxBytes?: number }} [options]
 * @returns {JsonExportBundle}
 */
export function parseAndValidateImportJson(rawText, options = {}) {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    throw new Error('The selected file is empty.')
  }

  const maxBytes =
    typeof options.maxBytes === 'number' &&
    Number.isFinite(options.maxBytes) &&
    options.maxBytes > 0
      ? options.maxBytes
      : MAX_IMPORT_FILE_BYTES

  // Use UTF-8 byte length for a more accurate size guard than string length.
  const byteLength = new TextEncoder().encode(rawText).length
  if (byteLength > maxBytes) {
    throw new Error(`Import file is too large (max ${Math.floor(maxBytes / (1024 * 1024))} MB).`)
  }

  let parsed
  try {
    parsed = JSON.parse(rawText)
  } catch {
    throw new Error('Invalid JSON file. Could not parse file contents.')
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Invalid backup format. Expected a JSON object.')
  }

  if (parsed.schemaVersion !== undefined) {
    if (
      typeof parsed.schemaVersion !== 'number' ||
      !Number.isInteger(parsed.schemaVersion) ||
      !SUPPORTED_SCHEMA_VERSIONS.has(parsed.schemaVersion)
    ) {
      throw new Error(
        `Unsupported backup schemaVersion. Supported: ${[...SUPPORTED_SCHEMA_VERSIONS].join(', ')}.`,
      )
    }
  }

  if (!Array.isArray(parsed.contacts)) {
    throw new Error('Invalid backup format. Missing "contacts" array.')
  }
  if (parsed.contacts.length > MAX_IMPORT_CONTACTS) {
    throw new Error(`Import file has too many contacts (max ${MAX_IMPORT_CONTACTS}).`)
  }

  if (parsed.tags !== undefined && !Array.isArray(parsed.tags)) {
    throw new Error('Invalid backup format. "tags" must be an array when provided.')
  }
  const rawTags = Array.isArray(parsed.tags) ? parsed.tags : []
  if (rawTags.length > MAX_IMPORT_TAGS) {
    throw new Error(`Import file has too many tags (max ${MAX_IMPORT_TAGS}).`)
  }
  for (let i = 0; i < rawTags.length; i += 1) {
    ensureBoundedString(rawTags[i], `Tag at index ${i}`, 200)
  }

  /** @type {Contact[]} */
  const validatedContacts = []
  const seenIds = new Set()

  for (let i = 0; i < parsed.contacts.length; i += 1) {
    const normalized = validateAndNormalizeImportedContact(parsed.contacts[i], i)
    if (seenIds.has(normalized.id)) {
      throw new Error(`Duplicate contact id "${normalized.id}" found in import file.`)
    }
    seenIds.add(normalized.id)
    validatedContacts.push(normalized)
  }

  const bundleTags = normalizeTagsCollection([
    ...rawTags,
    ...validatedContacts.flatMap((c) => c.tags),
  ])

  return {
    schemaVersion: parsed.schemaVersion ?? CONTACT_SCHEMA_VERSION,
    exportedAt:
      typeof parsed.exportedAt === 'string'
        ? ensureBoundedString(parsed.exportedAt, 'exportedAt', 200)
        : '',
    tags: bundleTags,
    contacts: validatedContacts,
  }
}

/**
 * Normalizes a Contact into a canonical comparable structure ignoring `updatedAt` and sub-item IDs
 * so purely technical metadata differences do not trigger false conflict diffs.
 * @param {Contact} contact
 */
function canonicalizeForDiff(contact) {
  const cleanPhones = (phones) =>
    (Array.isArray(phones) ? phones : []).map((p) => ({
      label: String(p?.label ?? '').trim(),
      countryCode: String(p?.countryCode ?? '').trim(),
      number: String(p?.number ?? '').trim(),
    }))

  const cleanEmails = (emails) =>
    (Array.isArray(emails) ? emails : []).map((e) => ({
      label: String(e?.label ?? '').trim(),
      address: String(e?.address ?? '').trim(),
    }))

  const cleanEmergency = (list) =>
    (Array.isArray(list) ? list : []).map((ec) => ({
      linkedContactId: String(ec?.linkedContactId ?? '').trim(),
      name: String(ec?.name ?? '').trim(),
      relationship: String(ec?.relationship ?? '').trim(),
      email: String(ec?.email ?? '').trim(),
      phones: cleanPhones(ec?.phones),
    }))

  return {
    displayName: String(contact.displayName ?? '').trim(),
    firstName: String(contact.firstName ?? '').trim(),
    middleName: String(contact.middleName ?? '').trim(),
    lastName: String(contact.lastName ?? '').trim(),
    dateOfBirth: String(contact.dateOfBirth ?? '').trim(),
    phones: cleanPhones(contact.phones),
    emails: cleanEmails(contact.emails),
    address: String(contact.address ?? '').trim(),
    gpsCoordinates: String(contact.gpsCoordinates ?? '').trim(),
    medicalNotes: String(contact.medicalNotes ?? '').trim(),
    additionalNotes: String(contact.additionalNotes ?? '').trim(),
    tags: normalizeTagsCollection(contact.tags),
    emergencyContacts: cleanEmergency(contact.emergencyContacts),
  }
}

/**
 * Formats an array of PhoneEntry objects into readable multi-line text for diff display.
 * @param {Array<{ label: string, countryCode: string, number: string }>} phones
 * @returns {string}
 */
function formatPhonesForDiff(phones) {
  if (!phones.length) return ''
  return phones
    .map((p) => {
      const formatted = formatPhoneDisplay(p) || p.number
      return p.label ? `${p.label}: ${formatted}` : formatted
    })
    .filter(Boolean)
    .join('\n')
}

/**
 * Formats an array of EmailEntry objects into readable multi-line text for diff display.
 * @param {Array<{ label: string, address: string }>} emails
 * @returns {string}
 */
function formatEmailsForDiff(emails) {
  if (!emails.length) return ''
  return emails
    .map((e) => (e.label ? `${e.label}: ${e.address}` : e.address))
    .filter(Boolean)
    .join('\n')
}

/**
 * @param {unknown} value
 * @returns {string}
 */
function cleanText(value) {
  return String(value ?? '').trim()
}

/**
 * Formats an array of EmergencyContact objects into readable multi-line text for diff display.
 * Resolves linked entries for display when a matching source contact exists; falls back to snapshot.
 * @param {Array<{ linkedContactId?: string, name: string, relationship: string, email: string, phones: Array<{ label: string, countryCode: string, number: string }> }>} list
 * @param {Map<string, Contact> | null} [contactsById]
 * @returns {string}
 */
function formatEmergencyForDiff(list, contactsById = null) {
  if (!list.length) return ''
  return list
    .map((ec) => {
      const linkedContactId = cleanText(ec?.linkedContactId)
      let name = cleanText(ec?.name)
      let email = cleanText(ec?.email)
      let phones = Array.isArray(ec?.phones) ? ec.phones : []
      let linkedLabel = ''

      if (linkedContactId && contactsById instanceof Map) {
        const resolved = resolveEmergencyContact(
          {
            id: '',
            linkedContactId,
            name,
            relationship: cleanText(ec?.relationship),
            email,
            phones,
          },
          contactsById,
        )
        name = cleanText(resolved.name) || name
        email = cleanText(resolved.email) || email
        phones = Array.isArray(resolved.phones) ? resolved.phones : phones
        if (!resolved.linkMissing) {
          linkedLabel = `[Linked: ${name || linkedContactId}] `
        }
      }

      const relationship = cleanText(ec?.relationship)
      const headerBase = relationship ? `${name || '—'} (${relationship})` : name || '—'
      const header = `${linkedLabel}${headerBase}`
      const phoneList = phones
        .map((p) => formatPhoneDisplay(p) || cleanText(p?.number))
        .filter(Boolean)
        .join(', ')
      return [header, email, phoneList].filter(Boolean).join(' • ')
    })
    .join('\n')
}

/**
 * Computes field-level diffs between an existing local Contact and an incoming Contact,
 * returning only fields whose values differ.
 * @param {Contact} existing
 * @param {Contact} incoming
 * @param {{ contactsById?: Map<string, Contact> | null }} [options]
 * @returns {ContactFieldDiff[]}
 */
export function computeContactDiffs(existing, incoming, options = {}) {
  const left = canonicalizeForDiff(existing)
  const right = canonicalizeForDiff(incoming)
  const contactsById = options?.contactsById instanceof Map ? options.contactsById : null

  /** @type {ContactFieldDiff[]} */
  const diffs = []

  const scalarKeys = /** @type {const} */ ([
    'displayName',
    'firstName',
    'middleName',
    'lastName',
    'dateOfBirth',
    'address',
    'gpsCoordinates',
    'medicalNotes',
    'additionalNotes',
  ])

  for (const key of scalarKeys) {
    if (left[key] !== right[key]) {
      diffs.push({
        fieldKey: key,
        existingValue: left[key],
        incomingValue: right[key],
      })
    }
  }

  if (JSON.stringify(left.phones) !== JSON.stringify(right.phones)) {
    diffs.push({
      fieldKey: 'phones',
      existingValue: formatPhonesForDiff(left.phones),
      incomingValue: formatPhonesForDiff(right.phones),
    })
  }

  if (JSON.stringify(left.emails) !== JSON.stringify(right.emails)) {
    diffs.push({
      fieldKey: 'emails',
      existingValue: formatEmailsForDiff(left.emails),
      incomingValue: formatEmailsForDiff(right.emails),
    })
  }

  if (JSON.stringify(left.tags) !== JSON.stringify(right.tags)) {
    diffs.push({
      fieldKey: 'tags',
      existingValue: left.tags.map(formatTagLabel).join(', '),
      incomingValue: right.tags.map(formatTagLabel).join(', '),
    })
  }

  if (JSON.stringify(left.emergencyContacts) !== JSON.stringify(right.emergencyContacts)) {
    diffs.push({
      fieldKey: 'emergencyContacts',
      existingValue: formatEmergencyForDiff(left.emergencyContacts, contactsById),
      incomingValue: formatEmergencyForDiff(right.emergencyContacts, contactsById),
    })
  }

  return diffs
}

/**
 * Compares local vs incoming `updatedAt` UUIDv7 timestamps chronologically.
 * @param {string} existingUpdatedAt
 * @param {string} incomingUpdatedAt
 * @returns {{
 *   newerSide: 'incoming-newer' | 'existing-newer' | 'same-or-unknown',
 *   existingTimestamp: number | null,
 *   incomingTimestamp: number | null
 * }}
 */
export function compareUpdatedAtVersions(existingUpdatedAt, incomingUpdatedAt) {
  const existingTimestamp = extractUuidV7Timestamp(existingUpdatedAt)
  const incomingTimestamp = extractUuidV7Timestamp(incomingUpdatedAt)

  if (existingTimestamp !== null && incomingTimestamp !== null) {
    if (incomingTimestamp > existingTimestamp) {
      return { newerSide: 'incoming-newer', existingTimestamp, incomingTimestamp }
    }
    if (existingTimestamp > incomingTimestamp) {
      return { newerSide: 'existing-newer', existingTimestamp, incomingTimestamp }
    }
    return { newerSide: 'same-or-unknown', existingTimestamp, incomingTimestamp }
  }

  const cmp = compareUuidV7(existingUpdatedAt, incomingUpdatedAt)
  if (cmp === -1 && incomingUpdatedAt) {
    return { newerSide: 'incoming-newer', existingTimestamp, incomingTimestamp }
  }
  if (cmp === 1 && existingUpdatedAt) {
    return { newerSide: 'existing-newer', existingTimestamp, incomingTimestamp }
  }
  return { newerSide: 'same-or-unknown', existingTimestamp, incomingTimestamp }
}

/**
 * Categorizes incoming contacts against existing local contacts into New, Unchanged, and Modified.
 * @param {JsonExportBundle} incomingBundle
 * @param {Contact[]} existingContacts
 * @returns {ImportAnalysisResult}
 */
export function analyzeImportBundle(incomingBundle, existingContacts) {
  const normalizedExisting = (Array.isArray(existingContacts) ? existingContacts : []).map((c) =>
    normalizeContactRecord(c),
  )
  const existingById = new Map(normalizedExisting.map((c) => [c.id, c]))

  // Merge existing + incoming for diff display resolution (incoming overlay helps same-bundle links).
  const normalizedIncoming = Array.isArray(incomingBundle?.contacts)
    ? incomingBundle.contacts.map((c) => normalizeContactRecord(c))
    : []
  const contactsById = buildContactsById([...normalizedExisting, ...normalizedIncoming])

  /** @type {Contact[]} */
  const newContacts = []
  /** @type {Contact[]} */
  const unchangedContacts = []
  /** @type {ModifiedContactReviewItem[]} */
  const modifiedContacts = []

  for (const rawIncoming of incomingBundle.contacts) {
    const incoming = normalizeContactRecord(rawIncoming)
    const existing = existingById.get(incoming.id)

    if (!existing) {
      newContacts.push(
        normalizeContactRecord({
          ...incoming,
          updatedAt: incoming.updatedAt || generateUuidV7(),
        }),
      )
      continue
    }

    const diffs = computeContactDiffs(existing, incoming, { contactsById })
    if (diffs.length === 0) {
      unchangedContacts.push(incoming)
      continue
    }

    const versionInfo = compareUpdatedAtVersions(existing.updatedAt, incoming.updatedAt)
    modifiedContacts.push({
      id: incoming.id,
      existing,
      incoming: normalizeContactRecord({
        ...incoming,
        updatedAt: incoming.updatedAt || generateUuidV7(),
      }),
      diffs,
      ...versionInfo,
    })
  }

  return {
    newContacts,
    unchangedContacts,
    modifiedContacts,
    bundleTags: normalizeTagsCollection(incomingBundle.tags),
  }
}

/**
 * Computes which new normalized tags need to be added to `existingTags` for an import commit.
 * Includes tags from accepted contacts (and standalone bundle tags not solely introduced by skipped records).
 * @param {Object} params
 * @param {Contact[]} params.newContacts
 * @param {Contact[]} params.acceptedUpdates
 * @param {Contact[]} params.skippedUpdates
 * @param {string[]} params.bundleTags
 * @param {string[]} params.existingTags
 * @returns {string[]}
 */
export function computeNewTagsToSync({
  newContacts,
  acceptedUpdates,
  skippedUpdates = [],
  bundleTags = [],
  existingTags = [],
}) {
  const existingSet = new Set(normalizeTagsCollection(existingTags))
  const acceptedContacts = [...newContacts, ...acceptedUpdates]
  const acceptedTagSet = new Set(acceptedContacts.flatMap((c) => normalizeTagsCollection(c.tags)))
  const skippedOnlyTagSet = new Set(skippedUpdates.flatMap((c) => normalizeTagsCollection(c.tags)))

  const candidateTags = normalizeTagsCollection([
    ...acceptedTagSet,
    ...bundleTags.filter((tag) => acceptedTagSet.has(tag) || !skippedOnlyTagSet.has(tag)),
  ])

  return candidateTags.filter((tag) => !existingSet.has(tag))
}

/**
 * Helper re-exported for consistent legal name display in diff headers.
 */
export { formatLegalName }
