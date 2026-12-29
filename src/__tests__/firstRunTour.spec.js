import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'

const tutorialState = vi.hoisted(() => ({
  isRunning: false,
  startTutorial: vi.fn(async () => true),
}))

vi.mock('../composables/useTutorial.js', () => ({
  useTutorial: () => ({
    isRunning: {
      get value() {
        return tutorialState.isRunning
      },
    },
    startTutorial: tutorialState.startTutorial,
  }),
}))

import FirstRunTourModal from '../components/FirstRunTourModal.vue'
import { STORAGE_KEYS } from '../services/settingsStorage.js'

const DUMMY_COMPONENT = { template: '<div />' }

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
 * Mounts a host that captures the `useFirstRunTour()` API with router injection.
 */
async function withFirstRunApi() {
  vi.resetModules()
  const { useFirstRunTour } = await import('../composables/useFirstRunTour.js')
  const router = createTestRouter()
  await router.push('/')
  await router.isReady()

  let api = null
  const Host = defineComponent({
    setup() {
      api = useFirstRunTour()
      return () => h('div')
    },
  })
  mount(Host, { global: { plugins: [createPinia(), router] } })
  return { api, router }
}

function dialogFooterButtons() {
  const dialog = document.body.querySelector('[role="dialog"]')
  return Array.from(dialog.querySelectorAll('.modal-footer button'))
}

describe('first-run tutorial welcome modal', () => {
  beforeEach(() => {
    window.localStorage.clear()
    document.body.innerHTML = ''
    tutorialState.isRunning = false
    tutorialState.startTutorial.mockClear()
    tutorialState.startTutorial.mockResolvedValue(true)
  })

  it('renders localized copy with Accept/Dismiss, handles clicks, guards while starting, and Escape', async () => {
    const wrapper = mount(FirstRunTourModal, { props: { show: true, isStarting: false } })
    await flushPromises()

    const dialog = document.body.querySelector('[role="dialog"]')
    expect(dialog).not.toBeNull()
    expect(document.body.querySelector('#first-run-tour-title')).not.toBeNull()
    const buttons = dialogFooterButtons()
    expect(buttons).toHaveLength(2)

    // Accept button is focused when the modal opens.
    expect(document.activeElement).toBe(buttons[1])

    await buttons[1].click()
    expect(wrapper.emitted('accept')).toHaveLength(1)
    expect(wrapper.emitted('dismiss')).toBeUndefined()

    // While starting, buttons are disabled.
    await wrapper.setProps({ isStarting: true })
    expect(buttons[0].disabled).toBe(true)
    expect(buttons[1].disabled).toBe(true)

    // Dismiss click and Escape.
    await wrapper.setProps({ isStarting: false })
    await buttons[0].click()
    expect(wrapper.emitted('dismiss')).toHaveLength(1)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    expect(wrapper.emitted('dismiss')).toHaveLength(2)
    wrapper.unmount()
  })

  it('traps Tab focus and restores focus on dismiss', async () => {
    const opener = document.createElement('button')
    document.body.appendChild(opener)
    opener.focus()

    const wrapper = mount(FirstRunTourModal, { props: { show: true, isStarting: false } })
    await flushPromises()
    const dialog = document.body.querySelector('[role="dialog"]')
    const buttons = Array.from(dialog.querySelectorAll('button'))
    expect(buttons).toHaveLength(3) // dismiss (✕), "Not now", "Start a Tutorial"
    expect(document.activeElement).toBe(buttons[2])

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }))
    expect(document.activeElement).toBe(buttons[0])
    // jsdom does not move focus for repeated Tab; wrap-around is the only behavior to assert.

    await wrapper.setProps({ show: false })
    await flushPromises()
    expect(document.activeElement).toBe(opener)
    wrapper.unmount()
    opener.remove()
  })

  it('shows once per install, persists Dismiss, and supports reopen', async () => {
    const { api } = await withFirstRunApi()
    api.initFirstRunPrompt()
    expect(api.showFirstRunModal.value).toBe(true)

    api.dismissFirstRunPrompt()
    expect(api.showFirstRunModal.value).toBe(false)
    expect(window.localStorage.getItem(STORAGE_KEYS.FIRST_RUN_TOUR_PROMPT_SEEN)).toBe('dismissed')

    // Re-initialization in the same install must not re-open the modal.
    api.initFirstRunPrompt()
    expect(api.showFirstRunModal.value).toBe(false)

    api.reopenFirstRunPrompt()
    expect(api.showFirstRunModal.value).toBe(true)
    expect(window.localStorage.getItem(STORAGE_KEYS.FIRST_RUN_TOUR_PROMPT_SEEN)).toBeNull()

    const accepted = await api.acceptFirstRunPrompt()
    expect(accepted).toBe(true)
    expect(api.showFirstRunModal.value).toBe(false)
    expect(window.localStorage.getItem(STORAGE_KEYS.FIRST_RUN_TOUR_PROMPT_SEEN)).toBe('accepted')
  })

  it('navigates to Settings and starts the overview tour on accept', async () => {
    const { api, router } = await withFirstRunApi()
    api.initFirstRunPrompt()
    await api.acceptFirstRunPrompt()
    expect(router.currentRoute.value.name).toBe('settings')
    expect(tutorialState.startTutorial).toHaveBeenCalledTimes(1)
    expect(tutorialState.startTutorial).toHaveBeenCalledWith('overview')
  })

  it('guards double accept and respects an active tour on reopen', async () => {
    const { api } = await withFirstRunApi()
    api.initFirstRunPrompt()
    api.dismissFirstRunPrompt()
    expect(api.showFirstRunModal.value).toBe(false)
    tutorialState.isRunning = true
    expect(await api.acceptFirstRunPrompt()).toBe(false)
    expect(tutorialState.startTutorial).not.toHaveBeenCalled()
    api.reopenFirstRunPrompt()
    expect(api.showFirstRunModal.value).toBe(false)
  })

  it('does not show on reload when the flag was already persisted', async () => {
    window.localStorage.setItem(STORAGE_KEYS.FIRST_RUN_TOUR_PROMPT_SEEN, 'accepted')
    const { api } = await withFirstRunApi()
    api.initFirstRunPrompt()
    expect(api.showFirstRunModal.value).toBe(false)
  })

  it('clears the welcome flag via resetAllSettings and clearFirstRunTourPromptSeen', async () => {
    window.localStorage.setItem(STORAGE_KEYS.FIRST_RUN_TOUR_PROMPT_SEEN, 'dismissed')
    const settingsStorage = await import('../services/settingsStorage.js')
    settingsStorage.resetAllSettings()
    expect(window.localStorage.getItem(STORAGE_KEYS.FIRST_RUN_TOUR_PROMPT_SEEN)).toBeNull()
    settingsStorage.clearFirstRunTourPromptSeen()
    expect(window.localStorage.getItem(STORAGE_KEYS.FIRST_RUN_TOUR_PROMPT_SEEN)).toBeNull()
  })
})
