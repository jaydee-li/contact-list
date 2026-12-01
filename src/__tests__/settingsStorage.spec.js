import { describe, it, expect, beforeEach } from 'vitest'
import {
  DEFAULT_SETTINGS,
  loadSettings,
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
})
