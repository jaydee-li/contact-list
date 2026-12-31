import { describe, it, expect, vi, beforeEach } from 'vitest'

const mockState = vi.hoisted(() => {
  const stores = {
    contacts: new Map(),
    tags: new Map(),
  }

  let activeCollection = ''
  let activeDocKey = null
  let throwOnSet = false

  const api = {
    config: { debug: true },
    collection(name) {
      activeCollection = name
      activeDocKey = null
      return api
    },
    doc(key) {
      activeDocKey = key
      return api
    },
    async get() {
      const store = stores[activeCollection]
      if (!store) return []
      return [...store.values()]
    },
    async set(payload) {
      if (throwOnSet) {
        throw new Error('IndexedDB write failed')
      }
      const store = stores[activeCollection]
      if (activeDocKey !== null) {
        store.set(activeDocKey, structuredClone(payload))
        return payload
      }
      if (Array.isArray(payload) && payload.length === 0) {
        store.clear()
      }
      return payload
    },
    async delete() {
      const store = stores[activeCollection]
      if (activeDocKey !== null) {
        store.delete(activeDocKey)
      }
    },
  }

  return {
    stores,
    api,
    setThrowOnSet(val) {
      throwOnSet = val
    },
  }
})

vi.mock('localbase', () => ({
  default: vi.fn(function MockLocalbase() {
    return mockState.api
  }),
}))

import {
  getAllContacts,
  saveContact,
  saveContactsBulk,
  deleteContact,
  clearAllContacts,
} from '../services/contactStorage.js'
import { getAllTags, saveAllTags, clearAllTags } from '../services/tagStorage.js'

describe('contactStorage & tagStorage services', () => {
  beforeEach(() => {
    mockState.stores.contacts.clear()
    mockState.stores.tags.clear()
    mockState.setThrowOnSet(false)
  })

  it('saves, loads, bulk-updates, deletes, and clears normalized contacts', async () => {
    await saveContact({
      id: '018f0000-0000-7000-8000-000000000001',
      updatedAt: '018f0000-0000-7000-8000-000000000001',
      displayName: 'Maria Soares',
      dateOfBirth: '1984-07-12',
      tags: ['  Bidau ', 'bidau', 'Medical'],
      phones: [{ id: 'p1', label: 'Mobile', countryCode: '670', number: '77234567' }],
    })

    let all = await getAllContacts()
    expect(all).toHaveLength(1)
    expect(all[0].tags).toEqual(['bidau', 'medical'])
    expect(all[0].dateOfBirth).toBe('1984-07-12')

    await saveContactsBulk([
      {
        id: '018f0000-0000-7000-8000-000000000002',
        updatedAt: '018f0000-0000-7000-8000-000000000002',
        displayName: 'Joao Martins',
      },
    ])
    const afterBulk = await getAllContacts()
    expect(afterBulk).toHaveLength(2)
    // Missing dateOfBirth normalizes to empty string for backward compatibility
    expect(afterBulk.find((c) => c.id === '018f0000-0000-7000-8000-000000000002').dateOfBirth).toBe(
      '',
    )

    await deleteContact('018f0000-0000-7000-8000-000000000001')
    all = await getAllContacts()
    expect(all).toHaveLength(1)
    expect(all[0].id).toBe('018f0000-0000-7000-8000-000000000002')

    await clearAllContacts()
    expect(await getAllContacts()).toEqual([])
  })

  it('propagates write errors during bulk save so Pinia stores can roll back', async () => {
    mockState.setThrowOnSet(true)
    await expect(
      saveContactsBulk([{ id: 'c1', updatedAt: 'u1', displayName: 'Test' }]),
    ).rejects.toThrow('IndexedDB write failed')
  })

  it('saves, normalizes, sorts, and clears tags as string arrays', async () => {
    const saved = await saveAllTags(['  Medical ', 'bidau', 'BIDAU', ''])
    expect(saved).toEqual(['bidau', 'medical'])
    expect(await getAllTags()).toEqual(['bidau', 'medical'])

    await clearAllTags()
    expect(await getAllTags()).toEqual([])
  })
})
