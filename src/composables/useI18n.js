/**
 * @fileoverview Lightweight custom i18n composable supporting English (`en`) and Tetun Dili (`tet`).
 */

import { computed, ref } from 'vue'
import en from '../i18n/en.js'
import tet from '../i18n/tet.js'
import {
  DEFAULT_SETTINGS,
  getLocale,
  setLocale as persistLocale,
} from '../services/settingsStorage.js'

/** @typedef {import('../services/settingsStorage.js').SupportedLocale} SupportedLocale */

const dictionaries = { en, tet }

/** @type {import('vue').Ref<SupportedLocale>} */
const currentLocale = ref(getLocale())

/**
 * Synchronizes `<html lang>` with the active locale when a DOM is available.
 * @param {SupportedLocale} nextLocale
 */
function syncDocumentLang(nextLocale) {
  if (typeof document !== 'undefined') {
    document.documentElement.lang = nextLocale === 'tet' ? 'tet' : 'en'
  }
}

syncDocumentLang(currentLocale.value)

/**
 * Resolves a dot-delimited translation key from a dictionary object.
 * @param {Record<string, unknown>} dict
 * @param {string} key
 * @returns {string | undefined}
 */
function resolveKey(dict, key) {
  let cursor = dict
  for (const segment of key.split('.')) {
    if (cursor && typeof cursor === 'object' && segment in cursor) {
      cursor = cursor[segment]
    } else {
      return undefined
    }
  }
  return typeof cursor === 'string' ? cursor : undefined
}

/**
 * Provides reactive translation lookup and locale switching.
 * @returns {{
 *   locale: import('vue').ComputedRef<SupportedLocale>,
 *   setLocale: (nextLocale: SupportedLocale) => void,
 *   resetLocale: () => void,
 *   t: (key: string, params?: Record<string, string | number>) => string
 * }}
 */
export function useI18n() {
  const locale = computed(() => currentLocale.value)

  /**
   * Switches active locale and persists it to localStorage.
   * @param {SupportedLocale} nextLocale
   */
  function setLocale(nextLocale) {
    const normalized = nextLocale === 'tet' ? 'tet' : 'en'
    currentLocale.value = normalized
    persistLocale(normalized)
    syncDocumentLang(normalized)
  }

  /**
   * Resets the in-memory reactive locale to the default without writing to localStorage.
   */
  function resetLocale() {
    currentLocale.value = DEFAULT_SETTINGS.locale
    syncDocumentLang(DEFAULT_SETTINGS.locale)
  }

  /**
   * Looks up a localized string with optional `{token}` interpolation,
   * falling back to English and then the key itself.
   * @param {string} key
   * @param {Record<string, string | number>} [params]
   * @returns {string}
   */
  function t(key, params) {
    const activeDict = dictionaries[currentLocale.value] ?? dictionaries.en
    const template = resolveKey(activeDict, key) ?? resolveKey(dictionaries.en, key) ?? key
    if (!params) return template
    return template.replace(/\{(\w+)\}/g, (match, token) =>
      token in params ? String(params[token]) : match,
    )
  }

  return {
    locale,
    setLocale,
    resetLocale,
    t,
  }
}
