/**
 * @fileoverview Cross-platform GPS coordinate parser and map link generator.
 */

const MOBILE_UA_PATTERN = /android|webos|iphone|ipad|ipod|blackberry|iemobile|opera mini|mobile/i

/**
 * Parses a `"lat, lng"` coordinate string and validates geographic bounds.
 * Returns `null` when missing or invalid.
 * @param {unknown} rawCoords
 * @returns {{ lat: number, lng: number, formatted: string } | null}
 */
export function parseGpsCoordinates(rawCoords) {
  if (typeof rawCoords !== 'string') return null

  const trimmed = rawCoords.trim()
  if (!trimmed) return null

  const parts = trimmed.split(',')
  if (parts.length !== 2) return null

  const latStr = parts[0].trim()
  const lngStr = parts[1].trim()
  if (!latStr || !lngStr) return null

  const lat = Number(latStr)
  const lng = Number(lngStr)

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null

  return {
    lat,
    lng,
    formatted: `${lat}, ${lng}`,
  }
}

/**
 * Detects whether the current or provided user agent represents a mobile device.
 * @param {string} [userAgent]
 * @returns {boolean}
 */
export function isMobileDevice(userAgent) {
  const ua =
    typeof userAgent === 'string'
      ? userAgent
      : typeof navigator !== 'undefined'
        ? navigator.userAgent
        : ''
  return MOBILE_UA_PATTERN.test(ua)
}

/**
 * Builds a sanitized cross-platform GPS link:
 * - Mobile: `geo:<lat>,<lng>?q=<lat>,<lng>` (triggers native map app chooser)
 * - Desktop: `https://www.google.com/maps/search/?api=1&query=<lat>,<lng>`
 * Returns `''` if the coordinate string is empty or invalid.
 * @param {unknown} rawCoords
 * @param {string} [userAgent]
 * @returns {string}
 */
export function buildGpsLink(rawCoords, userAgent) {
  const parsed = parseGpsCoordinates(rawCoords)
  if (!parsed) return ''

  const { lat, lng } = parsed
  if (isMobileDevice(userAgent)) {
    return `geo:${lat},${lng}?q=${lat},${lng}`
  }

  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`
}
