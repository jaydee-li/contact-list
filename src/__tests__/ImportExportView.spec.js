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
    saveContact: vi.fn(async (contact) => {
      const normalized = actual.normalizeContactRecord(contact)
      const idx = mockDb.contacts.findIndex((c) => c.id === normalized.id)
      if (idx === -1) mockDb.contacts.push(structuredClone(normalized))
      else mockDb.contacts[idx] = structuredClone(normalized)
      return structuredClone(normalized)
    }),
    deleteContact: vi.fn(async (id) => {
      mockDb.contacts = mockDb.contacts.filter((c) => c.id !== id)
    }),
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
import * as csvExportService from '../services/csvExportService.js'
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
      .find((b) => b.text() === 'Download Backup File (.json)')
      .trigger('click')

    expect(downloadSpy).toHaveBeenCalledTimes(1)
    const [downloadedBundle, downloadedName] = downloadSpy.mock.calls[0]
    expect(downloadedName).toMatch(/^overseer-contacts-\d{4}-\d{2}-\d{2}\.json$/)
    expect(downloadedBundle.contacts.map((c) => c.displayName)).toEqual(['Joao Martins'])

    // Switch to Specific Contacts scope with empty selection -> inline validation error
    await wrapper.find('input[type="radio"][value="contacts"]').setValue(true)
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Download Backup File (.json)')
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
    const firstConflictFields = diffReview.findAll('tbody .diff-col-field').map((el) => el.text())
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
    expect(contactsStore.contacts.find((c) => c.displayName === 'Maria Soares').address).toBe(
      'Bidau Santana',
    )
    // Skipped update left Joao Martins unchanged
    expect(contactsStore.contacts.find((c) => c.displayName === 'Joao Martins').address).toBe(
      'Comoro',
    )
    expect(tagsStore.tags).toContain('atauro')
    expect(tagsStore.tags).not.toContain('skippedonly')
    expect(wrapper.text()).toContain(
      'Import complete: added 1 and updated 1 contact(s), synced 1 new tag(s).',
    )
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

  it('shows validation error for structurally invalid import payloads', async () => {
    const wrapper = mount(ImportExportView)
    await flushPromises()

    const badFile = createFakeJsonFile('missing-contacts.json', {
      schemaVersion: 1,
      tags: ['bidau'],
    })
    const input = wrapper.find('#import-json-input')
    Object.defineProperty(input.element, 'files', {
      configurable: true,
      value: [badFile],
    })
    await input.trigger('change')
    await flushPromises()

    expect(wrapper.find('.field-error').text()).toContain('Missing "contacts"')
    expect(wrapper.findComponent(ImportDiffReview).exists()).toBe(false)
  })

  it('shows import summary with nothing to commit when all imported contacts are unchanged', async () => {
    const wrapper = mount(ImportExportView)
    await flushPromises()

    const unchangedPayload = {
      schemaVersion: 1,
      exportedAt: '01950000-0000-7000-8000-000000000999',
      tags: ['bidau', 'comoro', 'medical'],
      contacts: structuredClone(mockDb.contacts),
    }

    const file = createFakeJsonFile('unchanged.json', unchangedPayload)
    const input = wrapper.find('#import-json-input')
    Object.defineProperty(input.element, 'files', {
      configurable: true,
      value: [file],
    })
    await input.trigger('change')
    await flushPromises()

    expect(wrapper.findComponent(ImportDiffReview).exists()).toBe(false)
    expect(wrapper.text()).toContain('Pre-Import Summary')
    const stats = wrapper.findAll('.summary-stat').map((el) => ({
      value: el.find('.summary-stat__value').text(),
      label: el.find('.summary-stat__label').text(),
    }))
    expect(stats).toEqual([
      { value: '0', label: 'New contacts to add' },
      { value: '0', label: 'Updates accepted' },
      { value: '0', label: 'Updates skipped' },
      { value: '3', label: 'Unchanged contacts' },
      { value: '0', label: 'New normalized tags to sync' },
    ])

    expect(wrapper.text()).toContain('No new contacts, accepted updates, or new tags to save.')
    const confirmButton = wrapper
      .findAll('button')
      .find((b) => b.text() === 'Confirm & Save Import')
    expect(confirmButton.attributes('disabled')).toBeDefined()
  })

  it('exports CSV with independent scope, selected columns, and localized headers', async () => {
    const downloadSpy = vi.spyOn(csvExportService, 'downloadCsv').mockImplementation(() => {})
    const buildSpy = vi.spyOn(csvExportService, 'buildContactsCsv')

    const wrapper = mount(ImportExportView)
    await flushPromises()

    expect(wrapper.text()).toContain('3 contact(s) ready for CSV export.')

    // CSV scope is independent from JSON scope: set JSON to tags but keep CSV on all
    await wrapper.find('input[type="radio"][name="json-export-scope"][value="tags"]').setValue(true)
    await wrapper.find('input[type="checkbox"][value="comoro"]').setValue(true)
    expect(wrapper.text()).toContain('1 contact(s) and 1 tag(s) ready to export.')
    expect(wrapper.text()).toContain('3 contact(s) ready for CSV export.')

    // Limit CSV columns to Display Name + Address (uncheck others)
    const csvColumnKeysToUncheck = csvExportService.DEFAULT_CSV_FIELD_KEYS.filter(
      (key) => key !== 'displayName' && key !== 'address',
    )
    for (const key of csvColumnKeysToUncheck) {
      const checkbox = wrapper.find(`input[type="checkbox"][value="${key}"]`)
      expect(checkbox.exists()).toBe(true)
      await checkbox.setValue(false)
    }

    const csvCard = wrapper.find('#csv-card-title').element.closest('section')
    const csvDownloadButton = Array.from(csvCard.querySelectorAll('button')).find((btn) =>
      btn.textContent.includes('Download Spreadsheet (.csv)'),
    )
    expect(csvDownloadButton).toBeTruthy()
    csvDownloadButton.click()
    await flushPromises()

    expect(buildSpy).toHaveBeenCalledTimes(1)
    const buildArgs = buildSpy.mock.calls[0][0]
    expect(buildArgs.selectedFieldKeys).toEqual(['displayName', 'address'])
    expect(buildArgs.locale).toBe('en')
    expect(buildArgs.headerLabelByKey.displayName).toBe('Display Name')
    expect(buildArgs.headerLabelByKey.address).toBe('Address')
    expect(buildArgs.contacts).toHaveLength(3)

    expect(downloadSpy).toHaveBeenCalledTimes(1)
    const [csvContent, filename] = downloadSpy.mock.calls[0]
    expect(filename).toMatch(/^overseer-contacts-\d{4}-\d{2}-\d{2}\.csv$/)
    expect(csvContent.startsWith('\uFEFF')).toBe(true)
    const [headerLine] = csvContent.replace(/^\uFEFF/, '').split('\r\n')
    expect(headerLine).toBe('Display Name,Address')
    expect(csvContent).toContain('Maria Soares')
    expect(csvContent).not.toContain('Medical Notes')

    expect(wrapper.text()).toContain('Downloaded')
    expect(wrapper.text()).toContain('(3 contact(s)).')

    downloadSpy.mockRestore()
    buildSpy.mockRestore()
  })

  it('applies CSV scope filtering and validates empty contact/column selections', async () => {
    const downloadSpy = vi.spyOn(csvExportService, 'downloadCsv').mockImplementation(() => {})

    const wrapper = mount(ImportExportView)
    await flushPromises()

    const csvCard = wrapper.find('#csv-card-title').element.closest('section')
    const getCsvButton = (label) =>
      Array.from(csvCard.querySelectorAll('button')).find((btn) => btn.textContent.includes(label))
    const getCsvError = () => csvCard.querySelector('.field-error')

    // Filter by tag scope inside CSV card
    const csvTagRadio = csvCard.querySelector(
      'input[type="radio"][name="csv-export-scope"][value="tags"]',
    )
    csvTagRadio.checked = true
    csvTagRadio.dispatchEvent(new Event('change', { bubbles: true }))
    await flushPromises()

    const comoroCheckbox = Array.from(csvCard.querySelectorAll('input[type="checkbox"]')).find(
      (el) => el.value === 'comoro',
    )
    comoroCheckbox.checked = true
    comoroCheckbox.dispatchEvent(new Event('change', { bubbles: true }))
    await flushPromises()

    expect(csvCard.textContent).toContain('1 contact(s) ready for CSV export.')

    getCsvButton('Download Spreadsheet (.csv)').click()
    await flushPromises()

    expect(downloadSpy).toHaveBeenCalledTimes(1)
    const [csvContent] = downloadSpy.mock.calls[0]
    expect(csvContent).toContain('Joao Martins')
    expect(csvContent).not.toContain('Maria Soares')
    expect(csvContent).not.toContain('Ana Costa')

    // CSV specific contacts scope with no selection -> validation error
    downloadSpy.mockClear()
    const csvContactsRadio = csvCard.querySelector(
      'input[type="radio"][name="csv-export-scope"][value="contacts"]',
    )
    csvContactsRadio.checked = true
    csvContactsRadio.dispatchEvent(new Event('change', { bubbles: true }))
    await flushPromises()

    getCsvButton('Download Spreadsheet (.csv)').click()
    await flushPromises()
    expect(getCsvError().textContent).toBe('Select at least one contact to export.')
    expect(downloadSpy).not.toHaveBeenCalled()

    // No columns selected -> column validation error
    const csvAllRadio = csvCard.querySelector(
      'input[type="radio"][name="csv-export-scope"][value="all"]',
    )
    csvAllRadio.checked = true
    csvAllRadio.dispatchEvent(new Event('change', { bubbles: true }))
    await flushPromises()

    getCsvButton('Clear').click()
    await flushPromises()
    getCsvButton('Download Spreadsheet (.csv)').click()
    await flushPromises()

    expect(getCsvError().textContent).toBe('Select at least one column to export.')
    expect(downloadSpy).not.toHaveBeenCalled()

    downloadSpy.mockRestore()
  })
})
