import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'

const driverState = vi.hoisted(() => ({
  instances: [],
  highlights: [],
  destroys: 0,
}))
const standaloneState = vi.hoisted(() => ({ value: false }))

vi.mock('driver.js', () => ({
  driver: vi.fn((config) => {
    const instance = {
      config,
      highlight: vi.fn((step) => {
        driverState.highlights.push(step)
      }),
      destroy: vi.fn(() => {
        driverState.destroys += 1
        config.onDestroyed?.()
      }),
    }
    driverState.instances.push(instance)
    return instance
  }),
}))

vi.mock('../composables/usePwaInstall.js', () => ({
  usePwaInstall: () => ({ isStandalone: standaloneState }),
}))

import { useTutorial } from '../composables/useTutorial.js'
import { useContactsStore } from '../stores/useContactsStore.js'
import { useTagsStore } from '../stores/useTagsStore.js'
import { useUiStore } from '../stores/useUiStore.js'

const DUMMY_COMPONENT = { template: '<div />' }

/** @type {ReturnType<typeof useTutorial> | null} */
let currentApi = null

function createTestRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: ['home', 'tags', 'add', 'transfer', 'settings'].map((name) => ({
      path: name === 'home' ? '/' : `/${name}`,
      name,
      component: DUMMY_COMPONENT,
    })),
  })
}

/**
 * Mounts a host component so `useTutorial()` can inject the active Pinia + router.
 * @param {string} [initialRoute]
 */
async function setupTutorial(initialRoute = 'settings') {
  const pinia = createPinia()
  setActivePinia(pinia)
  const router = createTestRouter()
  await router.push({ name: initialRoute })
  await router.isReady()

  let api
  const Host = defineComponent({
    setup() {
      api = useTutorial()
      return () => h('div')
    },
  })
  const wrapper = mount(Host, { global: { plugins: [pinia, router] } })
  currentApi = /** @type {ReturnType<typeof useTutorial>} */ (api)
  return {
    api: currentApi,
    router,
    wrapper,
    contactsStore: useContactsStore(),
    tagsStore: useTagsStore(),
    uiStore: useUiStore(),
  }
}

/**
 * Populates the DOM with the requested `data-tour` anchors.
 * @param {...string} ids
 */
function setTourTargets(...ids) {
  document.body.innerHTML = ids
    .map((id) => `<div data-tour="${id}" id="tour-${id}"></div>`)
    .join('')
}

function lastHighlight() {
  return driverState.highlights[driverState.highlights.length - 1]
}

/**
 * @param {'onNextClick' | 'onPrevClick' | 'onCloseClick'} action
 */
async function clickPopover(action) {
  const popover = lastHighlight().popover
  popover[action]?.()
  await flushPromises()
  await new Promise((resolve) => window.setTimeout(resolve, 0))
  await flushPromises()
}

const OVERVIEW_TARGETS = [
  'settings-preferences',
  'settings-install',
  'bottom-nav',
  'tags-create',
  'form-display-name',
  'home-filters',
  'json-card',
]

const CONTACT = {
  id: '018f0000-0000-7000-8000-000000000001',
  updatedAt: '018f0000-0000-7000-8000-000000000002',
  displayName: 'Maria Soares',
  phones: [{ id: 'p1', label: 'Mobile', countryCode: '670', number: '77123456' }],
  tags: [],
}

describe('useTutorial', () => {
  beforeEach(() => {
    window.localStorage.clear()
    standaloneState.value = false
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true })
    driverState.instances = []
    driverState.highlights = []
    driverState.destroys = 0
  })

  afterEach(() => {
    currentApi?.stopTutorial()
    currentApi = null
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  it('shows localized progress, Prev/Next/Done, and stays on the current screen on Done/Close', async () => {
    setTourTargets(...OVERVIEW_TARGETS)
    const { api, router } = await setupTutorial('settings')

    expect(await api.startTutorial('overview')).toBe(true)
    expect(api.isRunning.value).toBe(true)
    expect(api.activeTutorialId.value).toBe('overview')
    expect(driverState.instances[0].config).toMatchObject({
      allowClose: true,
      overlayClickBehavior: 'close',
      allowKeyboardControl: false,
      popoverClass: 'ocm-tour-popover',
      showProgress: true,
      steps: [],
    })

    expect(lastHighlight()).toMatchObject({
      element: '[data-tour="settings-preferences"]',
      disableActiveInteraction: true,
    })
    expect(lastHighlight().popover).toMatchObject({
      progressText: '1 of 7',
      nextBtnText: 'Next',
      prevBtnText: 'Back',
      doneBtnText: 'Done',
      closeBtnLabel: 'Close tutorial',
      disableButtons: ['previous'],
    })
    expect(router.currentRoute.value.name).toBe('settings')

    await clickPopover('onNextClick')
    expect(lastHighlight().element).toBe('[data-tour="settings-install"]')
    expect(lastHighlight().popover.progressText).toBe('2 of 7')

    await clickPopover('onPrevClick')
    expect(lastHighlight().element).toBe('[data-tour="settings-preferences"]')
    expect(lastHighlight().popover.progressText).toBe('1 of 7')

    for (let i = 0; i < 6; i += 1) await clickPopover('onNextClick')
    expect(lastHighlight().element).toBe('[data-tour="json-card"]')
    expect(lastHighlight().popover.progressText).toBe('7 of 7')
    expect(lastHighlight().popover.nextBtnText).toBe('Done')
    expect(router.currentRoute.value.name).toBe('transfer')

    await clickPopover('onNextClick')
    expect(api.isRunning.value).toBe(false)
    expect(api.activeTutorialId.value).toBe('')
    expect(router.currentRoute.value.name).toBe('transfer')
    expect(driverState.destroys).toBeGreaterThanOrEqual(1)
  })

  it('closes mid-tour via X or Escape without navigating back to Settings', async () => {
    setTourTargets(...OVERVIEW_TARGETS)
    const { api, router } = await setupTutorial('settings')
    await api.startTutorial('overview')
    await clickPopover('onNextClick')
    await clickPopover('onNextClick')
    await clickPopover('onNextClick')
    expect(router.currentRoute.value.name).toBe('tags')

    await clickPopover('onCloseClick')
    expect(api.isRunning.value).toBe(false)
    expect(router.currentRoute.value.name).toBe('tags')

    await api.startTutorial('overview')
    await clickPopover('onNextClick')
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flushPromises()
    expect(api.isRunning.value).toBe(false)
    expect(router.currentRoute.value.name).toBe('settings')
  })

  it('handles Escape before the first highlight and stops external navigation', async () => {
    setTourTargets('home-search', 'home-tag-filter', 'home-empty-state')
    const { api, router } = await setupTutorial('settings')
    await router.push({ name: 'home' })

    const started = api.startTutorial('find-contact')
    expect(api.isRunning.value).toBe(true)
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await started
    expect(api.isRunning.value).toBe(false)
    expect(driverState.highlights).toHaveLength(0)

    setTourTargets(...OVERVIEW_TARGETS)
    await api.startTutorial('overview')
    await clickPopover('onNextClick')
    await clickPopover('onNextClick')
    expect(api.isRunning.value).toBe(true)
    await router.push({ name: 'home' })
    await flushPromises()
    expect(api.isRunning.value).toBe(false)
  })

  it('skips the conditional install step in standalone mode and guards double-clicks', async () => {
    standaloneState.value = true
    setTourTargets(...OVERVIEW_TARGETS)
    const { api } = await setupTutorial('settings')
    await api.startTutorial('overview')

    expect(lastHighlight().popover.progressText).toBe('1 of 6')
    expect(lastHighlight().popover.nextBtnText).toBe('Next')

    // Two synchronous Next clicks must advance at most one step.
    const popover = lastHighlight().popover
    popover.onNextClick()
    popover.onNextClick()
    await flushPromises()
    expect(driverState.highlights).toHaveLength(2)
    expect(lastHighlight().element).toBe('[data-tour="bottom-nav"]')
    expect(lastHighlight().popover.progressText).toBe('2 of 6')
  })

  it('loads contacts and tags before evaluating find-contact steps and clears/restores filters', async () => {
    setTourTargets(
      'home-search',
      'home-tag-filter',
      'home-results-grid',
      'quick-card-actions',
      'contact-detail-actions',
      'home-empty-state',
    )
    const { api, router, contactsStore, tagsStore, uiStore } = await setupTutorial('settings')

    contactsStore.contacts = []
    contactsStore.hasLoaded = false
    tagsStore.hasLoaded = false
    uiStore.searchQuery = 'Maria'

    const loadContacts = vi.spyOn(contactsStore, 'loadContacts').mockImplementation(async () => {
      contactsStore.contacts = [CONTACT]
      contactsStore.hasLoaded = true
      return [CONTACT]
    })
    const loadTags = vi.spyOn(tagsStore, 'loadTags').mockImplementation(async () => {
      tagsStore.hasLoaded = true
      return []
    })

    await api.startTutorial('find-contact')
    expect(loadContacts).toHaveBeenCalledTimes(1)
    expect(loadTags).toHaveBeenCalledTimes(1)
    expect(router.currentRoute.value.name).toBe('home')
    expect(uiStore.searchQuery).toBe('')
    expect(lastHighlight().popover.progressText).toBe('1 of 5')
    expect(lastHighlight().disableActiveInteraction).toBe(true)

    for (let i = 0; i < 4; i += 1) await clickPopover('onNextClick')
    expect(lastHighlight().element).toBe('[data-tour="contact-detail-actions"]')
    expect(lastHighlight().popover.progressText).toBe('5 of 5')
    expect(lastHighlight().popover.nextBtnText).toBe('Done')
    expect(uiStore.selectedContactId).toBe(CONTACT.id)

    api.stopTutorial()
    expect(uiStore.selectedContactId).toBeNull()
    expect(uiStore.searchQuery).toBe('Maria')
  })

  it('uses the empty-directory tip when no contacts exist', async () => {
    setTourTargets('home-search', 'home-tag-filter', 'home-empty-state')
    const { api, contactsStore } = await setupTutorial('settings')
    contactsStore.contacts = []
    contactsStore.hasLoaded = true

    await api.startTutorial('find-contact')
    expect(lastHighlight().popover.progressText).toBe('1 of 3')
    await clickPopover('onNextClick')
    await clickPopover('onNextClick')
    expect(lastHighlight().element).toBe('[data-tour="home-empty-state"]')
    expect(lastHighlight().popover.nextBtnText).toBe('Done')
  })

  it('handles the Add Contact empty-tags detour and online GPS step', async () => {
    setTourTargets(
      'form-display-name',
      'form-phones',
      'form-tags',
      'tags-create',
      'form-gps',
      'form-map-picker',
      'form-gps-offline',
      'form-notes',
      'form-emergency',
      'form-save',
    )
    const { api, router, tagsStore } = await setupTutorial('add')
    tagsStore.tags = []
    tagsStore.hasLoaded = true

    await api.startTutorial('add-contact')
    expect(lastHighlight().popover.progressText).toBe('1 of 9')
    for (let i = 0; i < 3; i += 1) await clickPopover('onNextClick')
    expect(lastHighlight().element).toBe('[data-tour="tags-create"]')
    expect(router.currentRoute.value.name).toBe('tags')

    await clickPopover('onNextClick')
    expect(lastHighlight().element).toBe('[data-tour="form-gps"]')
    expect(router.currentRoute.value.name).toBe('add')
    await clickPopover('onNextClick')
    expect(lastHighlight().element).toBe('[data-tour="form-map-picker"]')
    expect(lastHighlight().disableActiveInteraction).toBe(true)
    await clickPopover('onNextClick')
    expect(lastHighlight().element).toBe('[data-tour="form-notes"]')
    await clickPopover('onNextClick')
    expect(lastHighlight().element).toBe('[data-tour="form-emergency"]')
  })

  it('selects the offline GPS notice when offline', async () => {
    Object.defineProperty(navigator, 'onLine', { value: false, configurable: true })
    setTourTargets(
      'form-display-name',
      'form-phones',
      'form-tags',
      'form-gps',
      'form-map-picker',
      'form-gps-offline',
      'form-notes',
      'form-emergency',
      'form-save',
    )
    const { api, tagsStore } = await setupTutorial('add')
    tagsStore.tags = ['bidau']
    tagsStore.hasLoaded = true

    await api.startTutorial('add-contact')
    for (let i = 0; i < 4; i += 1) await clickPopover('onNextClick')
    expect(lastHighlight().element).toBe('[data-tour="form-gps-offline"]')
  })

  it('advances the import tour through idle → review → summary → confirm', async () => {
    setTourTargets('json-import-file')
    const { api, router } = await setupTutorial('settings')
    await api.startTutorial('import-data')

    expect(router.currentRoute.value.name).toBe('transfer')
    expect(lastHighlight().element).toBe('[data-tour="json-import-file"]')
    expect(lastHighlight().disableActiveInteraction).toBe(false)
    expect(lastHighlight().popover.progressText).toBe('1 of 3')
    expect(lastHighlight().popover.nextBtnText).toBe('Next')

    // Simulate selecting a file with modified contacts → review stage.
    setTourTargets('json-import-diff')
    await flushPromises()
    await new Promise((resolve) => window.setTimeout(resolve, 0))
    await flushPromises()
    expect(lastHighlight().element).toBe('[data-tour="json-import-diff"]')
    expect(lastHighlight().disableActiveInteraction).toBe(false)
    expect(lastHighlight().popover.progressText).toBe('2 of 4')

    // Step through Accept/Skip → summary stage.
    setTourTargets('json-import-summary', 'json-import-confirm')
    await flushPromises()
    await new Promise((resolve) => window.setTimeout(resolve, 0))
    await flushPromises()
    expect(lastHighlight().element).toBe('[data-tour="json-import-summary"]')
    expect(lastHighlight().popover.progressText).toBe('3 of 4')

    await clickPopover('onNextClick')
    expect(lastHighlight().element).toBe('[data-tour="json-import-confirm"]')
    expect(lastHighlight().popover.progressText).toBe('4 of 4')
    expect(lastHighlight().popover.nextBtnText).toBe('Done')

    // Saving the import returns to idle and cleanly completes the tour.
    setTourTargets('json-import-file')
    await flushPromises()
    await new Promise((resolve) => window.setTimeout(resolve, 0))
    expect(api.isRunning.value).toBe(false)
  })

  it('skips diff when the import has no modified contacts', async () => {
    setTourTargets('json-import-file')
    const { api } = await setupTutorial('transfer')
    await api.startTutorial('import-data')
    expect(lastHighlight().popover.progressText).toBe('1 of 3')

    setTourTargets('json-import-summary', 'json-import-confirm')
    await flushPromises()
    await new Promise((resolve) => window.setTimeout(resolve, 0))
    await flushPromises()
    expect(lastHighlight().element).toBe('[data-tour="json-import-summary"]')
    expect(lastHighlight().popover.progressText).toBe('2 of 3')
    expect(lastHighlight().popover.nextBtnText).toBe('Next')
    await clickPopover('onNextClick')
    expect(lastHighlight().popover.progressText).toBe('3 of 3')
    expect(lastHighlight().popover.nextBtnText).toBe('Done')
  })

  it('returns to choose-file when the user cancels out of the review stage', async () => {
    setTourTargets('json-import-file')
    const { api } = await setupTutorial('transfer')
    await api.startTutorial('import-data')

    setTourTargets('json-import-diff')
    await flushPromises()
    await new Promise((resolve) => window.setTimeout(resolve, 0))
    expect(lastHighlight().element).toBe('[data-tour="json-import-diff"]')

    setTourTargets('json-import-file')
    await flushPromises()
    await new Promise((resolve) => window.setTimeout(resolve, 0))
    expect(api.isRunning.value).toBe(true)
    expect(lastHighlight().element).toBe('[data-tour="json-import-file"]')
    expect(lastHighlight().popover.progressText).toBe('1 of 4')
  })

  it('skips absent optional targets and lands on the last valid step with Done', async () => {
    vi.useFakeTimers()
    try {
      setTourTargets('settings-preferences', 'json-card')
      const { api } = await setupTutorial('settings')
      const started = api.startTutorial('overview')
      await vi.runAllTimersAsync()
      await started
      expect(lastHighlight().popover.progressText).toBe('1 of 7')

      // Most overview targets are absent; skipping forward prunes them and lands on json-card.
      lastHighlight().popover.onNextClick()
      await vi.runAllTimersAsync()
      expect(api.isRunning.value).toBe(true)
      expect(lastHighlight().element).toBe('[data-tour="json-card"]')
      expect(lastHighlight().popover.nextBtnText).toBe('Done')
      expect(lastHighlight().popover.progressText).toBe('2 of 2')
    } finally {
      vi.useRealTimers()
    }
  })
})
