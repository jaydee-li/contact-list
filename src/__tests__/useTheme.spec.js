/**
 * @fileoverview Tests for applyThemeToDocument theme mode, color-scheme, and meta[name="theme-color"] parity.
 */

import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { applyThemeToDocument } from '../composables/useTheme.js'

describe('useTheme / applyThemeToDocument', () => {
  /** @type {HTMLMetaElement} */
  let themeColorMeta

  beforeEach(() => {
    themeColorMeta = document.createElement('meta')
    themeColorMeta.setAttribute('name', 'theme-color')
    themeColorMeta.setAttribute('content', '#162b4c')
    document.head.appendChild(themeColorMeta)
  })

  afterEach(() => {
    themeColorMeta.remove()
    delete document.documentElement.dataset.theme
    document.documentElement.style.cssText = ''
  })

  it('applies dark fallback defaults when no custom base color is set', () => {
    applyThemeToDocument('', 'dark')

    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(document.documentElement.style.colorScheme).toBe('dark')
    expect(themeColorMeta.getAttribute('content')).toBe('#162b4c')
  })

  it('applies light fallback defaults when no custom base color is set', () => {
    applyThemeToDocument('', 'light')

    expect(document.documentElement.dataset.theme).toBe('light')
    expect(document.documentElement.style.colorScheme).toBe('light')
    expect(themeColorMeta.getAttribute('content')).toBe('#e6eef8')
  })

  it('derives light mode and colorScheme for a light custom base even when stored mode is dark', () => {
    applyThemeToDocument('#e6eef8', 'dark')

    expect(document.documentElement.dataset.theme).toBe('light')
    expect(document.documentElement.style.colorScheme).toBe('light')
    expect(themeColorMeta.getAttribute('content')).toBe('#e6eef8')
  })

  it('derives dark mode and colorScheme for a dark custom base even when stored mode is light', () => {
    applyThemeToDocument('#162b4c', 'light')

    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(document.documentElement.style.colorScheme).toBe('dark')
    expect(themeColorMeta.getAttribute('content')).toBe('#162b4c')
  })
})
