import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import App from '../App.vue'
import en from '../i18n/en.js'
import tet from '../i18n/tet.js'
import { useI18n } from '../composables/useI18n.js'
import { routes } from '../router/index.js'
import { useContactsStore } from '../stores/useContactsStore.js'

describe('Document metadata synchronization (lang & route title)', () => {
  let initialTitle
  let initialLang

  beforeEach(() => {
    initialTitle = document.title
    initialLang = document.documentElement.lang
    localStorage.clear()
    const { resetLocale } = useI18n()
    resetLocale()
  })

  afterEach(() => {
    const { resetLocale } = useI18n()
    resetLocale()
    localStorage.clear()
    document.title = initialTitle
    document.documentElement.lang = initialLang
  })

  it('synchronizes <html lang> on setLocale and resetLocale', () => {
    const { setLocale, resetLocale } = useI18n()

    expect(document.documentElement.lang).toBe('en')

    setLocale('tet')
    expect(document.documentElement.lang).toBe('tet')

    setLocale('en')
    expect(document.documentElement.lang).toBe('en')

    setLocale('tet')
    expect(document.documentElement.lang).toBe('tet')

    resetLocale()
    expect(document.documentElement.lang).toBe('en')
  })

  it('updates document.title across all named routes and locale switches without exposing contact names', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)

    const contactsStore = useContactsStore()
    const contactId = '01950f8a-1234-7000-8000-000000000099'
    contactsStore.contacts = [
      {
        id: contactId,
        updatedAt: '01950f8a-1234-7000-8000-000000000100',
        displayName: 'Maria Soares',
        firstName: 'Maria',
        middleName: '',
        lastName: 'Soares',
        dateOfBirth: '',
        phones: [],
        emails: [],
        address: '',
        gpsCoordinates: '',
        medicalNotes: '',
        additionalNotes: '',
        tags: [],
        emergencyContacts: [],
      },
    ]

    const router = createRouter({
      history: createMemoryHistory(),
      routes,
    })

    await router.push('/')
    await router.isReady()

    const wrapper = mount(App, {
      global: {
        plugins: [pinia, router],
      },
    })

    const expectedEnTitles = [
      ['/', `${en.views.home.title} — ${en.app.title}`],
      ['/tags', `${en.views.tags.title} — ${en.app.title}`],
      ['/add', `${en.views.add.title} — ${en.app.title}`],
      [`/contacts/${contactId}/edit`, `${en.views.add.editTitle} — ${en.app.title}`],
      ['/transfer', `${en.views.transfer.title} — ${en.app.title}`],
      ['/settings', `${en.views.settings.title} — ${en.app.title}`],
    ]

    for (const [path, expectedTitle] of expectedEnTitles) {
      await router.push(path)
      await nextTick()
      expect(document.title).toBe(expectedTitle)
      expect(document.title).not.toContain('Maria Soares')
    }

    const { setLocale } = useI18n()
    setLocale('tet')
    await nextTick()

    expect(document.documentElement.lang).toBe('tet')
    expect(document.title).toBe(`${tet.views.settings.title} — ${tet.app.title}`)

    await router.push(`/contacts/${contactId}/edit`)
    await nextTick()
    expect(document.title).toBe(`${tet.views.add.editTitle} — ${tet.app.title}`)
    expect(document.title).not.toContain('Maria Soares')

    wrapper.unmount()
  })
})
