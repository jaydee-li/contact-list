import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'

const mockDb = vi.hoisted(() => ({
  contacts: [],
  tags: [],
  failNextSave: false,
}))

vi.mock('leaflet', () => {
  const mapStub = {
    on: vi.fn(),
    setView: vi.fn(),
    invalidateSize: vi.fn(),
    remove: vi.fn(),
  }
  const markerStub = {
    addTo: vi.fn(() => markerStub),
    on: vi.fn(),
    setLatLng: vi.fn(),
    getLatLng: vi.fn(() => ({ lat: -8.55, lng: 125.56 })),
  }
  return {
    default: {
      map: vi.fn(() => mapStub),
      tileLayer: vi.fn(() => ({ addTo: vi.fn() })),
      divIcon: vi.fn((opts) => ({ options: opts })),
      marker: vi.fn(() => markerStub),
    },
  }
})

vi.mock('../services/contactStorage.js', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    getAllContacts: vi.fn(async () => structuredClone(mockDb.contacts)),
    saveContact: vi.fn(async (contact) => {
      if (mockDb.failNextSave) {
        mockDb.failNextSave = false
        throw new Error('IndexedDB write failed')
      }
      const normalized = actual.normalizeContactRecord(contact)
      const idx = mockDb.contacts.findIndex((c) => c.id === normalized.id)
      if (idx === -1) {
        mockDb.contacts.push(structuredClone(normalized))
      } else {
        mockDb.contacts[idx] = structuredClone(normalized)
      }
      return structuredClone(normalized)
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

import ContactFormView from '../views/ContactFormView.vue'
import { routes } from '../router/index.js'
import { useI18n } from '../composables/useI18n.js'
import { DRAFT_STORAGE_KEY } from '../composables/useDraftContact.js'
import { STORAGE_KEYS } from '../services/settingsStorage.js'
import { useContactsStore } from '../stores/useContactsStore.js'
import { useUiStore } from '../stores/useUiStore.js'

function setNavigatorOnline(online) {
  Object.defineProperty(window.navigator, 'onLine', {
    configurable: true,
    value: online,
  })
}

async function mountContactForm(routePath = '/add', props = {}) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const router = createRouter({
    history: createMemoryHistory(),
    routes,
  })
  await router.push(routePath)
  await router.isReady()

  const wrapper = mount(ContactFormView, {
    props,
    global: {
      plugins: [pinia, router],
    },
  })
  await flushPromises()
  return { wrapper, router }
}

describe('ContactFormView', () => {
  beforeEach(() => {
    window.localStorage.clear()
    window.sessionStorage.clear()
    useI18n().resetLocale()
    setNavigatorOnline(true)
    mockDb.failNextSave = false
    mockDb.tags = ['bidau', 'elderly', 'medical']
    mockDb.contacts = [
      {
        id: '018f0000-0000-7000-8000-000000000001',
        updatedAt: '018f0000-0000-7000-8000-000000000010',
        displayName: 'Maria Soares',
        firstName: 'Maria',
        middleName: 'B.',
        lastName: 'Soares',
        dateOfBirth: '1985-03-10',
        phones: [
          {
            id: '018f0000-0000-7000-8000-000000000101',
            label: 'Mobile',
            countryCode: '670',
            number: '7723 4567',
          },
        ],
        emails: [
          {
            id: '018f0000-0000-7000-8000-000000000201',
            label: 'Personal',
            address: 'maria@example.com',
          },
        ],
        address: 'Rua Bidau Lecidere',
        gpsCoordinates: '-8.556856, 125.560314',
        medicalNotes: 'Penicillin allergy',
        additionalNotes: 'Prefers afternoon visits',
        tags: ['bidau'],
        emergencyContacts: [
          {
            id: '018f0000-0000-7000-8000-000000000301',
            name: 'Jose Soares',
            relationship: 'Spouse',
            email: 'jose@example.com',
            phones: [
              {
                id: '018f0000-0000-7000-8000-000000000401',
                label: 'Mobile',
                countryCode: '670',
                number: '7711 2233',
              },
            ],
          },
        ],
      },
    ]
  })

  it('requires displayName before saving a contact', async () => {
    const { wrapper, router } = await mountContactForm()

    await wrapper.find('form.contact-form').trigger('submit')
    await flushPromises()

    expect(wrapper.find('.field-error').text()).toBe('Display Name is required.')
    expect(mockDb.contacts).toHaveLength(1)
    expect(router.currentRoute.value.name).toBe('add')
  })

  it('creates a full contact with default country code, official tags, GPS, notes, and emergency contact', async () => {
    window.localStorage.setItem(STORAGE_KEYS.DEFAULT_COUNTRY_CODE, '64')
    const { wrapper, router } = await mountContactForm()
    const contactsStore = useContactsStore()

    await wrapper.find('#contact-display-name').setValue('Ana Costa')
    await wrapper.find('#contact-first-name').setValue('Ana')
    await wrapper.find('#contact-middle-name').setValue('M.')
    await wrapper.find('#contact-last-name').setValue('Costa')
    await wrapper.find('#contact-date-of-birth').setValue('1990-05-20')

    // Add a phone (should pre-select default country code 64)
    const addPhoneBtn = wrapper
      .findAll('button')
      .find((b) => b.text().includes('Add Phone'))
    await addPhoneBtn.trigger('click')
    const phoneInputs = wrapper.findAll('input[type="tel"]')
    expect(wrapper.find('select').element.value).toBe('64')
    await phoneInputs[0].setValue('021 123 456')

    // Add an email
    const addEmailBtn = wrapper
      .findAll('button')
      .find((b) => b.text().includes('Add Email'))
    await addEmailBtn.trigger('click')
    await wrapper.find('input[type="email"]').setValue('ana@example.com')

    // Toggle official tag
    const medicalCheckbox = wrapper.find('input[type="checkbox"][value="medical"]')
    await medicalCheckbox.setValue(true)

    // Address, GPS, and notes
    await wrapper.find('#contact-address').setValue('Comoro, Dili')
    await wrapper.find('#contact-gps').setValue('-8.554000, 125.541000')
    await wrapper.find('#contact-medical-notes').setValue('Asthma inhaler')
    await wrapper.find('#contact-additional-notes').setValue('Available mornings')

    // Add emergency contact
    const addEmergencyBtn = wrapper
      .findAll('button')
      .find((b) => b.text().includes('Add Emergency Contact'))
    await addEmergencyBtn.trigger('click')
    await wrapper.find('input[placeholder="e.g., Jose Soares"]').setValue('Pedro Costa')
    await wrapper.find('input[placeholder="e.g., Spouse, Brother"]').setValue('Brother')
    const telInputsAfterEc = wrapper.findAll('input[type="tel"]')
    await telInputsAfterEc[1].setValue('7700 9988')

    await wrapper.find('form.contact-form').trigger('submit')
    await flushPromises()

    expect(mockDb.contacts).toHaveLength(2)
    const saved = contactsStore.contacts.find((c) => c.displayName === 'Ana Costa')
    expect(saved).toBeDefined()
    expect(saved.id).toBeTruthy()
    expect(saved.updatedAt).toBeTruthy()
    expect(saved.dateOfBirth).toBe('1990-05-20')
    expect(saved.phones).toHaveLength(1)
    expect(saved.phones[0].countryCode).toBe('64')
    expect(saved.phones[0].number).toBe('021 123 456')
    expect(saved.emails[0].address).toBe('ana@example.com')
    expect(saved.tags).toEqual(['medical'])
    expect(saved.gpsCoordinates).toBe('-8.554000, 125.541000')
    expect(saved.medicalNotes).toBe('Asthma inhaler')
    expect(saved.emergencyContacts).toHaveLength(1)
    expect(saved.emergencyContacts[0].name).toBe('Pedro Costa')
    expect(saved.emergencyContacts[0].phones[0].number).toBe('7700 9988')
    expect(window.sessionStorage.getItem(DRAFT_STORAGE_KEY)).toBeNull()
    expect(router.currentRoute.value.name).toBe('home')
  })

  it('persists unsaved form draft in sessionStorage across tab switches and clears on Clear', async () => {
    const firstMount = await mountContactForm()
    await firstMount.wrapper.find('#contact-display-name').setValue('Draft Contact')
    await firstMount.wrapper.find('#contact-medical-notes').setValue('Allergy draft')
    await flushPromises()

    expect(window.sessionStorage.getItem(DRAFT_STORAGE_KEY)).toContain('Draft Contact')
    firstMount.wrapper.unmount()

    // Remount simulating return from Tags tab
    const secondMount = await mountContactForm()
    expect(secondMount.wrapper.find('#contact-display-name').element.value).toBe('Draft Contact')
    expect(secondMount.wrapper.find('#contact-medical-notes').element.value).toBe('Allergy draft')
    expect(secondMount.wrapper.text()).toContain('Unsaved draft restored')

    const clearBtn = secondMount.wrapper
      .findAll('button')
      .find((b) => b.text() === 'Clear')
    await clearBtn.trigger('click')
    await flushPromises()

    expect(secondMount.wrapper.find('#contact-display-name').element.value).toBe('')
    expect(window.sessionStorage.getItem(DRAFT_STORAGE_KEY)).toBeNull()
  })

  it('edits an existing contact, preserves id, refreshes updatedAt, and opens online map picker', async () => {
    const contactId = '018f0000-0000-7000-8000-000000000001'
    const { wrapper, router } = await mountContactForm(`/contacts/${contactId}/edit`, {
      id: contactId,
    })

    expect(wrapper.find('#contact-form-view-title').text()).toBe('Edit Contact')
    expect(wrapper.find('#contact-display-name').element.value).toBe('Maria Soares')
    expect(wrapper.find('#contact-date-of-birth').element.value).toBe('1985-03-10')

    // Online: Pick on Map button is visible
    const pickMapBtn = wrapper.findAll('button').find((b) => b.text() === 'Pick on Map')
    expect(pickMapBtn).toBeDefined()
    await pickMapBtn.trigger('click')
    await flushPromises()

    expect(wrapper.find('[role="dialog"]').exists()).toBe(true)
    const useCoordsBtn = wrapper.findAll('button').find((b) => b.text() === 'Use Coordinates')
    await useCoordsBtn.trigger('click')
    await flushPromises()

    expect(wrapper.find('#contact-gps').element.value).toBe('-8.556856, 125.560314')

    await wrapper.find('#contact-display-name').setValue('Maria Soares Updated')
    await wrapper.find('#contact-date-of-birth').setValue('1986-11-02')
    await wrapper.find('form.contact-form').trigger('submit')
    await flushPromises()

    const updated = mockDb.contacts.find((c) => c.id === contactId)
    expect(updated.displayName).toBe('Maria Soares Updated')
    expect(updated.dateOfBirth).toBe('1986-11-02')
    expect(updated.updatedAt).not.toBe('018f0000-0000-7000-8000-000000000010')
    expect(router.currentRoute.value.name).toBe('home')
  })

  it('hides Pick on Map button when offline and keeps manual GPS entry available', async () => {
    setNavigatorOnline(false)
    const { wrapper } = await mountContactForm()

    const pickMapBtn = wrapper.findAll('button').find((b) => b.text() === 'Pick on Map')
    expect(pickMapBtn).toBeUndefined()
    expect(wrapper.text()).toContain('Offline — enter coordinates manually')

    await wrapper.find('#contact-gps').setValue('-8.56, 125.57')
    expect(wrapper.text()).toContain('Valid coordinates (-8.56, 125.57)')

    // Going online dynamically reveals Pick on Map
    setNavigatorOnline(true)
    window.dispatchEvent(new Event('online'))
    await flushPromises()
    expect(wrapper.findAll('button').find((b) => b.text() === 'Pick on Map')).toBeDefined()
  })

  it('retains form state and draft when Localbase save fails', async () => {
    mockDb.failNextSave = true
    const { wrapper, router } = await mountContactForm()
    const uiStore = useUiStore()

    await wrapper.find('#contact-display-name').setValue('Unsaved Person')
    await wrapper.find('form.contact-form').trigger('submit')
    await flushPromises()

    expect(uiStore.errorBanner).toBe('IndexedDB write failed')
    expect(router.currentRoute.value.name).toBe('add')
    expect(window.sessionStorage.getItem(DRAFT_STORAGE_KEY)).toContain('Unsaved Person')
  })
})
