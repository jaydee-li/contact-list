import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

const mockDb = vi.hoisted(() => ({
  contacts: [],
  failSaveIds: new Set(),
  failDeleteIds: new Set(),
}))

vi.mock('../services/contactStorage.js', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    getAllContacts: vi.fn(async () => structuredClone(mockDb.contacts)),
    saveContact: vi.fn(async (contact) => {
      const normalized = actual.normalizeContactRecord(contact)
      if (mockDb.failSaveIds.has(normalized.id)) {
        throw new Error(`save failed: ${normalized.id}`)
      }
      const idx = mockDb.contacts.findIndex((c) => c.id === normalized.id)
      if (idx === -1) mockDb.contacts.push(structuredClone(normalized))
      else mockDb.contacts[idx] = structuredClone(normalized)
      return structuredClone(normalized)
    }),
    saveContactsBulk: vi.fn(async (contacts) => {
      const saved = []
      for (const contact of contacts) {
        const normalized = actual.normalizeContactRecord(contact)
        if (mockDb.failSaveIds.has(normalized.id)) {
          throw new Error(`bulk save failed: ${normalized.id}`)
        }
        const idx = mockDb.contacts.findIndex((c) => c.id === normalized.id)
        if (idx === -1) mockDb.contacts.push(structuredClone(normalized))
        else mockDb.contacts[idx] = structuredClone(normalized)
        saved.push(structuredClone(normalized))
      }
      return saved
    }),
    deleteContact: vi.fn(async (id) => {
      if (mockDb.failDeleteIds.has(id)) throw new Error(`delete failed: ${id}`)
      mockDb.contacts = mockDb.contacts.filter((c) => c.id !== id)
    }),
    clearAllContacts: vi.fn(async () => {
      mockDb.contacts = []
    }),
  }
})

import { useContactsStore } from '../stores/useContactsStore.js'
import { useUiStore } from '../stores/useUiStore.js'

/** Deep-clones Vue reactive proxies into plain data for test fixtures/assertions. */
function clonePlain(value) {
  return JSON.parse(JSON.stringify(value))
}

function seed() {
  mockDb.failSaveIds.clear()
  mockDb.failDeleteIds.clear()
  mockDb.contacts = [
    {
      id: 'source-1',
      updatedAt: '018f0000-0000-7000-8000-000000000010',
      displayName: 'Ana Source',
      firstName: 'Ana',
      middleName: '',
      lastName: 'Source',
      dateOfBirth: '',
      phones: [{ id: 'p-src', label: 'Mobile', countryCode: '670', number: '70001111' }],
      emails: [{ id: 'e-src', label: 'Work', address: 'ana.old@example.com' }],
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
      firstName: '',
      middleName: '',
      lastName: '',
      dateOfBirth: '',
      phones: [],
      emails: [],
      address: '',
      gpsCoordinates: '',
      medicalNotes: '',
      additionalNotes: '',
      tags: [],
      emergencyContacts: [
        {
          id: 'ec-1',
          linkedContactId: 'source-1',
          name: 'Stale Name',
          relationship: 'Sister',
          email: 'stale@example.com',
          phones: [{ id: 'ep-stale', label: 'Old', countryCode: '670', number: '79990000' }],
        },
      ],
    },
    {
      id: 'target-2',
      updatedAt: '018f0000-0000-7000-8000-000000000012',
      displayName: 'Carla Target',
      firstName: '',
      middleName: '',
      lastName: '',
      dateOfBirth: '',
      phones: [],
      emails: [],
      address: '',
      gpsCoordinates: '',
      medicalNotes: '',
      additionalNotes: '',
      tags: [],
      emergencyContacts: [
        {
          id: 'ec-2',
          linkedContactId: 'source-1',
          name: 'Stale Name 2',
          relationship: 'Friend',
          email: '',
          phones: [],
        },
      ],
    },
  ]
}

describe('useContactsStore linked emergency contact sync', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    seed()
  })

  it('refreshes linked emergency snapshots on referencing contacts when source is updated', async () => {
    const store = useContactsStore()
    await store.loadContacts()

    const source = store.contacts.find((c) => c.id === 'source-1')
    await store.updateContact({
      ...clonePlain(source),
      displayName: 'Ana Updated',
      emails: [{ id: 'e-src', label: 'Work', address: 'ana.new@example.com' }],
      phones: [{ id: 'p-src2', label: 'Mobile', countryCode: '670', number: '71112222' }],
    })

    const target1 = store.contacts.find((c) => c.id === 'target-1')
    const target2 = store.contacts.find((c) => c.id === 'target-2')
    expect(target1.emergencyContacts[0].linkedContactId).toBe('source-1')
    expect(target1.emergencyContacts[0].name).toBe('Ana Updated')
    expect(target1.emergencyContacts[0].email).toBe('ana.new@example.com')
    expect(target1.emergencyContacts[0].phones[0].number).toBe('71112222')
    expect(target1.emergencyContacts[0].phones[0].id).toBeTruthy()
    expect(target1.emergencyContacts[0].phones[0].id).not.toBe('p-src2')
    expect(target1.emergencyContacts[0].relationship).toBe('Sister')
    expect(target2.emergencyContacts[0].name).toBe('Ana Updated')
    expect(target1.updatedAt).not.toBe('018f0000-0000-7000-8000-000000000011')
    expect(target2.updatedAt).not.toBe('018f0000-0000-7000-8000-000000000012')

    // persisted too
    const persistedTarget1 = mockDb.contacts.find((c) => c.id === 'target-1')
    expect(persistedTarget1.emergencyContacts[0].name).toBe('Ana Updated')
  })

  it('silently converts linked references to manual snapshots when source is deleted', async () => {
    const store = useContactsStore()
    await store.loadContacts()

    await store.deleteContact('source-1')

    expect(store.contacts.find((c) => c.id === 'source-1')).toBeUndefined()
    const target1 = store.contacts.find((c) => c.id === 'target-1')
    const target2 = store.contacts.find((c) => c.id === 'target-2')

    expect(target1.emergencyContacts[0].linkedContactId).toBe('')
    expect(target1.emergencyContacts[0].name).toBe('Ana Source')
    expect(target1.emergencyContacts[0].email).toBe('ana.old@example.com')
    expect(target1.emergencyContacts[0].phones[0].number).toBe('70001111')
    expect(target1.emergencyContacts[0].relationship).toBe('Sister')
    expect(target1.updatedAt).not.toBe('018f0000-0000-7000-8000-000000000011')

    expect(target2.emergencyContacts[0].linkedContactId).toBe('')
    expect(target2.emergencyContacts[0].name).toBe('Ana Source')

    const persistedTarget1 = mockDb.contacts.find((c) => c.id === 'target-1')
    expect(persistedTarget1.emergencyContacts[0].linkedContactId).toBe('')
  })

  it('refreshes linked snapshots during import merge when source data changes', async () => {
    const store = useContactsStore()
    await store.loadContacts()

    await store.importMergedContacts([
      {
        id: 'source-1',
        updatedAt: '01950000-0000-7000-8000-000000000099',
        displayName: 'Ana Imported',
        firstName: 'Ana',
        middleName: '',
        lastName: 'Imported',
        dateOfBirth: '',
        phones: [{ id: 'p-new', label: 'Mobile', countryCode: '670', number: '73334444' }],
        emails: [{ id: 'e-new', label: 'Work', address: 'ana.imported@example.com' }],
        address: '',
        gpsCoordinates: '',
        medicalNotes: '',
        additionalNotes: '',
        tags: [],
        emergencyContacts: [],
      },
    ])

    const source = store.contacts.find((c) => c.id === 'source-1')
    const target1 = store.contacts.find((c) => c.id === 'target-1')
    expect(source.displayName).toBe('Ana Imported')
    expect(target1.emergencyContacts[0].linkedContactId).toBe('source-1')
    expect(target1.emergencyContacts[0].name).toBe('Ana Imported')
    expect(target1.emergencyContacts[0].email).toBe('ana.imported@example.com')
    expect(target1.emergencyContacts[0].phones[0].number).toBe('73334444')
  })

  it('rolls back and surfaces error when linked snapshot propagation fails during update', async () => {
    const store = useContactsStore()
    const ui = useUiStore()
    await store.loadContacts()
    const before = clonePlain(store.contacts)

    // Force failure when persisting affected target refresh.
    mockDb.failSaveIds.add('target-1')

    const source = store.contacts.find((c) => c.id === 'source-1')
    await expect(
      store.updateContact({
        ...clonePlain(source),
        displayName: 'Ana Broken Update',
      }),
    ).rejects.toThrow('bulk save failed')

    expect(store.contacts).toEqual(before)
    expect(ui.errorBanner).toContain('bulk save failed')
    const persistedSource = mockDb.contacts.find((c) => c.id === 'source-1')
    expect(persistedSource.displayName).toBe('Ana Source')
  })

  it('rolls back converted references and surfaces error when source deletion fails', async () => {
    const store = useContactsStore()
    const ui = useUiStore()
    await store.loadContacts()
    const before = clonePlain(store.contacts)

    mockDb.failDeleteIds.add('source-1')

    await expect(store.deleteContact('source-1')).rejects.toThrow('delete failed: source-1')

    expect(store.contacts).toEqual(before)
    expect(ui.errorBanner).toContain('delete failed: source-1')
    const persistedTarget1 = mockDb.contacts.find((c) => c.id === 'target-1')
    expect(persistedTarget1.emergencyContacts[0].linkedContactId).toBe('source-1')
    expect(persistedTarget1.emergencyContacts[0].name).toBe('Stale Name')
  })

  it('sanitizes malformed self-links on save/import paths', async () => {
    const store = useContactsStore()
    await store.loadContacts()

    await store.importMergedContacts([
      {
        id: 'self-1',
        updatedAt: '01950000-0000-7000-8000-000000000101',
        displayName: 'Self Linked',
        firstName: '',
        middleName: '',
        lastName: '',
        dateOfBirth: '',
        phones: [],
        emails: [],
        address: '',
        gpsCoordinates: '',
        medicalNotes: '',
        additionalNotes: '',
        tags: [],
        emergencyContacts: [
          {
            id: 'ec-self',
            linkedContactId: 'self-1',
            name: 'Should Become Manual',
            relationship: 'Me',
            email: '',
            phones: [],
          },
        ],
      },
    ])

    const saved = store.contacts.find((c) => c.id === 'self-1')
    expect(saved.emergencyContacts[0].linkedContactId).toBe('')
    expect(saved.emergencyContacts[0].name).toBe('Should Become Manual')
  })
})
