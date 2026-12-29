import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'

const mockDb = vi.hoisted(() => ({
  contacts: [],
  tags: [],
}))

const tutorialApi = vi.hoisted(() => ({
  startTutorial: vi.fn(async () => true),
  isRunning: { value: false },
}))

vi.mock('../services/contactStorage.js', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    getAllContacts: vi.fn(async () => structuredClone(mockDb.contacts)),
    deleteContact: vi.fn(async (id) => {
      mockDb.contacts = mockDb.contacts.filter((c) => c.id !== id)
    }),
  }
})

vi.mock('../services/tagStorage.js', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    getAllTags: vi.fn(async () => [...mockDb.tags]),
  }
})

vi.mock('../composables/useTutorial.js', () => ({
  useTutorial: () => ({
    startTutorial: tutorialApi.startTutorial,
    isRunning: tutorialApi.isRunning,
  }),
}))

import HomeView from '../views/HomeView.vue'
import SettingsView from '../views/SettingsView.vue'
import { routes } from '../router/index.js'
import { useContactsStore } from '../stores/useContactsStore.js'
import { useTagsStore } from '../stores/useTagsStore.js'

async function mountHomeView() {
  const pinia = createPinia()
  setActivePinia(pinia)
  const router = createRouter({ history: createMemoryHistory(), routes })
  await router.push('/')
  await router.isReady()
  const wrapper = mount(HomeView, { global: { plugins: [pinia, router] } })
  await flushPromises()
  return { wrapper, router }
}

async function mountSettingsView() {
  const pinia = createPinia()
  setActivePinia(pinia)
  const router = createRouter({ history: createMemoryHistory(), routes })
  await router.push('/settings')
  await router.isReady()
  const wrapper = mount(SettingsView, { global: { plugins: [pinia, router] } })
  await flushPromises()
  return { wrapper, router }
}

describe('Home empty-state onboarding and Settings tutorials card', () => {
  beforeEach(() => {
    window.localStorage.clear()
    window.sessionStorage.clear()
    mockDb.contacts = []
    mockDb.tags = []
    tutorialApi.startTutorial.mockClear()
  })

  it('shows the empty-directory state with onboarding buttons and creates no synthetic data', async () => {
    const { wrapper } = await mountHomeView()
    expect(wrapper.find('[data-tour="home-empty-state"]').exists()).toBe(true)
    expect(wrapper.findAll('.empty-onboarding__actions button')).toHaveLength(3)
    expect(useContactsStore().contacts).toHaveLength(0)
    expect(useTagsStore().tags).toHaveLength(0)
  })

  it('launches the add-contact tour and navigates to the Add Contact route', async () => {
    const { wrapper, router } = await mountHomeView()
    const addBtn = wrapper
      .findAll('.empty-onboarding__actions button')
      .find((b) => b.text().includes('Tour: Add your first contact'))
    expect(addBtn).toBeDefined()
    await addBtn.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.name).toBe('add')
    expect(tutorialApi.startTutorial).toHaveBeenCalledWith('add-contact')
  })

  it('launches the import-data tour and navigates to the Backups route', async () => {
    const { wrapper, router } = await mountHomeView()
    const importBtn = wrapper
      .findAll('.empty-onboarding__actions button')
      .find((b) => b.text().includes('Tour: Import from .json'))
    expect(importBtn).toBeDefined()
    await importBtn.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.name).toBe('transfer')
    expect(tutorialApi.startTutorial).toHaveBeenCalledWith('import-data')
  })

  it('Skip hides the onboarding for the session only', async () => {
    const { wrapper } = await mountHomeView()
    const skipBtn = wrapper
      .findAll('.empty-onboarding__actions button')
      .find((b) => b.text().includes('Skip'))
    await skipBtn.trigger('click')
    await flushPromises()
    expect(wrapper.findAll('.empty-onboarding__actions button')).toHaveLength(0)
    expect(window.localStorage.length).toBe(0)
    expect(window.sessionStorage.getItem('ocm_contact_draft')).toBeNull()
  })

  it('renders the Settings Tutorials card with 5 launch buttons and Show welcome again', async () => {
    const { wrapper } = await mountSettingsView()
    expect(wrapper.find('[data-tour="settings-tutorials"]').exists()).toBe(true)
    const launchButtons = wrapper
      .findAll('.tutorial-launch-btn')
    expect(launchButtons).toHaveLength(5)
    expect(launchButtons.map((b) => b.text())).toEqual([
      'App OverviewA quick 5-step tour of the main tabs and what each one does.',
      'Add a ContactLearn how to fill in a contact and save it for offline use.',
      'Find & Reach SomeoneSearch, filter, and use Call, SMS, WhatsApp, or map actions.',
      'Backup & RestoreExport JSON/CSV backups and learn where import fits in.',
      'Import Contacts to StartStep through importing a .json backup, reviewing changes, and saving.',
    ])
    const showWelcome = wrapper
      .findAll('button')
      .find((b) => b.text().includes('Show welcome again'))
    expect(showWelcome).toBeDefined()
  })
})
