import { describe, it, expect, beforeEach } from 'vitest'
import {
  DEFAULT_SETTINGS,
  loadSettings,
  loadCustomCountryCodes,
  saveCustomCountryCode,
  setLocale,
  setBaseColor,
  setColorMode,
  setDefaultGroup,
  setDefaultCountryCode,
  resetAllSettings,
} from '../services/settingsStorage.js'

describe('settingsStorage service', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('returns default settings when localStorage is empty', () => {
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS)
  })

  it('persists normalized device settings and resets them cleanly', () => {
    setLocale('tet')
    setBaseColor(' #1A2B3C ')
    setColorMode('light')
    setDefaultGroup('  Bidau ')
    setDefaultCountryCode('+64')

    expect(loadSettings()).toEqual({
      locale: 'tet',
      baseColor: '#1a2b3c',
      colorMode: 'light',
      defaultGroup: 'bidau',
      defaultCountryCode: '64',
    })

    resetAllSettings()
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS)
  })

  it('persists custom country codes (deduped, digits-only) and clears them on reset', () => {
    expect(saveCustomCountryCode('+886')).toEqual(['886'])
    expect(saveCustomCountryCode('886')).toEqual(['886'])
    expect(saveCustomCountryCode('1')).toEqual(['886']) // preset, not stored as custom
    expect(saveCustomCountryCode('  +49 ')).toEqual(['886', '49'])
    expect(loadCustomCountryCodes()).toEqual(['886', '49'])

    resetAllSettings()
    expect(loadCustomCountryCodes()).toEqual([])
  })
})
