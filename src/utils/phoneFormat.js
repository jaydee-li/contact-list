/**
 * @fileoverview Phone number formatting and sanitized external communication link builders.
 */

/** @typedef {import('../types/models.js').PhoneEntry} PhoneEntry */

/**
 * Standard dialing country code options shared across Settings and Contact Form dropdowns.
 * @type {ReadonlyArray<{ code: string, label: string }>}
 */
export const COUNTRY_CODE_OPTIONS = Object.freeze([
  { code: '670', label: 'Timor-Leste (+670)' },
  { code: '62', label: 'Indonesia (+62)' },
  { code: '61', label: 'Australia (+61)' },
  { code: '64', label: 'New Zealand (+64)' },
  { code: '65', label: 'Singapore (+65)' },
  { code: '63', label: 'Philippines (+63)' },
  { code: '60', label: 'Malaysia (+60)' },
  { code: '351', label: 'Portugal (+351)' },
  { code: '44', label: 'United Kingdom (+44)' },
  { code: '1', label: 'United States / Canada (+1)' },
])

/**
 * Extracts only ASCII digits from an arbitrary string.
 * @param {unknown} raw
 * @returns {string}
 */
export function extractDigits(raw) {
  return String(raw ?? '').replace(/\D/g, '')
}

/**
 * Normalizes a dialing country code to digits only (without leading '+').
 * @param {unknown} countryCode
 * @param {string} [fallback='670']
 * @returns {string}
 */
export function normalizeCountryCode(countryCode, fallback = '670') {
  const digits = extractDigits(countryCode)
  return digits || extractDigits(fallback)
}

/**
 * Strips leading zeros from a digit string for international E.164 / WhatsApp links.
 * @param {string} digits
 * @returns {string}
 */
export function stripLeadingZeros(digits) {
  return String(digits ?? '').replace(/^0+/, '')
}

/**
 * Resolves the sanitized international digit parts for a phone entry.
 * Returns `null` when the phone entry has no usable number digits.
 * @param {Partial<PhoneEntry> | null | undefined} phone
 * @param {string} [defaultCountryCode='670']
 * @returns {{ countryCode: string, localDigits: string, e164Digits: string } | null}
 */
function resolvePhoneParts(phone, defaultCountryCode = '670') {
  if (!phone || typeof phone !== 'object') return null

  const localDigits = extractDigits(phone.number)
  if (!localDigits) return null

  const countryCode = normalizeCountryCode(phone.countryCode, defaultCountryCode)
  const normalizedLocal = stripLeadingZeros(localDigits) || localDigits
  const e164Digits = `${countryCode}${normalizedLocal}`

  return {
    countryCode,
    localDigits,
    e164Digits,
  }
}

/**
 * Formats a phone entry for readable UI display (e.g., `"+670 7723 4567"`).
 * Returns an empty string when no number is present.
 * @param {Partial<PhoneEntry> | null | undefined} phone
 * @param {string} [defaultCountryCode='670']
 * @returns {string}
 */
export function formatPhoneDisplay(phone, defaultCountryCode = '670') {
  if (!phone || typeof phone !== 'object') return ''

  const rawNumber = String(phone.number ?? '').trim()
  if (!extractDigits(rawNumber)) return ''

  const countryCode = normalizeCountryCode(phone.countryCode, defaultCountryCode)
  return countryCode ? `+${countryCode} ${rawNumber}` : rawNumber
}

/**
 * Builds a sanitized `tel:+...` URI, or `''` if the phone number is empty.
 * @param {Partial<PhoneEntry> | null | undefined} phone
 * @param {string} [defaultCountryCode='670']
 * @returns {string}
 */
export function buildCallLink(phone, defaultCountryCode = '670') {
  const parts = resolvePhoneParts(phone, defaultCountryCode)
  return parts ? `tel:+${parts.e164Digits}` : ''
}

/**
 * Builds a sanitized `sms:+...` URI, or `''` if the phone number is empty.
 * @param {Partial<PhoneEntry> | null | undefined} phone
 * @param {string} [defaultCountryCode='670']
 * @returns {string}
 */
export function buildSmsLink(phone, defaultCountryCode = '670') {
  const parts = resolvePhoneParts(phone, defaultCountryCode)
  return parts ? `sms:+${parts.e164Digits}` : ''
}

/**
 * Builds a sanitized `https://wa.me/<countryCode><digits>` link with leading zeros stripped.
 * Returns `''` if the phone number has no non-zero digits.
 * @param {Partial<PhoneEntry> | null | undefined} phone
 * @param {string} [defaultCountryCode='670']
 * @returns {string}
 */
export function buildWhatsAppLink(phone, defaultCountryCode = '670') {
  if (!phone || typeof phone !== 'object') return ''

  const localDigits = stripLeadingZeros(extractDigits(phone.number))
  if (!localDigits) return ''

  const countryCode = normalizeCountryCode(phone.countryCode, defaultCountryCode)
  return `https://wa.me/${countryCode}${localDigits}`
}

/**
 * Builds a sanitized `mailto:` URI for an email address, or `''` if invalid/empty.
 * Rejects whitespace, control characters, and query injection characters (`?`, `&`).
 * @param {unknown} emailAddress
 * @returns {string}
 */
export function buildMailtoLink(emailAddress) {
  const trimmed = String(emailAddress ?? '').trim()
  if (!trimmed) return ''
  if (/[\s?&#\r\n]/.test(trimmed)) return ''
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return ''
  return `mailto:${trimmed}`
}
