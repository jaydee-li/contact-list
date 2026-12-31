import { describe, it, expect } from 'vitest'
import { buildContactsById } from '../utils/emergencyContactResolver.js'
import { filterContacts, normalizeTagKey, UNTAGGED_FILTER } from '../utils/contactSearch.js'

const sampleContacts = [
  {
    id: '1',
    updatedAt: '1',
    displayName: 'Maria Soares',
    firstName: 'Maria',
    middleName: '',
    lastName: 'Soares',
    phones: [{ id: 'p1', label: 'Mobile', countryCode: '670', number: '77234567' }],
    emails: [{ id: 'e1', label: 'Personal', address: 'maria@dili.tl' }],
    address: 'Bidau Lecidere',
    gpsCoordinates: '',
    medicalNotes: 'Penicillin allergy',
    additionalNotes: 'Zone 3',
    tags: ['bidau', 'medical'],
    emergencyContacts: [
      {
        id: 'ec1',
        linkedContactId: '',
        name: 'Jose Soares',
        relationship: 'Brother',
        email: '',
        phones: [{ id: 'ep1', label: 'Mobile', countryCode: '670', number: '77998877' }],
      },
    ],
  },
  {
    id: '2',
    updatedAt: '2',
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
    tags: [],
    emergencyContacts: [],
  },
]

describe('contactSearch utilities', () => {
  it('normalizes tag keys', () => {
    expect(normalizeTagKey('  Bidau  ')).toBe('bidau')
  })

  it('matches across nested fields and combines tag + query with AND logic', () => {
    expect(filterContacts(sampleContacts, 'penicillin')).toHaveLength(1)
    expect(filterContacts(sampleContacts, '77998877')).toHaveLength(1)
    expect(filterContacts(sampleContacts, 'jose')).toHaveLength(1)
    expect(filterContacts(sampleContacts, 'maria@dili.tl', 'bidau')).toHaveLength(1)
    expect(filterContacts(sampleContacts, 'maria', 'comoro')).toHaveLength(0)
  })

  it('supports filtering untagged contacts', () => {
    const untagged = filterContacts(sampleContacts, '', UNTAGGED_FILTER)
    expect(untagged).toHaveLength(1)
    expect(untagged[0].id).toBe('2')
  })

  it('matches linked emergency contacts using current source contact details with snapshot fallback', () => {
    const contacts = [
      {
        id: 'a',
        updatedAt: '1',
        displayName: 'Person A',
        firstName: 'Ana',
        middleName: '',
        lastName: 'Alpha',
        phones: [{ id: 'pa', label: 'Mobile', countryCode: '670', number: '70001111' }],
        emails: [{ id: 'ea', label: 'Work', address: 'ana.new@example.com' }],
        address: '',
        gpsCoordinates: '',
        medicalNotes: '',
        additionalNotes: '',
        tags: [],
        emergencyContacts: [],
      },
      {
        id: 'b',
        updatedAt: '2',
        displayName: 'Person B',
        firstName: 'Beto',
        middleName: '',
        lastName: 'Beta',
        phones: [],
        emails: [],
        address: '',
        gpsCoordinates: '',
        medicalNotes: '',
        additionalNotes: '',
        tags: [],
        emergencyContacts: [
          {
            id: 'ec-a',
            linkedContactId: 'a',
            name: 'Stale Name',
            relationship: 'Sister',
            email: 'stale@example.com',
            phones: [{ id: 'ep-old', label: 'Mobile', countryCode: '670', number: '71110000' }],
          },
        ],
      },
      {
        id: 'c',
        updatedAt: '3',
        displayName: 'Person C',
        firstName: 'Carla',
        middleName: '',
        lastName: 'Gamma',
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
            linkedContactId: 'missing-id',
            name: 'Fallback Person',
            relationship: 'Friend',
            email: 'fallback@example.com',
            phones: [
              { id: 'ep-fallback', label: 'Mobile', countryCode: '670', number: '73334444' },
            ],
          },
        ],
      },
    ]

    const contactsById = buildContactsById(contacts)

    // Matches current linked source name/phone/email (not stale snapshot values).
    expect(filterContacts(contacts, 'Person A', '', { contactsById }).map((c) => c.id)).toEqual([
      'a',
      'b',
    ])
    expect(filterContacts(contacts, 'Ana', '', { contactsById }).map((c) => c.id)).toEqual([
      'a',
      'b',
    ])
    expect(filterContacts(contacts, '70001111', '', { contactsById }).map((c) => c.id)).toEqual([
      'a',
      'b',
    ])
    expect(
      filterContacts(contacts, 'ana.new@example.com', '', { contactsById }).map((c) => c.id),
    ).toEqual(['a', 'b'])

    // Missing linked source falls back to snapshot safely.
    expect(
      filterContacts(contacts, 'Fallback Person', '', { contactsById }).map((c) => c.id),
    ).toEqual(['c'])
    expect(filterContacts(contacts, '73334444', '', { contactsById }).map((c) => c.id)).toEqual([
      'c',
    ])

    // No options keeps snapshot-only behavior (linked source current data not resolved).
    expect(filterContacts(contacts, 'Person A').map((c) => c.id)).toEqual(['a'])
    expect(filterContacts(contacts, 'Ana').map((c) => c.id)).toEqual(['a'])
    expect(filterContacts(contacts, 'Stale Name').map((c) => c.id)).toEqual(['b'])
  })
})
