import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'

const mockStorage = vi.hoisted(() => ({
  contacts: [
    {
      id: 'c1',
      updatedAt: 'u1',
      displayName: 'Maria Soares',
      firstName: 'Maria',
      middleName: '',
      lastName: 'Soares',
      phones: [],
      emails: [],
      address: '',
      gpsCoordinates: '',
      medicalNotes: '',
      additionalNotes: '',
      tags: ['bidau'],
      emergencyContacts: [],
    },
  ],
  tags: ['bidau', 'medical'],
}))

vi.mock('../services/contactStorage.js', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    getAllContacts: vi.fn(async () => [...mockStorage.contacts]),
    clearAllContacts: vi.fn(async () => {
      mockStorage.contacts = []
    }),
  }
})

vi.mock('../services/tagStorage.js', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    getAllTags: vi.fn(async () => [...mockStorage.tags]),
    clearAllTags: vi.fn(async () => {
      mockStorage.tags = []
    }),
  }
})

import SettingsView from '../views/SettingsView.vue'
import { useI18n } from '../composables/useI18n.js'
import { useTheme } from '../composables/useTheme.js'
import { useContactsStore } from '../stores/useContactsStore.js'
import { useTagsStore } from '../stores/useTagsStore.js'
import { STORAGE_KEYS } from '../services/settingsStorage.js'

describe('SettingsView', () => {
  beforeEach(() => {
    window.localStorage.clear()
    window.sessionStorage.clear()
    useI18n().resetLocale()
    useTheme().resetTheme()
    mockStorage.contacts = [
      {
        id: 'c1',
        updatedAt: 'u1',
        displayName: 'Maria Soares',
        firstName: 'Maria',
        middleName: '',
        lastName: 'Soares',
        phones: [],
        emails: [],
        address: '',
        gpsCoordinates: '',
        medicalNotes: '',
        additionalNotes: '',
        tags: ['bidau'],
        emergencyContacts: [],
      },
    ]
    mockStorage.tags = ['bidau', 'medical']
    setActivePinia(createPinia())
  })

  it('persists language, default group, country code, and base color changes', async () => {
    const wrapper = mount(SettingsView)
    await flushPromises()

    await wrapper.find('#settings-locale').setValue('tet')
    expect(window.localStorage.getItem(STORAGE_KEYS.LOCALE)).toBe('tet')
    expect(wrapper.find('#settings-view-title').text()).toBe('Konfigurasaun')

    await wrapper.find('#settings-default-group').setValue('bidau')
    expect(window.localStorage.getItem(STORAGE_KEYS.DEFAULT_GROUP)).toBe('bidau')

    await wrapper.find('#settings-country-code').setValue('64')
    expect(window.localStorage.getItem(STORAGE_KEYS.DEFAULT_COUNTRY_CODE)).toBe('64')

    await wrapper.find('#settings-base-color').setValue('#224466')
    expect(window.localStorage.getItem(STORAGE_KEYS.BASE_COLOR)).toBe('#224466')
  })

  it('resets localStorage preferences without touching IndexedDB contacts or tags', async () => {
    const contactsStore = useContactsStore()
    const tagsStore = useTagsStore()
    await contactsStore.loadContacts()
    await tagsStore.loadTags()

    const wrapper = mount(SettingsView)
    await flushPromises()

    await wrapper.find('#settings-locale').setValue('tet')
    await wrapper.find('#settings-base-color').setValue('#224466')

    const resetBtn = wrapper.findAll('button').find((b) => b.text().includes('Apaga Konfigurasaun'))
    await resetBtn.trigger('click')

    expect(window.localStorage.getItem(STORAGE_KEYS.LOCALE)).toBeNull()
    expect(window.localStorage.getItem(STORAGE_KEYS.BASE_COLOR)).toBeNull()
    expect(wrapper.find('#settings-view-title').text()).toBe('Settings')
    expect(contactsStore.contacts).toHaveLength(1)
    expect(tagsStore.tags).toEqual(['bidau', 'medical'])
  })

  it('requires DELETE confirmation before wiping IndexedDB contacts, tags, and session draft', async () => {
    const contactsStore = useContactsStore()
    const tagsStore = useTagsStore()
    await contactsStore.loadContacts()
    await tagsStore.loadTags()
    window.sessionStorage.setItem('ocm_contact_draft', '{"mode":"create"}')

    const wrapper = mount(SettingsView)
    await flushPromises()

    const stepOneBtn = wrapper
      .findAll('button')
      .find((b) => b.text().includes('Delete All Local Data'))
    await stepOneBtn.trigger('click')

    const confirmBtn = wrapper
      .findAll('button')
      .find((b) => b.text().includes('Yes, Delete Everything'))
    expect(confirmBtn.attributes('disabled')).toBeDefined()

    const confirmInput = wrapper.find('.confirm-box input')
    await confirmInput.setValue('DELETE')
    expect(confirmBtn.attributes('disabled')).toBeUndefined()

    await confirmBtn.trigger('click')
    await flushPromises()

    expect(contactsStore.contacts).toEqual([])
    expect(tagsStore.tags).toEqual([])
    expect(window.sessionStorage.getItem('ocm_contact_draft')).toBeNull()
  })
})
