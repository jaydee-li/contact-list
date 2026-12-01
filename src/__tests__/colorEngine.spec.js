import { describe, it, expect } from 'vitest'
import {
  DEFAULT_DARK_BASE,
  DEFAULT_LIGHT_BASE,
  LIGHT_TEXT_HEX,
  DARK_TEXT_HEX,
  computeThemePalette,
  computeAccentColor,
  rgbToHsl,
  hexToRgb,
} from '../utils/colorEngine.js'

describe('colorEngine utilities', () => {
  it('computes high-contrast text and fallback bases for dark and light modes', () => {
    const darkPalette = computeThemePalette('', 'dark')
    expect(darkPalette['--bg-color']).toBe(DEFAULT_DARK_BASE)
    expect(darkPalette['--text-color']).toBe(LIGHT_TEXT_HEX)

    const lightPalette = computeThemePalette('', 'light')
    expect(lightPalette['--bg-color']).toBe(DEFAULT_LIGHT_BASE)
    expect(lightPalette['--text-color']).toBe(DARK_TEXT_HEX)
  })

  it('rotates accent hue by 180 degrees with clamped saturation and lightness', () => {
    const base = '#162b4c'
    const baseHsl = rgbToHsl(hexToRgb(base))
    const accent = computeAccentColor(base)
    const accentHsl = rgbToHsl(hexToRgb(accent))

    const expectedHue = (baseHsl.h + 180) % 360
    expect(Math.abs(accentHsl.h - expectedHue)).toBeLessThan(2)
    expect(accentHsl.s).toBeGreaterThanOrEqual(54)
    expect(accentHsl.s).toBeLessThanOrEqual(86)
    expect(accentHsl.l).toBeGreaterThanOrEqual(41)
    expect(accentHsl.l).toBeLessThanOrEqual(59)
  })
})
