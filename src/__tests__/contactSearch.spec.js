import { describe, it, expect } from 'vitest'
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
})
