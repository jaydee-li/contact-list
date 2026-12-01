/**
 * @fileoverview RFC 9562 UUIDv7 generation, validation, and chronological comparison helpers.
 */

import { v7 as uuidv7, validate as validateUuid, version as uuidVersion } from 'uuid'

/**
 * Generates a new RFC 9562 UUIDv7 string.
 * @returns {string}
 */
export function generateUuidV7() {
  return uuidv7()
}

/**
 * Checks whether a value is a syntactically valid UUID string.
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidUuid(value) {
  return typeof value === 'string' && validateUuid(value)
}

/**
 * Extracts the 48-bit Unix epoch millisecond timestamp from a UUIDv7 string.
 * Returns `null` if the input is not a valid UUIDv7.
 * @param {unknown} uuid
 * @returns {number | null}
 */
export function extractUuidV7Timestamp(uuid) {
  if (typeof uuid !== 'string' || !validateUuid(uuid) || uuidVersion(uuid) !== 7) {
    return null
  }
  const hex = uuid.replace(/-/g, '').slice(0, 12)
  const timestamp = Number.parseInt(hex, 16)
  return Number.isFinite(timestamp) ? timestamp : null
}

/**
 * Compares two UUIDv7 strings chronologically (oldest first).
 * Falls back to lexicographical ordering when timestamps match or are unavailable.
 * @param {string} a
 * @param {string} b
 * @returns {-1 | 0 | 1}
 */
export function compareUuidV7(a, b) {
  const tsA = extractUuidV7Timestamp(a)
  const tsB = extractUuidV7Timestamp(b)

  if (tsA !== null && tsB !== null && tsA !== tsB) {
    return tsA < tsB ? -1 : 1
  }

  const strA = String(a ?? '')
  const strB = String(b ?? '')
  if (strA === strB) return 0
  return strA < strB ? -1 : 1
}
