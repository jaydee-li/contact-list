/**
 * @fileoverview Single-color dynamic theme engine implementing WCAG luminance,
 * surface/border mixing, and 180-degree opposite-hue clamped accent calculation.
 */

export const DEFAULT_DARK_BASE = '#162b4c'
export const DEFAULT_LIGHT_BASE = '#e6eef8'
export const LIGHT_TEXT_HEX = '#ffffff'
export const DARK_TEXT_HEX = '#0f172a'

/**
 * @typedef {Object} ThemePalette
 * @property {string} baseColor
 * @property {'dark' | 'light'} colorMode
 * @property {string} '--bg-color'
 * @property {string} '--text-color'
 * @property {string} '--text-muted'
 * @property {string} '--surface-color'
 * @property {string} '--border-color'
 * @property {string} '--accent-color'
 * @property {string} '--accent-text'
 */

/**
 * Clamps a number between `min` and `max`.
 * @param {number} value
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

/**
 * Normalizes a 3-digit or 6-digit hex color string to lowercase `#rrggbb`.
 * Returns `null` if invalid.
 * @param {unknown} raw
 * @returns {string | null}
 */
export function normalizeHex(raw) {
  if (typeof raw !== 'string') return null
  const trimmed = raw.trim().toLowerCase()
  const match3 = /^#([0-9a-f]{3})$/.exec(trimmed)
  if (match3) {
    const [r, g, b] = match3[1]
    return `#${r}${r}${g}${g}${b}${b}`
  }
  const match6 = /^#([0-9a-f]{6})$/.exec(trimmed)
  return match6 ? `#${match6[1]}` : null
}

/**
 * Converts a `#rrggbb` hex string to `{ r, g, b }` channels (`0..255`).
 * @param {string} hex
 * @returns {{ r: number, g: number, b: number }}
 */
export function hexToRgb(hex) {
  const normalized = normalizeHex(hex) ?? DEFAULT_DARK_BASE
  const intVal = Number.parseInt(normalized.slice(1), 16)
  return {
    r: (intVal >> 16) & 255,
    g: (intVal >> 8) & 255,
    b: intVal & 255,
  }
}

/**
 * Converts `{ r, g, b }` channels (`0..255`) to lowercase `#rrggbb`.
 * @param {{ r: number, g: number, b: number }} rgb
 * @returns {string}
 */
export function rgbToHex({ r, g, b }) {
  const toHex = (channel) => clamp(Math.round(channel), 0, 255).toString(16).padStart(2, '0')
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`
}

/**
 * Calculates WCAG 2.x relative luminance (`0..1`) for a hex color.
 * @param {string} hex
 * @returns {number}
 */
export function getRelativeLuminance(hex) {
  const { r, g, b } = hexToRgb(hex)
  const linearize = (channel) => {
    const srgb = channel / 255
    return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b)
}

/**
 * Mixes two hex colors in sRGB space (`weightA` in `0..1` for `hexA`).
 * @param {string} hexA
 * @param {string} hexB
 * @param {number} weightA
 * @returns {string}
 */
export function mixHexColors(hexA, hexB, weightA) {
  const wA = clamp(weightA, 0, 1)
  const wB = 1 - wA
  const a = hexToRgb(hexA)
  const b = hexToRgb(hexB)
  return rgbToHex({
    r: a.r * wA + b.r * wB,
    g: a.g * wA + b.g * wB,
    b: a.b * wA + b.b * wB,
  })
}

/**
 * Converts `{ r, g, b }` (`0..255`) to HSL (`h: 0..360`, `s: 0..100`, `l: 0..100`).
 * @param {{ r: number, g: number, b: number }} rgb
 * @returns {{ h: number, s: number, l: number }}
 */
export function rgbToHsl({ r, g, b }) {
  const rn = r / 255
  const gn = g / 255
  const bn = b / 255
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  const delta = max - min
  const l = (max + min) / 2

  if (delta === 0) {
    return { h: 0, s: 0, l: l * 100 }
  }

  const s = l > 0.5 ? delta / (2 - max - min) : delta / (max + min)
  let h
  if (max === rn) {
    h = (gn - bn) / delta + (gn < bn ? 6 : 0)
  } else if (max === gn) {
    h = (bn - rn) / delta + 2
  } else {
    h = (rn - gn) / delta + 4
  }

  return {
    h: (h * 60) % 360,
    s: s * 100,
    l: l * 100,
  }
}

/**
 * Converts HSL (`h: 0..360`, `s: 0..100`, `l: 0..100`) to `{ r, g, b }` (`0..255`).
 * @param {{ h: number, s: number, l: number }} hsl
 * @returns {{ r: number, g: number, b: number }}
 */
export function hslToRgb({ h, s, l }) {
  const hn = ((h % 360) + 360) % 360
  const sn = clamp(s, 0, 100) / 100
  const ln = clamp(l, 0, 100) / 100

  if (sn === 0) {
    const gray = ln * 255
    return { r: gray, g: gray, b: gray }
  }

  const c = (1 - Math.abs(2 * ln - 1)) * sn
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1))
  const m = ln - c / 2

  let r1 = 0
  let g1 = 0
  let b1 = 0

  if (hn < 60) {
    r1 = c
    g1 = x
  } else if (hn < 120) {
    r1 = x
    g1 = c
  } else if (hn < 180) {
    g1 = c
    b1 = x
  } else if (hn < 240) {
    g1 = x
    b1 = c
  } else if (hn < 300) {
    r1 = x
    b1 = c
  } else {
    r1 = c
    b1 = x
  }

  return {
    r: (r1 + m) * 255,
    g: (g1 + m) * 255,
    b: (b1 + m) * 255,
  }
}

/**
 * Computes the 180-degree opposite-hue accent color with clamped saturation (55-85%)
 * and clamped lightness (42-58%) so highlights remain legible on any base color.
 * @param {string} baseHex
 * @returns {string}
 */
export function computeAccentColor(baseHex) {
  const hsl = rgbToHsl(hexToRgb(baseHex))
  const accentHsl = {
    h: (hsl.h + 180) % 360,
    s: clamp(hsl.s, 55, 85),
    l: clamp(hsl.l, 42, 58),
  }
  return rgbToHex(hslToRgb(accentHsl))
}

/**
 * Computes the full CSS custom-property palette from a base color and fallback mode.
 * @param {string} [baseColor='']
 * @param {'dark' | 'light'} [colorMode='dark']
 * @returns {ThemePalette}
 */
export function computeThemePalette(baseColor = '', colorMode = 'dark') {
  const resolvedMode = colorMode === 'light' ? 'light' : 'dark'
  const fallbackBase = resolvedMode === 'light' ? DEFAULT_LIGHT_BASE : DEFAULT_DARK_BASE
  const bg = normalizeHex(baseColor) ?? fallbackBase

  const luminance = getRelativeLuminance(bg)
  const text = luminance < 0.45 ? LIGHT_TEXT_HEX : DARK_TEXT_HEX
  const textMuted = mixHexColors(text, bg, 0.7)
  const surface = mixHexColors(text, bg, 0.08)
  const border = mixHexColors(text, bg, 0.18)
  const accent = computeAccentColor(bg)
  const accentText = getRelativeLuminance(accent) < 0.45 ? LIGHT_TEXT_HEX : DARK_TEXT_HEX

  return {
    baseColor: bg,
    colorMode: luminance < 0.45 ? 'dark' : 'light',
    '--bg-color': bg,
    '--text-color': text,
    '--text-muted': textMuted,
    '--surface-color': surface,
    '--border-color': border,
    '--accent-color': accent,
    '--accent-text': accentText,
  }
}
