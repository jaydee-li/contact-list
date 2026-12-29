/**
 * @fileoverview LocalStorage persistence helpers for device UI preferences.
 * Strictly separated from IndexedDB domain data (`contacts` and `tags`).
 */

import { normalizeHex } from '../utils/colorEngine.js'
import { normalizeTagKey } from '../utils/contactSearch.js'
import {
  COUNTRY_CODE_OPTIONS,
  normalizeCountryCode,
  sanitizeCountryCodeInput,
} from '../utils/phoneFormat.js'

export const STORAGE_KEYS = Object.freeze({
  LOCALE: 'ocm_locale',
  BASE_COLOR: 'ocm_base_color',
  COLOR_MODE: 'ocm_color_mode',
  DEFAULT_GROUP: 'ocm_default_group',
  DEFAULT_COUNTRY_CODE: 'ocm_default_country_code',
  CUSTOM_COUNTRY_CODES: 'ocm_custom_country_codes',
  PWA_INSTALL_DISMISSED: 'ocm_pwa_install_dismissed',
  FIRST_RUN_TOUR_PROMPT_SEEN: 'ocm_first_run_tour_prompt_seen',
})

/** @typedef {'en' | 'tet'} SupportedLocale */
/** @typedef {'dark' | 'light'} ColorMode */

/**
 * @typedef {Object} AppSettings
 * @property {SupportedLocale} locale
 * @property {string} baseColor
 * @property {ColorMode} colorMode
 * @property {string} defaultGroup
 * @property {string} defaultCountryCode
 */

/** @type {AppSettings} */
export const DEFAULT_SETTINGS = Object.freeze({
  locale: 'en',
  baseColor: '',
  colorMode: 'dark',
  defaultGroup: '',
  defaultCountryCode: '670',
})

/**
 * Safely reads a string value from localStorage.
 * @param {string} key
 * @param {string} fallback
 * @returns {string}
 */
function readStorage(key, fallback) {
  try {
    const value = window.localStorage.getItem(key)
    return value !== null ? value : fallback
  } catch {
    return fallback
  }
}

/**
 * Safely writes a string value to localStorage.
 * @param {string} key
 * @param {string} value
 */
function writeStorage(key, value) {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // Ignore storage quota or private browsing errors gracefully
  }
}

/**
 * Reads the persisted UI locale (`'en'` or `'tet'`).
 * @returns {SupportedLocale}
 */
export function getLocale() {
  const saved = readStorage(STORAGE_KEYS.LOCALE, DEFAULT_SETTINGS.locale)
  return saved === 'tet' ? 'tet' : 'en'
}

/**
 * Persists the selected UI locale.
 * @param {SupportedLocale} locale
 */
export function setLocale(locale) {
  writeStorage(STORAGE_KEYS.LOCALE, locale === 'tet' ? 'tet' : 'en')
}

/**
 * Persists the user-selected base hex color (or `''` to use mode fallback).
 * @param {string} baseColor
 */
export function setBaseColor(baseColor) {
  const normalized = baseColor ? (normalizeHex(baseColor) ?? '') : ''
  writeStorage(STORAGE_KEYS.BASE_COLOR, normalized)
}

/**
 * Persists the fallback color mode (`'dark'` or `'light'`).
 * @param {ColorMode} colorMode
 */
export function setColorMode(colorMode) {
  writeStorage(STORAGE_KEYS.COLOR_MODE, colorMode === 'light' ? 'light' : 'dark')
}

/**
 * Persists the default startup tag filter (or `''` for all contacts).
 * @param {string} defaultGroup
 */
export function setDefaultGroup(defaultGroup) {
  writeStorage(STORAGE_KEYS.DEFAULT_GROUP, normalizeTagKey(defaultGroup))
}

/**
 * Persists the default dialing country code (digits only, e.g., `'670'`).
 * @param {string} defaultCountryCode
 */
export function setDefaultCountryCode(defaultCountryCode) {
  writeStorage(
    STORAGE_KEYS.DEFAULT_COUNTRY_CODE,
    normalizeCountryCode(defaultCountryCode, DEFAULT_SETTINGS.defaultCountryCode),
  )
}

/**
 * Normalizes and dedupes custom country codes for local persistence.
 * @param {unknown} raw
 * @returns {string[]}
 */
function normalizeCustomCountryCodes(raw) {
  if (!Array.isArray(raw)) return []
  /** @type {string[]} */
  const out = []
  const seen = new Set()
  for (const item of raw) {
    const code = sanitizeCountryCodeInput(item)
    if (!code || seen.has(code)) continue
    seen.add(code)
    out.push(code)
  }
  return out
}

/**
 * Loads saved custom dialing country codes (digits only).
 * @returns {string[]}
 */
export function loadCustomCountryCodes() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.CUSTOM_COUNTRY_CODES)
    if (!raw) return []
    return normalizeCustomCountryCodes(JSON.parse(raw))
  } catch {
    return []
  }
}

/**
 * Persists a custom dialing country code so it appears in country-code dropdowns.
 * Preset codes and empty values are ignored.
 * @param {unknown} code
 * @returns {string[]}
 */
export function saveCustomCountryCode(code) {
  const normalized = sanitizeCountryCodeInput(code)
  const current = loadCustomCountryCodes()
  if (!normalized) return current
  // avoid duplicating built-in presets in stored custom list
  const presets = new Set(COUNTRY_CODE_OPTIONS.map((opt) => opt.code))
  if (presets.has(normalized)) return current
  if (current.includes(normalized)) return current
  const next = [...current, normalized]
  try {
    window.localStorage.setItem(STORAGE_KEYS.CUSTOM_COUNTRY_CODES, JSON.stringify(next))
  } catch {
    // Ignore storage errors gracefully
  }
  return next
}

/**
 * Reads whether the PWA install prompt/toast was dismissed on this device.
 * @returns {boolean}
 */
export function getPwaInstallDismissed() {
  return readStorage(STORAGE_KEYS.PWA_INSTALL_DISMISSED, '0') === '1'
}

/**
 * Persists dismissal state for the PWA install prompt/toast.
 * @param {boolean} dismissed
 */
export function setPwaInstallDismissed(dismissed) {
  writeStorage(STORAGE_KEYS.PWA_INSTALL_DISMISSED, dismissed ? '1' : '0')
}

/** @typedef {'' | 'accepted' | 'dismissed'} FirstRunTourPromptState */

/**
 * Reads the first-run tutorial welcome prompt state.
 * @returns {FirstRunTourPromptState}
 */
export function getFirstRunTourPromptSeen() {
  const value = readStorage(STORAGE_KEYS.FIRST_RUN_TOUR_PROMPT_SEEN, '')
  return value === 'accepted' || value === 'dismissed' ? value : ''
}

/**
 * Persists the first-run tutorial welcome prompt state.
 * @param {FirstRunTourPromptState} state
 */
export function setFirstRunTourPromptSeen(state) {
  const next = state === 'accepted' || state === 'dismissed' ? state : ''
  writeStorage(STORAGE_KEYS.FIRST_RUN_TOUR_PROMPT_SEEN, next)
}

/**
 * Clears the first-run tutorial welcome prompt state so it can be shown again.
 */
export function clearFirstRunTourPromptSeen() {
  try {
    window.localStorage.removeItem(STORAGE_KEYS.FIRST_RUN_TOUR_PROMPT_SEEN)
  } catch {
    // Ignore storage access errors gracefully
  }
}

/**
 * Loads all device UI settings with defaults applied.
 * @returns {AppSettings}
 */
export function loadSettings() {
  const rawBase = readStorage(STORAGE_KEYS.BASE_COLOR, DEFAULT_SETTINGS.baseColor)
  const colorMode = readStorage(STORAGE_KEYS.COLOR_MODE, DEFAULT_SETTINGS.colorMode)
  const rawGroup = readStorage(STORAGE_KEYS.DEFAULT_GROUP, DEFAULT_SETTINGS.defaultGroup)
  const rawCountry = readStorage(
    STORAGE_KEYS.DEFAULT_COUNTRY_CODE,
    DEFAULT_SETTINGS.defaultCountryCode,
  )

  return {
    locale: getLocale(),
    baseColor: rawBase ? (normalizeHex(rawBase) ?? '') : '',
    colorMode: colorMode === 'light' ? 'light' : 'dark',
    defaultGroup: normalizeTagKey(rawGroup),
    defaultCountryCode: normalizeCountryCode(rawCountry, DEFAULT_SETTINGS.defaultCountryCode),
  }
}

/**
 * Clears all `ocm_*` device preference keys from localStorage.
 */
export function resetAllSettings() {
  try {
    for (const key of Object.values(STORAGE_KEYS)) {
      window.localStorage.removeItem(key)
    }
  } catch {
    // Ignore storage access errors gracefully
  }
}
