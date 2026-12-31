/**
 * @fileoverview Reactive single-color theme composable syncing settingsStorage,
 * colorEngine, and document root CSS custom properties.
 */

import { computed, ref } from 'vue'
import { computeThemePalette, normalizeHex } from '../utils/colorEngine.js'
import {
  DEFAULT_SETTINGS,
  loadSettings,
  setBaseColor as persistBaseColor,
  setColorMode as persistColorMode,
} from '../services/settingsStorage.js'

/** @typedef {import('../services/settingsStorage.js').ColorMode} ColorMode */
/** @typedef {import('../utils/colorEngine.js').ThemePalette} ThemePalette */

const THEME_CSS_PROPS = [
  '--bg-color',
  '--text-color',
  '--text-muted',
  '--surface-color',
  '--border-color',
  '--accent-color',
  '--accent-text',
]

const initialSettings = loadSettings()
const baseColorState = ref(initialSettings.baseColor)
const colorModeState = ref(initialSettings.colorMode)

/**
 * Checks whether the current browser supports CSS Color 5 `contrast-color()` and relative `oklch()`.
 * @returns {boolean}
 */
function supportsCssDynamicTheme() {
  if (typeof CSS === 'undefined' || typeof CSS.supports !== 'function') {
    return false
  }
  return (
    CSS.supports('color', 'oklch(from #000 l c h)') && CSS.supports('color', 'contrast-color(#000)')
  )
}

/**
 * Applies the active theme palette onto `document.documentElement`.
 * Uses CSS Color 5 derivation in `variables.css` when supported by the browser,
 * and falls back to the JS `colorEngine` palette in older environments.
 * Also syncs browser chrome (`meta[name="theme-color"]`) and root background color.
 * @param {string} baseColor
 * @param {ColorMode} colorMode
 */
export function applyThemeToDocument(baseColor, colorMode) {
  if (typeof document === 'undefined') return

  const root = document.documentElement
  const palette = computeThemePalette(baseColor, colorMode)
  const hasCustomBase = Boolean(normalizeHex(baseColor))

  root.dataset.theme = hasCustomBase ? palette.colorMode : colorMode === 'light' ? 'light' : 'dark'
  root.style.colorScheme = palette.colorMode
  root.style.backgroundColor = palette['--bg-color']

  const themeColorMeta = document.querySelector('meta[name="theme-color"]')
  if (themeColorMeta) {
    themeColorMeta.setAttribute('content', palette['--bg-color'])
  }

  if (supportsCssDynamicTheme()) {
    for (const prop of THEME_CSS_PROPS) {
      root.style.removeProperty(prop)
    }
    if (hasCustomBase) {
      root.style.setProperty('--bg-color', palette['--bg-color'])
    }
    return
  }

  for (const prop of THEME_CSS_PROPS) {
    root.style.setProperty(prop, palette[prop])
  }
}

/**
 * Provides reactive theme state, derived palette, and persistence actions.
 */
export function useTheme() {
  const baseColor = computed(() => baseColorState.value)
  const colorMode = computed(() => colorModeState.value)
  const palette = computed(() => computeThemePalette(baseColorState.value, colorModeState.value))

  /**
   * Updates the custom base color (pass `''` to clear and revert to fallback mode).
   * @param {string} nextBaseColor
   */
  function setBaseColor(nextBaseColor) {
    const normalized = nextBaseColor ? (normalizeHex(nextBaseColor) ?? '') : ''
    baseColorState.value = normalized
    persistBaseColor(normalized)
    applyThemeToDocument(baseColorState.value, colorModeState.value)
  }

  /**
   * Updates the light/dark fallback color mode used when no custom base color is active.
   * @param {ColorMode} nextMode
   */
  function setColorMode(nextMode) {
    const normalized = nextMode === 'light' ? 'light' : 'dark'
    colorModeState.value = normalized
    persistColorMode(normalized)
    applyThemeToDocument(baseColorState.value, colorModeState.value)
  }

  /**
   * Applies the current theme state to the document root.
   */
  function applyTheme() {
    applyThemeToDocument(baseColorState.value, colorModeState.value)
  }

  /**
   * Resets in-memory theme state to defaults and reapplies CSS variables.
   */
  function resetTheme() {
    baseColorState.value = DEFAULT_SETTINGS.baseColor
    colorModeState.value = DEFAULT_SETTINGS.colorMode
    applyThemeToDocument(baseColorState.value, colorModeState.value)
  }

  return {
    baseColor,
    colorMode,
    palette,
    setBaseColor,
    setColorMode,
    applyTheme,
    resetTheme,
  }
}
