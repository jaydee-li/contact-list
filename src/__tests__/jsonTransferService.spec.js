import { describe, it, expect } from 'vitest'
import {
  analyzeImportBundle,
  buildExportBundle,
  compareUpdatedAtVersions,
  computeNewTagsToSync,
  formatExportFilename,
  parseAndValidateImportJson,
} from '../services/jsonTransferService.js'

const sampleContacts = [
  {
    id: '018f0000-0000-7000-8000-000000000001',
    updatedAt: '018f0000-0000-7000-8000-000000000010',
    displayName: 'Maria Soares',
    firstName: 'Maria',
    middleName: '',
    lastName: 'Soares',
    dateOfBirth: '1985-03-10',
    phones: [{ id: 'p1', label: 'Mobile', countryCode: '670', number: '7723 4567' }],
    emails: [{ id: 'e1', label: 'Personal', address: 'maria@example.com' }],
    address: 'Bidau, Dili',
    gpsCoordinates: '-8.556856, 125.560314',
    medicalNotes: 'Penicillin allergy',
    additionalNotes: '',
    tags: ['bidau', 'medical'],
    emergencyContacts: [],
  },
  {
    id: '018f0000-0000-7000-8000-000000000002',
    updatedAt: '018f0000-0000-7000-8000-000000000020',
    displayName: 'Joao Martins',
    firstName: 'Joao',
    middleName: '',
    lastName: 'Martins',
    dateOfBirth: '',
    phones: [],
    emails: [],
    address: 'Comoro',
    gpsCoordinates: '',
    medicalNotes: '',
    additionalNotes: '',
    tags: ['comoro'],
    emergencyContacts: [],
  },
]

describe('jsonTransferService', () => {
  it('formats export filenames and builds scoped export bundles', () => {
    expect(formatExportFilename(new Date(2026, 11, 9))).toBe('overseer-contacts-2026-12-09.json')

    const allBundle = buildExportBundle({
      scope: 'all',
      allContacts: sampleContacts,
      allTags: ['bidau', 'comoro', 'medical', 'unused'],
    })
    expect(allBundle.schemaVersion).toBe(1)
    expect(allBundle.contacts).toHaveLength(2)
    expect(allBundle.tags).toEqual(['bidau', 'comoro', 'medical', 'unused'])

    const tagBundle = buildExportBundle({
      scope: 'tags',
      allContacts: sampleContacts,
      allTags: ['bidau', 'comoro', 'medical'],
      selectedTags: ['  Comoro '],
    })
    expect(tagBundle.contacts.map((c) => c.id)).toEqual(['018f0000-0000-7000-8000-000000000002'])
    expect(tagBundle.tags).toEqual(['comoro'])

    const contactBundle = buildExportBundle({
      scope: 'contacts',
      allContacts: sampleContacts,
      allTags: ['bidau', 'comoro', 'medical'],
      selectedContactIds: ['018f0000-0000-7000-8000-000000000001'],
    })
    expect(contactBundle.contacts).toHaveLength(1)
    expect(contactBundle.tags).toEqual(['bidau', 'medical'])
  })

  it('validates and rejects malformed JSON import payloads', () => {
    expect(() => parseAndValidateImportJson('')).toThrow('empty')
    expect(() => parseAndValidateImportJson('{bad json')).toThrow('Invalid JSON')
    expect(() => parseAndValidateImportJson('{"tags": []}')).toThrow('Missing "contacts"')
    expect(() =>
      parseAndValidateImportJson(JSON.stringify({ contacts: [{ id: '1', displayName: '' }] })),
    ).toThrow('displayName')
    expect(() =>
      parseAndValidateImportJson(
        JSON.stringify({
          contacts: [
            { id: '1', displayName: 'A' },
            { id: '1', displayName: 'B' },
          ],
        }),
      ),
    ).toThrow('Duplicate contact id')
  })

  it('categorizes New, Unchanged, and Modified contacts with changed-field diffs only', () => {
    const bundle = parseAndValidateImportJson(
      JSON.stringify({
        schemaVersion: 1,
        tags: ['Bidau', 'Medical', 'Atauro'],
        contacts: [
          // Unchanged despite reversed tag order and newer updatedAt
          {
            ...sampleContacts[0],
            updatedAt: '01950000-0000-7000-8000-000000000099',
            tags: ['MEDICAL', ' bidau '],
          },
          // Modified address, medicalNotes & dateOfBirth
          {
            ...sampleContacts[1],
            updatedAt: '01950000-0000-7000-8000-000000000100',
            address: 'Comoro West',
            medicalNotes: 'Diabetes',
            dateOfBirth: '1992-01-15',
          },
          // Brand new contact
          {
            id: '018f0000-0000-7000-8000-000000000003',
            updatedAt: '01950000-0000-7000-8000-000000000101',
            displayName: 'Ana Costa',
            tags: ['Atauro'],
          },
        ],
      }),
    )

    const analysis = analyzeImportBundle(bundle, sampleContacts)
    expect(analysis.unchangedContacts).toHaveLength(1)
    expect(analysis.newContacts).toHaveLength(1)
    expect(analysis.modifiedContacts).toHaveLength(1)

    const conflict = analysis.modifiedContacts[0]
    expect(conflict.newerSide).toBe('incoming-newer')
    expect(conflict.diffs.map((d) => d.fieldKey)).toEqual(['dateOfBirth', 'address', 'medicalNotes'])
    expect(conflict.diffs.find((d) => d.fieldKey === 'dateOfBirth')).toEqual({
      fieldKey: 'dateOfBirth',
      existingValue: '',
      incomingValue: '1992-01-15',
    })
    expect(conflict.diffs.find((d) => d.fieldKey === 'address')).toEqual({
      fieldKey: 'address',
      existingValue: 'Comoro',
      incomingValue: 'Comoro West',
    })

    const newTags = computeNewTagsToSync({
      newContacts: analysis.newContacts,
      acceptedUpdates: [],
      skippedUpdates: [],
      bundleTags: analysis.bundleTags,
      existingTags: ['bidau', 'comoro', 'medical'],
    })
    expect(newTags).toEqual(['atauro'])
  })

  it('compares UUIDv7 updatedAt versions chronologically', () => {
    const older = '018f0000-0000-7000-8000-000000000010'
    const newer = '01950000-0000-7000-8000-000000000010'
    expect(compareUpdatedAtVersions(older, newer).newerSide).toBe('incoming-newer')
    expect(compareUpdatedAtVersions(newer, older).newerSide).toBe('existing-newer')
    expect(compareUpdatedAtVersions(older, older).newerSide).toBe('same-or-unknown')
  })
})
