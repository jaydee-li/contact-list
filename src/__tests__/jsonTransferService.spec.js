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
    expect(conflict.diffs.map((d) => d.fieldKey)).toEqual([
      'dateOfBirth',
      'address',
      'medicalNotes',
    ])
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

  it('preserves linked emergency contact IDs/snapshots in import and detects link changes in diffs', () => {
    const existing = [
      {
        ...sampleContacts[0],
        id: 'source-1',
        displayName: 'Ana Source',
        phones: [{ id: 'p-src', label: 'Mobile', countryCode: '670', number: '70001111' }],
        emails: [{ id: 'e-src', label: 'Work', address: 'ana.new@example.com' }],
        emergencyContacts: [],
      },
      {
        ...sampleContacts[1],
        id: 'target-1',
        displayName: 'Beto Target',
        emergencyContacts: [
          {
            id: 'ec-1',
            linkedContactId: '',
            name: 'Old Manual',
            relationship: 'Friend',
            email: 'old@example.com',
            phones: [{ id: 'ep1', label: 'Mobile', countryCode: '670', number: '71110000' }],
          },
        ],
      },
    ]

    const bundle = parseAndValidateImportJson(
      JSON.stringify({
        schemaVersion: 1,
        tags: [],
        contacts: [
          {
            ...existing[1],
            updatedAt: '01950000-0000-7000-8000-000000000100',
            emergencyContacts: [
              {
                id: 'ec-1',
                linkedContactId: 'source-1',
                name: 'Stale Snapshot',
                relationship: 'Friend',
                email: 'stale@example.com',
                phones: [{ id: 'ep-old', label: 'Old', countryCode: '670', number: '79990000' }],
              },
            ],
          },
        ],
      }),
    )

    // Old/missing linkedContactId imports normalize safely (already covered by normalization), and linked IDs are preserved.
    expect(bundle.contacts[0].emergencyContacts[0].linkedContactId).toBe('source-1')
    expect(bundle.contacts[0].emergencyContacts[0].name).toBe('Stale Snapshot')

    const analysis = analyzeImportBundle(bundle, existing)
    expect(analysis.modifiedContacts).toHaveLength(1)
    const diff = analysis.modifiedContacts[0].diffs.find((d) => d.fieldKey === 'emergencyContacts')
    expect(diff).toBeTruthy()
    // Diff display resolves linked source details for readability when source exists in merged context.
    expect(diff.incomingValue).toContain('Ana Source')
    expect(diff.incomingValue).toContain('ana.new@example.com')
    expect(diff.incomingValue).toContain('70001111')
  })

  it('keeps old emergency-contact records import-compatible when linkedContactId is missing', () => {
    const bundle = parseAndValidateImportJson(
      JSON.stringify({
        schemaVersion: 1,
        contacts: [
          {
            id: '018f0000-0000-7000-8000-000000000009',
            displayName: 'Legacy Contact',
            emergencyContacts: [
              {
                id: 'ec-legacy',
                name: 'Legacy EC',
                relationship: 'Neighbor',
                email: '',
                phones: [{ id: 'p1', label: 'Mobile', countryCode: '670', number: '70000000' }],
              },
            ],
          },
        ],
      }),
    )

    expect(bundle.contacts[0].emergencyContacts[0].linkedContactId).toBe('')
    expect(bundle.contacts[0].emergencyContacts[0].name).toBe('Legacy EC')
  })

  it('round-trips linkedContactId and snapshots through export and import', () => {
    const linkedContact = {
      ...sampleContacts[0],
      id: '018f0000-0000-7000-8000-000000000010',
      displayName: 'Target With Link',
      emergencyContacts: [
        {
          id: 'ec-linked',
          linkedContactId: 'source-1',
          name: 'Ana Snapshot',
          relationship: 'Sister',
          email: 'ana.snapshot@example.com',
          phones: [{ id: 'ep-1', label: 'Mobile', countryCode: '670', number: '70001111' }],
        },
      ],
    }

    const bundle = buildExportBundle({
      scope: 'all',
      allContacts: [linkedContact],
      allTags: ['bidau'],
    })
    const imported = parseAndValidateImportJson(JSON.stringify(bundle))

    expect(imported.contacts[0].emergencyContacts[0]).toMatchObject({
      id: 'ec-linked',
      linkedContactId: 'source-1',
      name: 'Ana Snapshot',
      relationship: 'Sister',
      email: 'ana.snapshot@example.com',
      phones: [{ id: 'ep-1', label: 'Mobile', countryCode: '670', number: '70001111' }],
    })
  })

  it('rejects unsupported future schema versions', () => {
    const json = JSON.stringify({ schemaVersion: 2, contacts: [] })
    expect(() => parseAndValidateImportJson(json)).toThrow(/Unsupported backup schemaVersion/i)
  })

  it('rejects oversized import payloads', () => {
    const json = JSON.stringify({
      schemaVersion: 1,
      contacts: [sampleContacts[0]],
    })
    expect(() => parseAndValidateImportJson(json, { maxBytes: 20 })).toThrow(/too large/i)
  })

  it('rejects imports with too many contacts', () => {
    const contacts = Array.from({ length: 5001 }, (_, i) => ({
      id: `018f0000-0000-7000-8000-${String(i).padStart(12, '0')}`,
      displayName: `Contact ${i}`,
    }))
    const json = JSON.stringify({ schemaVersion: 1, contacts })
    expect(() => parseAndValidateImportJson(json)).toThrow(/too many contacts/i)
  })

  it('falls back to snapshot values in diffs when a linked source is missing', () => {
    const existing = [
      {
        ...sampleContacts[0],
        id: 'target-1',
        displayName: 'Beto Target',
        emergencyContacts: [],
      },
    ]

    const bundle = parseAndValidateImportJson(
      JSON.stringify({
        schemaVersion: 1,
        tags: [],
        contacts: [
          {
            ...existing[0],
            updatedAt: '01950000-0000-7000-8000-000000000100',
            emergencyContacts: [
              {
                id: 'ec-missing',
                linkedContactId: 'deleted-source',
                name: 'Fallback Person',
                relationship: 'Friend',
                email: 'fallback@example.com',
                phones: [{ id: 'ep-fb', label: 'Mobile', countryCode: '670', number: '73334444' }],
              },
            ],
          },
        ],
      }),
    )

    const analysis = analyzeImportBundle(bundle, existing)
    expect(analysis.modifiedContacts).toHaveLength(1)
    const diff = analysis.modifiedContacts[0].diffs.find((d) => d.fieldKey === 'emergencyContacts')
    expect(diff).toBeTruthy()
    expect(diff.incomingValue).toContain('Fallback Person (Friend)')
    expect(diff.incomingValue).toContain('fallback@example.com')
    expect(diff.incomingValue).toContain('73334444')
  })

  it('compares UUIDv7 updatedAt versions chronologically', () => {
    const older = '018f0000-0000-7000-8000-000000000010'
    const newer = '01950000-0000-7000-8000-000000000010'
    expect(compareUpdatedAtVersions(older, newer).newerSide).toBe('incoming-newer')
    expect(compareUpdatedAtVersions(newer, older).newerSide).toBe('existing-newer')
    expect(compareUpdatedAtVersions(older, older).newerSide).toBe('same-or-unknown')
  })
})
