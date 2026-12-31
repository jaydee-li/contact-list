import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'

const mockDb = vi.hoisted(() => ({
  contacts: [],
  tags: [],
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

import HomeView from '../views/HomeView.vue'
import ContactQuickCard from '../components/ContactQuickCard.vue'
import { routes } from '../router/index.js'
import { useI18n } from '../composables/useI18n.js'
import { STORAGE_KEYS } from '../services/settingsStorage.js'
import { useContactsStore } from '../stores/useContactsStore.js'
import { useUiStore } from '../stores/useUiStore.js'

function seedDirectory() {
  mockDb.tags = ['bidau', 'comoro', 'medical']
  mockDb.contacts = [
    {
      id: '018f0000-0000-7000-8000-000000000001',
      updatedAt: '018f0000-0000-7000-8000-000000000010',
      displayName: 'Maria Soares',
      firstName: 'Maria',
      middleName: 'B.',
      lastName: 'Soares',
      phones: [
        {
          id: 'p1',
          label: 'Mobile',
          countryCode: '670',
          number: '07723 4567',
        },
      ],
      emails: [
        {
          id: 'e1',
          label: 'Personal',
          address: 'maria@example.com',
        },
      ],
      address: 'Rua Bidau Lecidere\nDili',
      gpsCoordinates: '-8.556856, 125.560314',
      medicalNotes: 'Penicillin allergy',
      additionalNotes: 'Prefers afternoon visits',
      tags: ['bidau', 'medical'],
      emergencyContacts: [
        {
          id: 'ec1',
          name: 'Jose Soares',
          relationship: 'Spouse',
          email: 'jose@example.com',
          phones: [
            {
              id: 'ecp1',
              label: 'Mobile',
              countryCode: '670',
              number: '7711 2233',
            },
          ],
        },
      ],
    },
    {
      id: '018f0000-0000-7000-8000-000000000002',
      updatedAt: '018f0000-0000-7000-8000-000000000011',
      displayName: 'Joao Martins',
      firstName: 'Joao',
      middleName: '',
      lastName: 'Martins',
      phones: [],
      emails: [],
      address: 'Comoro',
      gpsCoordinates: '',
      medicalNotes: '',
      additionalNotes: '',
      tags: ['comoro'],
      emergencyContacts: [],
    },
    {
      id: '018f0000-0000-7000-8000-000000000003',
      updatedAt: '018f0000-0000-7000-8000-000000000012',
      displayName: 'Ana Costa',
      firstName: '',
      middleName: '',
      lastName: '',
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
}

async function mountHomeView() {
  const pinia = createPinia()
  setActivePinia(pinia)
  const router = createRouter({
    history: createMemoryHistory(),
    routes,
  })
  await router.push('/')
  await router.isReady()

  const wrapper = mount(HomeView, {
    global: {
      plugins: [pinia, router],
    },
  })
  await flushPromises()
  return { wrapper, router }
}

describe('HomeView, ContactQuickCard & ContactDetailModal', () => {
  beforeEach(() => {
    window.localStorage.clear()
    useI18n().resetLocale()
    seedDirectory()
  })

  it('initializes startup filter from valid defaultGroup and resets invalid defaultGroup', async () => {
    window.localStorage.setItem(STORAGE_KEYS.DEFAULT_GROUP, 'bidau')
    const first = await mountHomeView()
    expect(first.wrapper.findAllComponents(ContactQuickCard)).toHaveLength(1)
    expect(first.wrapper.text()).toContain('Maria Soares')
    first.wrapper.unmount()

    window.localStorage.setItem(STORAGE_KEYS.DEFAULT_GROUP, 'removed-group')
    const second = await mountHomeView()
    expect(useUiStore().selectedTagFilter).toBe('')
    expect(second.wrapper.findAllComponents(ContactQuickCard)).toHaveLength(3)
  })

  it('combines universal search and tag filter with strict AND logic', async () => {
    const { wrapper } = await mountHomeView()

    expect(wrapper.findAllComponents(ContactQuickCard)).toHaveLength(3)

    // Filter by tag 'bidau'
    await wrapper.find('#home-tag-filter').setValue('bidau')
    expect(wrapper.findAllComponents(ContactQuickCard)).toHaveLength(1)

    // Search matches emergency contact name inside 'bidau'
    await wrapper.find('#home-search-input').setValue('Jose Soares')
    expect(wrapper.findAllComponents(ContactQuickCard)).toHaveLength(1)

    // Search for Joao (who is in 'comoro', not 'bidau') -> AND yields 0 results
    await wrapper.find('#home-search-input').setValue('Joao')
    expect(wrapper.findAllComponents(ContactQuickCard)).toHaveLength(0)
    expect(wrapper.text()).toContain('No matching contacts')

    // Clear filters restores all 3 contacts
    const clearBtn = wrapper.findAll('button').find((b) => b.text() === 'Clear filters')
    await clearBtn.trigger('click')
    expect(wrapper.findAllComponents(ContactQuickCard)).toHaveLength(3)
  })

  it('renders quick card details with sanitized Call/SMS/WhatsApp links and @click.stop', async () => {
    const { wrapper } = await mountHomeView()
    const uiStore = useUiStore()

    const cards = wrapper.findAllComponents(ContactQuickCard)
    const mariaCard = cards.find((c) => c.text().includes('Maria Soares'))
    const anaCard = cards.find((c) => c.text().includes('Ana Costa'))

    expect(mariaCard.find('.contact-card__legal-name').text()).toBe('Maria B. Soares')
    expect(mariaCard.find('.contact-card__phone').text()).toBe('+670 07723 4567')

    const actionLinks = mariaCard.findAll('.quick-action-btn')
    expect(actionLinks.map((a) => a.attributes('href'))).toEqual([
      'tel:+67077234567',
      'sms:+67077234567',
      'https://wa.me/67077234567',
    ])

    // Tapping quick action button must not open ContactDetailModal
    await actionLinks[0].trigger('click')
    expect(uiStore.selectedContactId).toBeNull()
    expect(wrapper.find('[role="dialog"]').exists()).toBe(false)

    // Action links expose context-specific accessible names starting with visible label
    expect(actionLinks.map((a) => a.attributes('aria-label'))).toEqual([
      'Call — Maria Soares',
      'SMS — Maria Soares',
      'WhatsApp — Maria Soares',
    ])

    useI18n().setLocale('tet')
    await flushPromises()
    expect(mariaCard.findAll('.quick-action-btn').map((a) => a.attributes('aria-label'))).toEqual([
      'Telefone — Maria Soares',
      'Mensajen — Maria Soares',
      'WhatsApp — Maria Soares',
    ])
    useI18n().resetLocale()
    await flushPromises()

    // Card exposes a real button for opening details; <article> has no tabindex/aria-label
    const cardArticle = mariaCard.find('article.contact-card')
    expect(cardArticle.attributes('tabindex')).toBeUndefined()
    expect(cardArticle.attributes('aria-label')).toBeUndefined()

    const titleBtn = mariaCard.find('button.contact-card__title-btn')
    expect(titleBtn.attributes('aria-label')).toBe('Open details for Maria Soares')
    await titleBtn.trigger('click')
    await flushPromises()
    expect(uiStore.selectedContactId).toBe('018f0000-0000-7000-8000-000000000001')
    expect(wrapper.findAll('[role="dialog"]')).toHaveLength(1)

    // Contact without legal name or phone omits muted subtitle and phone actions gracefully
    expect(anaCard.find('.contact-card__legal-name').exists()).toBe(false)
    expect(anaCard.find('.contact-card__phone').exists()).toBe(false)
    expect(anaCard.find('.quick-action-btn').exists()).toBe(false)
  })

  it('matches and displays current linked emergency contact details with snapshot fallback', async () => {
    mockDb.tags = []
    mockDb.contacts = [
      {
        id: 'source-1',
        updatedAt: '018f0000-0000-7000-8000-000000000010',
        displayName: 'Ana Source',
        firstName: 'Ana',
        middleName: '',
        lastName: 'Source',
        phones: [{ id: 'ps1', label: 'Mobile', countryCode: '670', number: '70001111' }],
        emails: [{ id: 'es1', label: 'Work', address: 'ana.new@example.com' }],
        address: '',
        gpsCoordinates: '',
        medicalNotes: '',
        additionalNotes: '',
        tags: [],
        emergencyContacts: [],
      },
      {
        id: 'target-1',
        updatedAt: '018f0000-0000-7000-8000-000000000011',
        displayName: 'Beto Target',
        firstName: 'Beto',
        middleName: '',
        lastName: 'Target',
        phones: [{ id: 'pt1', label: 'Mobile', countryCode: '670', number: '72220000' }],
        emails: [],
        address: '',
        gpsCoordinates: '',
        medicalNotes: '',
        additionalNotes: '',
        tags: [],
        emergencyContacts: [
          {
            id: 'ec-linked',
            linkedContactId: 'source-1',
            name: 'Stale Snapshot',
            relationship: 'Sister',
            email: 'stale@example.com',
            phones: [{ id: 'pec-old', label: 'Old', countryCode: '670', number: '79990000' }],
          },
        ],
      },
      {
        id: 'target-2',
        updatedAt: '018f0000-0000-7000-8000-000000000012',
        displayName: 'Carla Missing Link',
        firstName: '',
        middleName: '',
        lastName: '',
        phones: [],
        emails: [],
        address: '',
        gpsCoordinates: '',
        medicalNotes: '',
        additionalNotes: '',
        tags: [],
        emergencyContacts: [
          {
            id: 'ec-missing',
            linkedContactId: 'missing-source',
            name: 'Fallback Person',
            relationship: 'Friend',
            email: '',
            phones: [{ id: 'pec-fb', label: 'Mobile', countryCode: '670', number: '73334444' }],
          },
        ],
      },
    ]

    const { wrapper } = await mountHomeView()

    // Search matches current source contact details (not stale snapshot) via linked emergency contact.
    await wrapper.find('#home-search-input').setValue('70001111')
    let cards = wrapper.findAllComponents(ContactQuickCard)
    expect(cards.map((c) => c.text()).join('\n')).toContain('Ana Source')
    expect(cards.map((c) => c.text()).join('\n')).toContain('Beto Target')
    expect(cards).toHaveLength(2) // source itself + target that references source

    await wrapper.find('#home-search-input').setValue('ana.new@example.com')
    cards = wrapper.findAllComponents(ContactQuickCard)
    expect(cards).toHaveLength(2)

    // Missing linked source falls back to snapshot for search (no crash).
    await wrapper.find('#home-search-input').setValue('Fallback Person')
    cards = wrapper.findAllComponents(ContactQuickCard)
    expect(cards).toHaveLength(1)
    expect(cards[0].text()).toContain('Carla Missing Link')

    // Detail modal shows resolved linked source details, not stale snapshot.
    await wrapper.find('#home-search-input').setValue('')
    const betoCard = wrapper
      .findAllComponents(ContactQuickCard)
      .find((c) => c.text().includes('Beto Target'))
    await betoCard.trigger('click')
    await flushPromises()

    const modal = wrapper.find('[role="dialog"]')
    expect(modal.exists()).toBe(true)
    expect(modal.text()).toContain('Ana Source')
    expect(modal.text()).toContain('+670 70001111')
    expect(modal.text()).toContain('Sister')
    expect(modal.text()).not.toContain('Stale Snapshot')
    expect(modal.text()).not.toContain('79990000')

    // Missing-link entry renders snapshot fallback safely.
    await modal
      .findAll('button')
      .find((b) => b.attributes('aria-label') === 'Close contact details')
      .trigger('click')
    await flushPromises()
    const carlaCard = wrapper
      .findAllComponents(ContactQuickCard)
      .find((c) => c.text().includes('Carla Missing Link'))
    await carlaCard.trigger('click')
    await flushPromises()
    const carlaModal = wrapper.find('[role="dialog"]')
    expect(carlaModal.text()).toContain('Fallback Person')
    expect(carlaModal.text()).toContain('+670 73334444')
  })

  it('opens ContactDetailModal with grouped sections, supports Edit navigation and confirmed Delete', async () => {
    const { wrapper, router } = await mountHomeView()
    const contactsStore = useContactsStore()

    const mariaCard = wrapper
      .findAllComponents(ContactQuickCard)
      .find((c) => c.text().includes('Maria Soares'))
    await mariaCard.trigger('click')
    await flushPromises()

    const modal = wrapper.find('[role="dialog"]')
    expect(modal.exists()).toBe(true)
    expect(modal.text()).toContain('Maria Soares')
    expect(modal.text()).toContain('Maria B. Soares')
    expect(modal.text()).toContain('Bidau')
    expect(modal.text()).toContain('maria@example.com')
    expect(modal.text()).toContain('Penicillin allergy')
    expect(modal.text()).toContain('Prefers afternoon visits')
    expect(modal.text()).toContain('Jose Soares')
    expect(modal.text()).toContain('Spouse')
    expect(modal.find('.gps-link').attributes('href')).toContain('-8.556856')

    // Click Edit -> navigates to edit-contact route
    const editBtn = modal.findAll('button').find((b) => b.text() === 'Edit')
    await editBtn.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.name).toBe('edit-contact')
    expect(router.currentRoute.value.params.id).toBe('018f0000-0000-7000-8000-000000000001')

    // Reopen detail on Home and confirm Delete
    await router.push('/')
    await flushPromises()
    const joaoCard = wrapper
      .findAllComponents(ContactQuickCard)
      .find((c) => c.text().includes('Joao Martins'))
    await joaoCard.trigger('click')
    await flushPromises()

    const joaoModal = wrapper.find('[role="dialog"]')
    await joaoModal
      .findAll('button')
      .find((b) => b.text() === 'Delete')
      .trigger('click')
    expect(joaoModal.text()).toContain('Delete "Joao Martins" permanently from this device?')

    await joaoModal
      .findAll('button')
      .find((b) => b.text() === 'Yes, Delete')
      .trigger('click')
    await flushPromises()

    expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
    expect(contactsStore.contacts).toHaveLength(2)
    expect(mockDb.contacts).toHaveLength(2)
  })
})
