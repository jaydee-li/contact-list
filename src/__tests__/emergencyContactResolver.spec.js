import { describe, expect, it } from 'vitest'
import {
  buildContactsById,
  resolveEmergencyContact,
  resolveEmergencyContacts,
} from '../utils/emergencyContactResolver.js'

function makeSource(overrides = {}) {
  return {
    id: 'source-1',
    updatedAt: '018f0000-0000-7000-8000-000000000010',
    displayName: 'Ana Source',
    firstName: 'Ana',
    middleName: '',
    lastName: 'Source',
    dateOfBirth: '',
    phones: [
      { id: 'ps1', label: 'Mobile', countryCode: '670', number: '70001111' },
      { id: 'ps2', label: '', countryCode: '670', number: '70002222' },
    ],
    emails: [
      { id: 'es1', label: 'Personal', address: 'not-an-email' },
      { id: 'es2', label: 'Work', address: 'ana.source@example.com' },
    ],
    address: '',
    gpsCoordinates: '',
    medicalNotes: '',
    additionalNotes: '',
    tags: [],
    emergencyContacts: [],
    ...overrides,
  }
}

describe('emergencyContactResolver', () => {
  it('builds a lookup map from contacts and ignores invalid entries', () => {
    const contacts = [makeSource(), null, { id: '' }, undefined]
    const map = buildContactsById(contacts)
    expect(map).toBeInstanceOf(Map)
    expect(map.size).toBe(1)
    expect(map.get('source-1').displayName).toBe('Ana Source')
    expect(buildContactsById(null).size).toBe(0)
  })

  it('resolves linked entries from the current source contact without mutating inputs', () => {
    const source = makeSource()
    const contactsById = buildContactsById([source])
    const ec = {
      id: 'ec-1',
      linkedContactId: 'source-1',
      name: 'Stale Snapshot',
      relationship: 'Sister',
      email: 'stale@example.com',
      phones: [{ id: 'ep-old', label: 'Old', countryCode: '670', number: '79990000' }],
    }
    const originalEc = structuredClone(ec)
    const originalSource = structuredClone(source)

    const resolved = resolveEmergencyContact(ec, contactsById)
    expect(resolved).toEqual({
      id: 'ec-1',
      linkedContactId: 'source-1',
      name: 'Ana Source',
      relationship: 'Sister',
      email: 'ana.source@example.com',
      phones: source.phones,
      isLinked: true,
      linkMissing: false,
    })
    expect(resolved.phones).not.toBe(source.phones)
    expect(resolved.phones[0]).not.toBe(source.phones[0])
    expect(ec).toEqual(originalEc)
    expect(source).toEqual(originalSource)
  })

  it('falls back to displayName then legal name when the source has no displayName', () => {
    const source = makeSource({ displayName: '', firstName: 'Ana', lastName: 'Source' })
    const resolved = resolveEmergencyContact(
      { id: 'ec-1', linkedContactId: 'source-1', relationship: 'Sister', email: '', phones: [] },
      buildContactsById([source]),
    )
    expect(resolved.name).toBe('Ana Source')
    expect(resolved.email).toBe('ana.source@example.com')
  })

  it('falls back to snapshot fields when a linked source is missing', () => {
    const ec = {
      id: 'ec-2',
      linkedContactId: 'deleted-source',
      name: 'Fallback Person',
      relationship: 'Friend',
      email: 'fallback@example.com',
      phones: [{ id: 'ep-fb', label: 'Mobile', countryCode: '670', number: '73334444' }],
    }

    const resolved = resolveEmergencyContact(ec, buildContactsById([]))
    expect(resolved.name).toBe('Fallback Person')
    expect(resolved.relationship).toBe('Friend')
    expect(resolved.email).toBe('fallback@example.com')
    expect(resolved.phones).toEqual(ec.phones)
    expect(resolved.phones).not.toBe(ec.phones)
    expect(resolved.isLinked).toBe(true)
    expect(resolved.linkMissing).toBe(true)
  })

  it('resolves manual entries from snapshot data and leaves relationship intact', () => {
    const ec = {
      id: 'ec-3',
      linkedContactId: '',
      name: 'Jose Soares',
      relationship: 'Brother',
      email: 'jose@example.com',
      phones: [{ id: 'ep-3', label: 'Mobile', countryCode: '670', number: '77998877' }],
    }
    const resolved = resolveEmergencyContact(ec, buildContactsById([makeSource()]))
    expect(resolved).toMatchObject({
      id: 'ec-3',
      linkedContactId: '',
      name: 'Jose Soares',
      relationship: 'Brother',
      email: 'jose@example.com',
      isLinked: false,
    })
    expect(resolved.linkMissing).toBeUndefined()
    expect(resolved.phones).toEqual(ec.phones)
  })

  it('resolves a list of emergency contacts in order', () => {
    const entries = [
      {
        id: 'ec-a',
        linkedContactId: 'source-1',
        name: 'Stale',
        relationship: 'Sister',
        email: '',
        phones: [],
      },
      {
        id: 'ec-b',
        linkedContactId: '',
        name: 'Manual',
        relationship: 'Friend',
        email: '',
        phones: [],
      },
    ]
    const resolved = resolveEmergencyContacts(entries, buildContactsById([makeSource()]))
    expect(resolved.map((item) => item.name)).toEqual(['Ana Source', 'Manual'])
    expect(resolveEmergencyContacts(null, new Map())).toEqual([])
  })
})
