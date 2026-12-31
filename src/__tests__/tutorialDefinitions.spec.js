/* global process */
import { describe, it, expect, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { TUTORIAL_DEFINITIONS, TUTORIAL_IDS, isTutorialId } from '../tutorials/definitions.js'
import en from '../i18n/en.js'
import tet from '../i18n/tet.js'

/**
 * Resolves a dot-delimited translation key from a dictionary.
 * @param {Record<string, unknown>} dict
 * @param {string} key
 * @returns {unknown}
 */
function resolveKey(dict, key) {
  let cursor = dict
  for (const segment of key.split('.')) {
    if (!cursor || typeof cursor !== 'object' || !(segment in cursor)) return undefined
    cursor = /** @type {Record<string, unknown>} */ (cursor)[segment]
  }
  return cursor
}

/**
 * Collects every leaf key path from a dictionary.
 * @param {Record<string, unknown>} dict
 * @param {string} [prefix]
 * @returns {string[]}
 */
function collectKeys(dict, prefix = '') {
  return Object.entries(dict).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key
    return value && typeof value === 'object' && !Array.isArray(value)
      ? collectKeys(/** @type {Record<string, unknown>} */ (value), path)
      : [path]
  })
}

/**
 * Creates a minimal tutorial context for `when` / `beforeShow` predicates.
 * @param {Record<string, unknown>} [overrides]
 */
function createContext(overrides = {}) {
  return {
    router: { currentRoute: { value: { name: 'home' } }, push: vi.fn() },
    t: (key) => String(resolveKey(en, key) ?? key),
    contactsStore: { contacts: [], hasLoaded: true },
    tagsStore: { tags: [], hasLoaded: true },
    uiStore: { selectedContactId: null, openContactDetail: vi.fn(), closeContactDetail: vi.fn() },
    isOnline: true,
    isStandalone: false,
    ...overrides,
  }
}

/**
 * Returns the ids of steps allowed for a given context.
 * @param {'overview' | 'add-contact' | 'find-contact' | 'backup-restore' | 'import-data'} id
 * @param {ReturnType<typeof createContext>} ctx
 * @returns {string[]}
 */
function allowedStepIds(id, ctx) {
  return TUTORIAL_DEFINITIONS[id]
    .getSteps()
    .filter((step) => (typeof step.when === 'function' ? Boolean(step.when(ctx)) : true))
    .map((step) => step.id)
}

describe('tutorial definitions', () => {
  it('defines exactly the 5 agreed tours with valid ids', () => {
    expect([...TUTORIAL_IDS]).toEqual([
      'overview',
      'add-contact',
      'find-contact',
      'backup-restore',
      'import-data',
    ])
    expect(isTutorialId('overview')).toBe(true)
    expect(isTutorialId('import-data')).toBe(true)
    expect(isTutorialId('missing')).toBe(false)
  })

  it('has complete, non-empty EN and TET copy for all tutorial metadata and steps', () => {
    for (const id of TUTORIAL_IDS) {
      const keys = [TUTORIAL_DEFINITIONS[id].titleKey]
      for (const step of TUTORIAL_DEFINITIONS[id].getSteps()) {
        keys.push(step.titleKey, step.descriptionKey)
      }
      for (const key of keys) {
        expect(typeof resolveKey(en, key), `en ${key}`).toBe('string')
        expect(typeof resolveKey(tet, key), `tet ${key}`).toBe('string')
        expect(String(resolveKey(en, key)).trim().length, `en ${key}`).toBeGreaterThan(0)
        expect(String(resolveKey(tet, key)).trim().length, `tet ${key}`).toBeGreaterThan(0)
      }
    }

    for (const prefix of ['settings.tutorials', 'firstRunTour', 'home.emptyOnboarding']) {
      const enKeys = collectKeys(resolveKey(en, prefix))
      const tetKeys = collectKeys(resolveKey(tet, prefix))
      expect(tetKeys.sort()).toEqual(enKeys.sort())
      for (const key of enKeys) {
        expect(String(resolveKey(en, key)).trim().length, `en ${key}`).toBeGreaterThan(0)
        expect(String(resolveKey(tet, key)).trim().length, `tet ${key}`).toBeGreaterThan(0)
      }
    }
  })

  it('orders App Overview core tab steps Settings → Bottom Nav → Tags → Add → Search → Backups', () => {
    const browser = allowedStepIds('overview', createContext({ isStandalone: false }))
    expect(browser).toEqual([
      'settings',
      'install-card',
      'bottom-nav',
      'tags',
      'add',
      'search',
      'backups',
    ])
    expect(browser.filter((id) => id !== 'install-card')).toEqual([
      'settings',
      'bottom-nav',
      'tags',
      'add',
      'search',
      'backups',
    ])
    expect(
      TUTORIAL_DEFINITIONS.overview
        .getSteps()
        .filter((step) => step.id !== 'install-card')
        .map((step) => step.routeName),
    ).toEqual(['settings', 'settings', 'tags', 'add', 'home', 'transfer'])

    const standalone = allowedStepIds('overview', createContext({ isStandalone: true }))
    expect(standalone).toEqual(['settings', 'bottom-nav', 'tags', 'add', 'search', 'backups'])
  })

  it('gates Add Contact empty-tags detour and online/offline GPS steps', () => {
    expect(
      allowedStepIds(
        'add-contact',
        createContext({
          tagsStore: { tags: [], hasLoaded: true },
          isOnline: true,
        }),
      ),
    ).toEqual([
      'display-name',
      'phones',
      'tags',
      'go-to-tags',
      'gps',
      'map-picker',
      'notes',
      'emergency-contacts',
      'save',
    ])

    expect(
      allowedStepIds(
        'add-contact',
        createContext({
          tagsStore: { tags: ['bidau'], hasLoaded: true },
          isOnline: false,
        }),
      ),
    ).toEqual([
      'display-name',
      'phones',
      'tags',
      'gps',
      'offline-gps',
      'notes',
      'emergency-contacts',
      'save',
    ])
  })

  it('skips data-dependent Find & Reach Someone steps when the directory is empty', async () => {
    const contact = {
      id: 'c1',
      displayName: 'Maria Soares',
      phones: [{ id: 'p1', label: 'Mobile', countryCode: '670', number: '77123456' }],
    }
    const empty = allowedStepIds('find-contact', createContext())
    expect(empty).toEqual(['search', 'filter', 'empty-tip'])

    const populated = allowedStepIds(
      'find-contact',
      createContext({
        contactsStore: { contacts: [contact], hasLoaded: true },
      }),
    )
    expect(populated).toEqual(['search', 'filter', 'open-card', 'quick-actions', 'detail-actions'])

    const ui = { selectedContactId: null, openContactDetail: vi.fn(), closeContactDetail: vi.fn() }
    const detailStep = TUTORIAL_DEFINITIONS['find-contact']
      .getSteps()
      .find((step) => step.id === 'detail-actions')
    await detailStep?.beforeShow?.(
      createContext({
        contactsStore: { contacts: [contact], hasLoaded: true },
        uiStore: ui,
      }),
    )
    expect(ui.openContactDetail).toHaveBeenCalledWith('c1')
  })

  it('defines Import Contacts to Start in app order (review before summary), fully interactive', () => {
    const steps = TUTORIAL_DEFINITIONS['import-data'].getSteps()
    expect(steps.map((step) => step.id)).toEqual(['choose-file', 'diff', 'summary', 'confirm'])
    expect(steps.map((step) => step.stage)).toEqual(['idle', 'review', 'summary', 'summary'])
    expect(steps.every((step) => step.allowInteraction === true)).toBe(true)
    expect(
      steps.every(
        (step) =>
          step.selector?.startsWith('[data-tour="json-import-') && step.selector.endsWith('"]'),
      ),
    ).toBe(true)
  })

  it('styles popovers with theme CSS variables and pins the scrollable footer', () => {
    const dir = process.cwd()
    const css = readFileSync(resolve(dir, 'src/assets/tutorial.css'), 'utf8')
    const mainCss = readFileSync(resolve(dir, 'src/assets/main.css'), 'utf8')
    const mainJs = readFileSync(resolve(dir, 'src/main.js'), 'utf8')

    expect(mainJs).toContain("import 'driver.js/dist/driver.css'")
    expect(mainCss).toContain("@import './tutorial.css'")
    for (const varName of [
      'var(--font-sans)',
      'var(--surface-elevated)',
      'var(--text-color)',
      'var(--text-muted)',
      'var(--border-color)',
      'var(--accent-color)',
      'var(--accent-text)',
    ]) {
      expect(css).toContain(varName)
    }
    expect(css).toContain('ocm-tour-popover--shifted .driver-popover-arrow')
    expect(css).toContain('ocm-tour-popover--scrollable .driver-popover-arrow')
    expect(css).toContain('position: sticky')
  })
})
