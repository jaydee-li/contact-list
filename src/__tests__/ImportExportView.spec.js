import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'

const mockDb = vi.hoisted(() => ({
  contacts: [],
  tags: [],
}))

vi.mock('../services/contactStorage.js', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    getAllContacts: vi.fn(async () => structuredClone(mockDb.contacts)),
    saveContactsBulk: vi.fn(async (contacts) => {
      const byId = new Map(mockDb.contacts.map((c) => [c.id, c]))
      for (const item of contacts) {
        byId.set(item.id, structuredClone(item))
      }
      mockDb.contacts = [...byId.values()]
      return structuredClone(contacts)
    }),
  }
})

vi.mock('../services/tagStorage.js', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    getAllTags: vi.fn(async () => [...mockDb.tags]),
    saveAllTags: vi.fn(async (nextTags) => {
      const normalized = actual.normalizeTagsCollection(nextTags)
      mockDb.tags = normalized
      return [...normalized]
    }),
  }
})

import ImportExportView from '../views/ImportExportView.vue'
import ImportDiffReview from '../components/ImportDiffReview.vue'
import * as jsonTransferService from '../services/jsonTransferService.js'
import { useI18n } from '../composables/useI18n.js'
import { useContactsStore } from '../stores/useContactsStore.js'
import { useTagsStore } from '../stores/useTagsStore.js'

function seedStoreData() {
  mockDb.tags = ['bidau', 'comoro', 'medical']
  mockDb.contacts = [
    {
      id: '018f0000-0000-7000-8000-000000000001',
      updatedAt: '018f0000-0000-7000-8000-000000000010',
      displayName: 'Maria Soares',
      firstName: 'Maria',
      middleName: '',
      lastName: 'Soares',
      phones: [{ id: 'p1', label: 'Mobile', countryCode: '670', number: '7723 4567' }],
      emails: [],
      address: 'Bidau',
      gpsCoordinates: '',
      medicalNotes: '',
      additionalNotes: '',
      tags: ['bidau', 'medical'],
      emergencyContacts: [],
    },
    {
      id: '018f0000-0000-7000-8000-000000000002',
      updatedAt: '01950000-0000-7000-8000-000000000050',
      displayName: 'Joao Martins',
      firstName: 'Joao',
      middleName: '',
      lastName: 'Martins',
      phones: [],
      emails: [],
      address: 'Comoro',
      gpsCoordinates: '',
      medicalNotes: 'No allergies',
      additionalNotes: '',
      tags: ['comoro'],
      emergencyContacts: [],
    },
    {
      id: '018f0000-0000-7000-8000-000000000003',
      updatedAt: '018f0000-0000-7000-8000-000000000012',
      displayName: 'Ana Costa',
      firstName: 'Ana',
      middleName: '',
      lastName: 'Costa',
      phones: [],
      emails: [],
      address: 'Dili',
      gpsCoordinates: '',
      medicalNotes: '',
      additionalNotes: '',
      tags: [],
      emergencyContacts: [],
    },
  ]
}

function createFakeJsonFile(name, payload) {
  const content = typeof payload === 'string' ? payload : JSON.stringify(payload)
  return {
    name,
    type: 'application/json',
    text: async () => content,
  }
}

describe('ImportExportView & ImportDiffReview', () => {
  beforeEach(() => {
    window.localStorage.clear()
    useI18n().resetLocale()
    seedStoreData()
    setActivePinia(createPinia())
  })

  it('supports multi-scope export (All, By Tag, Specific Contacts) and downloads .json bundle', async () => {
    const downloadSpy = vi
      .spyOn(jsonTransferService, 'downloadJsonBundle')
      .mockImplementation(() => {})

    const wrapper = mount(ImportExportView)
    await flushPromises()

    expect(wrapper.text()).toContain('3 contact(s) and 3 tag(s) ready to export.')

    // Switch to By Tag scope and select 'comoro'
    await wrapper.find('input[type="radio"][value="tags"]').setValue(true)
    await wrapper.find('input[type="checkbox"][value="comoro"]').setValue(true)
    expect(wrapper.text()).toContain('1 contact(s) and 1 tag(s) ready to export.')

    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Download .json Backup')
      .trigger('click')

    expect(downloadSpy).toHaveBeenCalledTimes(1)
    const [downloadedBundle, downloadedName] = downloadSpy.mock.calls[0]
    expect(downloadedName).toMatch(/^overseer-contacts-\d{4}-\d{2}-\d{2}\.json$/)
    expect(downloadedBundle.contacts.map((c) => c.displayName)).toEqual(['Joao Martins'])

    // Switch to Specific Contacts scope with empty selection -> inline validation error
    await wrapper.find('input[type="radio"][value="contacts"]').setValue(true)
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Download .json Backup')
      .trigger('click')
    expect(wrapper.find('.field-error').text()).toBe('Select at least one contact to export.')

    downloadSpy.mockRestore()
  })

  it('runs the 3-stage import pipeline: parse, side-by-side diff review, summary, and commit', async () => {
    const wrapper = mount(ImportExportView)
    await flushPromises()

    const incomingPayload = {
      schemaVersion: 1,
      exportedAt: '01950000-0000-7000-8000-000000000999',
      tags: ['Bidau', 'Medical', 'Atauro', 'SkippedOnly'],
      contacts: [
        // 1. Modified (incoming is newer)
        {
          ...mockDb.contacts[0],
          updatedAt: '01950000-0000-7000-8000-000000000200',
          address: 'Bidau Santana',
          medicalNotes: 'Updated allergy info',
        },
        // 2. Modified (existing is newer) -> user will skip this one
        {
          ...mockDb.contacts[1],
          updatedAt: '018f0000-0000-7000-8000-000000000001',
          address: 'Old Comoro Address',
          tags: ['comoro', 'skippedonly'],
        },
        // 3. Unchanged
        {
          ...mockDb.contacts[2],
        },
        // 4. New contact with new tag 'atauro'
        {
          id: '018f0000-0000-7000-8000-000000000004',
          updatedAt: '01950000-0000-7000-8000-000000000210',
          displayName: 'Pedro Alves',
          firstName: 'Pedro',
          middleName: '',
          lastName: 'Alves',
          phones: [],
          emails: [],
          address: 'Atauro Island',
          gpsCoordinates: '',
          medicalNotes: '',
          additionalNotes: '',
          tags: ['  Atauro  '],
          emergencyContacts: [],
        },
      ],
    }

    const file = createFakeJsonFile('backup.json', incomingPayload)
    const input = wrapper.find('#import-json-input')
    Object.defineProperty(input.element, 'files', {
      configurable: true,
      value: [file],
    })
    await input.trigger('change')
    await flushPromises()

    // Stage 2: Conflict 1 of 2 (Maria Soares - Incoming is newer)
    const diffReview = wrapper.findComponent(ImportDiffReview)
    expect(diffReview.exists()).toBe(true)
    expect(diffReview.text()).toContain('Conflict 1 of 2')
    expect(diffReview.text()).toContain('Maria Soares')
    expect(diffReview.text()).toContain('Incoming is newer')
    expect(diffReview.text()).toContain('Bidau Santana')
    // Only changed fields appear in table
    const firstConflictFields = diffReview
      .findAll('tbody .diff-col-field')
      .map((el) => el.text())
    expect(firstConflictFields).toEqual(['Address', 'Medical Notes'])

    await diffReview
      .findAll('button')
      .find((b) => b.text() === 'Accept Incoming Update')
      .trigger('click')
    await flushPromises()

    // Stage 2: Conflict 2 of 2 (Joao Martins - Existing is newer)
    expect(diffReview.text()).toContain('Conflict 2 of 2')
    expect(diffReview.text()).toContain('Joao Martins')
    expect(diffReview.text()).toContain('Existing is newer')

    await diffReview
      .findAll('button')
      .find((b) => b.text() === 'Keep Existing (Skip)')
      .trigger('click')
    await flushPromises()

    // Stage 3: Pre-Import Summary & Confirmation
    expect(wrapper.findComponent(ImportDiffReview).exists()).toBe(false)
    expect(wrapper.text()).toContain('Pre-Import Summary')
    const stats = wrapper.findAll('.summary-stat').map((el) => ({
      value: el.find('.summary-stat__value').text(),
      label: el.find('.summary-stat__label').text(),
    }))
    expect(stats).toEqual([
      { value: '1', label: 'New contacts to add' },
      { value: '1', label: 'Updates accepted' },
      { value: '1', label: 'Updates skipped' },
      { value: '1', label: 'Unchanged contacts' },
      { value: '1', label: 'New normalized tags to sync' },
    ])
    expect(wrapper.text()).toContain('Atauro')

    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Confirm & Save Import')
      .trigger('click')
    await flushPromises()

    const contactsStore = useContactsStore()
    const tagsStore = useTagsStore()

    expect(contactsStore.contacts).toHaveLength(4)
    expect(
      contactsStore.contacts.find((c) => c.displayName === 'Maria Soares').address,
    ).toBe('Bidau Santana')
    // Skipped update left Joao Martins unchanged
    expect(
      contactsStore.contacts.find((c) => c.displayName === 'Joao Martins').address,
    ).toBe('Comoro')
    expect(tagsStore.tags).toContain('atauro')
    expect(tagsStore.tags).not.toContain('skippedonly')
    expect(wrapper.text()).toContain('Import complete: added 1 and updated 1 contact(s), synced 1 new tag(s).')
  })

  it('shows inline validation error when importing malformed JSON', async () => {
    const wrapper = mount(ImportExportView)
    await flushPromises()

    const badFile = createFakeJsonFile('broken.json', '{not valid')
    const input = wrapper.find('#import-json-input')
    Object.defineProperty(input.element, 'files', {
      configurable: true,
      value: [badFile],
    })
    await input.trigger('change')
    await flushPromises()

    expect(wrapper.find('.field-error').text()).toContain('Invalid JSON file')
    expect(wrapper.findComponent(ImportDiffReview).exists()).toBe(false)
  })
})
