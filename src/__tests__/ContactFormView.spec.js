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
    saveContactsBulk: vi.fn(async (contacts) =>
      Promise.all(
        contacts.map(async (contact) => {
          if (mockDb.failNextSave) {
            mockDb.failNextSave = false
            throw new Error('IndexedDB write failed')
          }
          const normalized = actual.normalizeContactRecord(contact)
          const idx = mockDb.contacts.findIndex((c) => c.id === normalized.id)
          if (idx === -1) mockDb.contacts.push(structuredClone(normalized))
          else mockDb.contacts[idx] = structuredClone(normalized)
          return structuredClone(normalized)
        }),
      ),
    ),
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

    // Starter phone/email/emergency rows are shown by default (should pre-select default country code 64)
    const phoneInputs = wrapper.findAll('input[type="tel"]')
    expect(phoneInputs).toHaveLength(2) // 1 primary + 1 emergency
    expect(wrapper.find('select').element.value).toBe('64')
    await phoneInputs[0].setValue('021 123 456')

    await wrapper.find('input[type="email"]').setValue('ana@example.com')

    // Toggle official tag
    const medicalCheckbox = wrapper.find('input[type="checkbox"][value="medical"]')
    await medicalCheckbox.setValue(true)

    // Address, GPS, and notes
    await wrapper.find('#contact-address').setValue('Comoro, Dili')
    await wrapper.find('#contact-gps').setValue('-8.554000, 125.541000')
    await wrapper.find('#contact-medical-notes').setValue('Asthma inhaler')
    await wrapper.find('#contact-additional-notes').setValue('Available mornings')

    // Fill starter emergency contact card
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

    const clearBtn = secondMount.wrapper.findAll('button').find((b) => b.text() === 'Clear')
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

  it('links an existing contact as an emergency contact (snapshot + linked ID) and keeps relationship editable', async () => {
    mockDb.contacts.push({
      id: '018f0000-0000-7000-8000-000000000002',
      updatedAt: '018f0000-0000-7000-8000-000000000020',
      displayName: 'Ana Source',
      firstName: 'Ana',
      middleName: '',
      lastName: 'Source',
      dateOfBirth: '',
      phones: [{ id: 'p2', label: 'Mobile', countryCode: '670', number: '70001111' }],
      emails: [{ id: 'e2', label: 'Work', address: 'ana.source@example.com' }],
      address: '',
      gpsCoordinates: '',
      medicalNotes: '',
      additionalNotes: '',
      tags: ['medical'],
      emergencyContacts: [],
    })

    const { wrapper, router } = await mountContactForm()
    const contactsStore = useContactsStore()

    await wrapper.find('#contact-display-name').setValue('Beto Target')

    const linkInput = wrapper.find(
      'input[placeholder="Search contacts by name, phone, or email..."]',
    )
    await linkInput.setValue('Ana')
    await flushPromises()

    const linkResult = wrapper.findAll('button').find((b) => b.text().includes('Ana Source'))
    expect(linkResult).toBeTruthy()
    await linkResult.trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('Linked to Ana Source')
    expect(wrapper.text()).toContain('Name, email, and phone numbers come from the linked contact')

    const relationshipInput = wrapper.find('input[placeholder="e.g., Spouse, Brother"]')
    await relationshipInput.setValue('Sister')

    // Linked name/email are read-only/disabled.
    const ecNameInput = wrapper.find('input[placeholder="e.g., Jose Soares"]')
    expect(ecNameInput.attributes('disabled')).toBeDefined()
    expect(ecNameInput.element.value).toBe('Ana Source')
    const ecEmailInput = wrapper
      .findAll('input[type="email"]')
      .find((el) => el.element.value === 'ana.source@example.com')
    expect(ecEmailInput).toBeTruthy()
    expect(ecEmailInput.attributes('disabled')).toBeDefined()

    // Linked phone controls are replaced by read-only display.
    expect(wrapper.text()).toContain('+670 70001111')
    // Primary contact still has one phone row; linked emergency contact should not render editable phone rows.
    expect(wrapper.findAll('.phone-input-row').length).toBe(1)
    // Only the primary "Add Phone" button remains (emergency linked card hides its add-phone action).
    expect(
      wrapper.findAll('button').filter((b) => b.text().includes('Add Another Phone')).length,
    ).toBe(1)

    await wrapper.find('form.contact-form').trigger('submit')
    await flushPromises()

    const saved = contactsStore.contacts.find((c) => c.displayName === 'Beto Target')
    expect(router.currentRoute.value.name).toBe('home')
    expect(saved).toBeDefined()
    expect(saved.emergencyContacts).toHaveLength(1)
    expect(saved.emergencyContacts[0].linkedContactId).toBe('018f0000-0000-7000-8000-000000000002')
    expect(saved.emergencyContacts[0].relationship).toBe('Sister')
    expect(saved.emergencyContacts[0].name).toBe('Ana Source')
    expect(saved.emergencyContacts[0].email).toBe('ana.source@example.com')
    expect(saved.emergencyContacts[0].phones[0].number).toBe('70001111')
  })

  it('unlinks a linked emergency contact and keeps snapshot fields editable', async () => {
    mockDb.contacts.push({
      id: '018f0000-0000-7000-8000-000000000002',
      updatedAt: '018f0000-0000-7000-8000-000000000020',
      displayName: 'Ana Source',
      firstName: 'Ana',
      middleName: '',
      lastName: 'Source',
      dateOfBirth: '',
      phones: [{ id: 'p2', label: 'Mobile', countryCode: '670', number: '70001111' }],
      emails: [{ id: 'e2', label: 'Work', address: 'ana.source@example.com' }],
      address: '',
      gpsCoordinates: '',
      medicalNotes: '',
      additionalNotes: '',
      tags: [],
      emergencyContacts: [],
    })

    const { wrapper } = await mountContactForm()
    await wrapper.find('#contact-display-name').setValue('Beto Target')
    await wrapper
      .find('input[placeholder="Search contacts by name, phone, or email..."]')
      .setValue('Ana')
    await flushPromises()
    await wrapper
      .findAll('button')
      .find((b) => b.text().includes('Ana Source'))
      .trigger('click')
    await flushPromises()

    const unlinkBtn = wrapper.findAll('button').find((b) => b.text() === 'Unlink')
    await unlinkBtn.trigger('click')
    await flushPromises()

    expect(wrapper.text()).not.toContain('Linked to Ana Source')
    const ecNameInput = wrapper.find('input[placeholder="e.g., Jose Soares"]')
    expect(ecNameInput.attributes('disabled')).toBeUndefined()
    expect(ecNameInput.element.value).toBe('Ana Source')
    await ecNameInput.setValue('Ana Source Manual Copy')
    expect(ecNameInput.element.value).toBe('Ana Source Manual Copy')
  })

  it('excludes the edited contact and emergency-only people from link candidates', async () => {
    const contactId = '018f0000-0000-7000-8000-000000000001'
    mockDb.contacts.push({
      id: '018f0000-0000-7000-8000-000000000002',
      updatedAt: '018f0000-0000-7000-8000-000000000020',
      displayName: 'Ana Candidate',
      firstName: 'Ana',
      middleName: '',
      lastName: 'Candidate',
      dateOfBirth: '',
      phones: [{ id: 'p2', label: 'Mobile', countryCode: '670', number: '70003333' }],
      emails: [],
      address: '',
      gpsCoordinates: '',
      medicalNotes: '',
      additionalNotes: '',
      tags: [],
      emergencyContacts: [],
    })

    const { wrapper, router } = await mountContactForm(`/contacts/${contactId}/edit`, {
      id: contactId,
    })
    const contactsStore = useContactsStore()

    await wrapper
      .findAll('button')
      .find((b) => b.text().includes('Add Another Emergency Contact'))
      .trigger('click')

    const linkInputs = wrapper.findAll('input[type="search"]')
    expect(linkInputs).toHaveLength(2)
    const linkInput = linkInputs[1]

    // Self-link exclusion: current edited contact is never offered.
    await linkInput.setValue('Maria')
    await flushPromises()
    expect(wrapper.text()).toContain('No matching contacts.')
    expect(wrapper.find('.link-results').text()).not.toContain('Maria Soares')

    // Emergency-only people are out of scope for link candidates.
    await linkInput.setValue('Jose')
    await flushPromises()
    expect(wrapper.find('.link-results').text()).toContain('No matching contacts.')

    // A real top-level contact is selectable.
    await linkInput.setValue('Ana')
    await flushPromises()
    expect(wrapper.find('.link-results').text()).toContain('Ana Candidate')
    await wrapper
      .findAll('.link-result-btn')
      .find((b) => b.text().includes('Ana Candidate'))
      .trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('Linked to Ana Candidate')

    await wrapper.find('form.contact-form').trigger('submit')
    await flushPromises()

    expect(router.currentRoute.value.name).toBe('home')
    const saved = contactsStore.contacts.find((c) => c.id === contactId)
    const linked = saved.emergencyContacts.find(
      (ec) => ec.linkedContactId === '018f0000-0000-7000-8000-000000000002',
    )
    expect(linked).toBeDefined()
    expect(linked.name).toBe('Ana Candidate')
    expect(linked.phones[0].number).toBe('70003333')
  })

  it('shows an empty-state hint when there are no other contacts to link', async () => {
    mockDb.contacts = []
    const { wrapper } = await mountContactForm()
    expect(wrapper.text()).toContain('No other contacts available to link.')
  })

  it('refreshes linked emergency snapshot from latest source on save and converts missing source to manual', async () => {
    mockDb.contacts.push({
      id: '018f0000-0000-7000-8000-000000000002',
      updatedAt: '018f0000-0000-7000-8000-000000000020',
      displayName: 'Ana Source',
      firstName: 'Ana',
      middleName: '',
      lastName: 'Source',
      dateOfBirth: '',
      phones: [{ id: 'p2', label: 'Mobile', countryCode: '670', number: '70001111' }],
      emails: [{ id: 'e2', label: 'Work', address: 'ana.old@example.com' }],
      address: '',
      gpsCoordinates: '',
      medicalNotes: '',
      additionalNotes: '',
      tags: [],
      emergencyContacts: [],
    })

    const { wrapper } = await mountContactForm()
    const contactsStore = useContactsStore()

    await wrapper.find('#contact-display-name').setValue('Draft Target')
    await wrapper
      .find('input[placeholder="Search contacts by name, phone, or email..."]')
      .setValue('Ana')
    await flushPromises()
    await wrapper
      .findAll('button')
      .find((b) => b.text().includes('Ana Source'))
      .trigger('click')
    await flushPromises()

    // Simulate source contact changing while draft is open.
    const source = contactsStore.contacts.find(
      (c) => c.id === '018f0000-0000-7000-8000-000000000002',
    )
    await contactsStore.updateContact({
      ...JSON.parse(JSON.stringify(source)),
      displayName: 'Ana Updated',
      emails: [{ id: 'e2b', label: 'Work', address: 'ana.updated@example.com' }],
      phones: [{ id: 'p2b', label: 'Mobile', countryCode: '670', number: '75556666' }],
    })
    await flushPromises()

    await wrapper.find('form.contact-form').trigger('submit')
    await flushPromises()

    let saved = contactsStore.contacts.find((c) => c.displayName === 'Draft Target')
    expect(saved.emergencyContacts[0].linkedContactId).toBe('018f0000-0000-7000-8000-000000000002')
    expect(saved.emergencyContacts[0].name).toBe('Ana Updated')
    expect(saved.emergencyContacts[0].email).toBe('ana.updated@example.com')
    expect(saved.emergencyContacts[0].phones[0].number).toBe('75556666')
    expect(saved.emergencyContacts[0].phones[0].id).not.toBe('p2b')

    // Missing source at save time: link is silently converted to manual snapshot.
    wrapper.unmount()
    const second = await mountContactForm()
    const store2 = useContactsStore()
    await second.wrapper.find('#contact-display-name').setValue('Missing Source Target')
    await second.wrapper
      .find('input[placeholder="Search contacts by name, phone, or email..."]')
      .setValue('Ana')
    await flushPromises()
    await second.wrapper
      .findAll('button')
      .find((b) => b.text().includes('Ana Updated'))
      .trigger('click')
    await flushPromises()

    await store2.deleteContact('018f0000-0000-7000-8000-000000000002')
    await flushPromises()

    await second.wrapper.find('form.contact-form').trigger('submit')
    await flushPromises()

    saved = store2.contacts.find((c) => c.displayName === 'Missing Source Target')
    expect(saved.emergencyContacts[0].linkedContactId).toBe('')
    expect(saved.emergencyContacts[0].name).toBe('Ana Updated')
    expect(saved.emergencyContacts[0].email).toBe('ana.updated@example.com')
    expect(saved.emergencyContacts[0].phones[0].number).toBe('75556666')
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

  it('reorders phones, emails, and emergency contacts (and keeps emergency link query aligned)', async () => {
    mockDb.contacts.push({
      id: '018f0000-0000-7000-8000-000000000002',
      updatedAt: '018f0000-0000-7000-8000-000000000020',
      displayName: 'Ana Source',
      firstName: 'Ana',
      middleName: '',
      lastName: 'Source',
      dateOfBirth: '',
      phones: [{ id: 'p2', label: 'Mobile', countryCode: '670', number: '70001111' }],
      emails: [{ id: 'e2', label: 'Work', address: 'ana.source@example.com' }],
      address: '',
      gpsCoordinates: '',
      medicalNotes: '',
      additionalNotes: '',
      tags: [],
      emergencyContacts: [],
    })

    const { wrapper } = await mountContactForm()
    const contactsStore = useContactsStore()

    await wrapper.find('#contact-display-name').setValue('Ordered Contact')

    // Primary phones: fill first, add second, reorder so second becomes first.
    const phoneNumberInputs = () => wrapper.findAll('input[placeholder="e.g., 7723 4567"]')
    await phoneNumberInputs()[0].setValue('1111')
    const addPhoneButtons = () =>
      wrapper.findAll('button').filter((b) => b.text().includes('Add Another Phone'))
    await addPhoneButtons()[0].trigger('click') // primary add phone
    await flushPromises()
    await phoneNumberInputs()[0 + 1].setValue('2222') // new primary phone row (second overall is first emergency until index shifts)
    // After add, primary phone inputs are first two.
    // Reorder primary phone 2 up.
    const movePhoneUpButtons = () => wrapper.findAll('button[aria-label="Move Phone Number up"]')
    // First primary phone up is disabled; second primary phone is enabled (index 1 in visible list includes emergency phones too? only visible where showMoveControls true)
    await movePhoneUpButtons()[1].trigger('click')
    await flushPromises()
    const primaryPhones = phoneNumberInputs()
      .slice(0, 2)
      .map((i) => i.element.value)
    expect(primaryPhones).toEqual(['2222', '1111'])

    // Emails: fill first, add second, reorder.
    const emailInputs = () => wrapper.findAll('input[type="email"]')
    // emailInputs includes emergency email too (last one is emergency email)
    await emailInputs()[0].setValue('first@example.com')
    await wrapper
      .findAll('button')
      .find((b) => b.text().includes('Add Another Email'))
      .trigger('click')
    await flushPromises()
    const emailInputsAfterAdd = wrapper.findAll('input[type="email"]')
    await emailInputsAfterAdd[1].setValue('second@example.com')
    const moveEmailDown = wrapper.findAll('button[aria-label="Move Email Address down"]')[0]
    await moveEmailDown.trigger('click')
    await flushPromises()
    const primaryEmailValues = wrapper
      .findAll('input[type="email"]')
      .slice(0, 2)
      .map((i) => i.element.value)
    expect(primaryEmailValues).toEqual(['second@example.com', 'first@example.com'])

    // Emergency contacts: add a second card, link second card to Ana Source, then move it up.
    await wrapper
      .findAll('button')
      .find((b) => b.text().includes('Add Another Emergency Contact'))
      .trigger('click')
    await flushPromises()
    const linkInputs = wrapper.findAll(
      'input[placeholder="Search contacts by name, phone, or email..."]',
    )
    expect(linkInputs).toHaveLength(2)
    await linkInputs[1].setValue('Ana')
    await flushPromises()
    const anaResult = wrapper
      .findAll('.link-result-btn')
      .find((b) => b.text().includes('Ana Source'))
    await anaResult.trigger('click')
    await flushPromises()
    // Move emergency contact #2 up.
    const moveEcUpButtons = wrapper
      .findAll('button')
      .filter((b) => b.attributes('aria-label')?.startsWith('Move Emergency Contact #2 up'))
    expect(moveEcUpButtons.length).toBe(1)
    await moveEcUpButtons[0].trigger('click')
    await flushPromises()

    // After reorder, linked card should now be first and still linked.
    expect(wrapper.text()).toContain('Linked to Ana Source')
    const firstEcName = wrapper.findAll('input[placeholder="e.g., Jose Soares"]')[0]
    expect(firstEcName.element.value).toBe('Ana Source')
    expect(firstEcName.attributes('disabled')).toBeDefined()

    await wrapper.find('form.contact-form').trigger('submit')
    await flushPromises()

    const saved = contactsStore.contacts.find((c) => c.displayName === 'Ordered Contact')
    expect(saved.phones.map((p) => p.number)).toEqual(['2222', '1111'])
    expect(saved.emails.map((e) => e.address)).toEqual(['second@example.com', 'first@example.com'])
    expect(saved.emergencyContacts[0].linkedContactId).toBe('018f0000-0000-7000-8000-000000000002')
    expect(saved.emergencyContacts[0].name).toBe('Ana Source')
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
