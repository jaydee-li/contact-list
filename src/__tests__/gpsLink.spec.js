import { describe, it, expect } from 'vitest'
import { parseGpsCoordinates, buildGpsLink } from '../utils/gpsLink.js'

describe('gpsLink utilities', () => {
  it('parses valid decimal coordinates and rejects out-of-range values', () => {
    expect(parseGpsCoordinates(' -8.556856 ,  125.560314 ')).toEqual({
      lat: -8.556856,
      lng: 125.560314,
      formatted: '-8.556856, 125.560314',
    })
    expect(parseGpsCoordinates('')).toBeNull()
    expect(parseGpsCoordinates('95, 125')).toBeNull()
    expect(parseGpsCoordinates('-8.55, 200')).toBeNull()
    expect(parseGpsCoordinates('abc, def')).toBeNull()
  })

  it('generates geo: URI on mobile and Google Maps URL on desktop', () => {
    const androidUa = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Mobile'
    const desktopUa = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'

    expect(buildGpsLink('-8.556856, 125.560314', androidUa)).toBe(
      'geo:-8.556856,125.560314?q=-8.556856,125.560314',
    )
    expect(buildGpsLink('-8.556856, 125.560314', desktopUa)).toBe(
      'https://www.google.com/maps/search/?api=1&query=-8.556856,125.560314',
    )
    expect(buildGpsLink('invalid', desktopUa)).toBe('')
  })
})
