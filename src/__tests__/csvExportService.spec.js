import { describe, it, expect, vi, afterEach } from 'vitest'
import {
  CSV_EXPORT_FIELDS,
  DEFAULT_CSV_FIELD_KEYS,
  buildContactsCsv,
  downloadCsv,
  formatCsvExportFilename,
  formatUuidTimestampHuman,
  getContactCsvValue,
} from '../services/csvExportService.js'

const sampleContact = {
  id: '018f0000-0000-7000-8000-000000000001',
  updatedAt: '01950000-0000-7000-8000-000000000099',
  displayName: 'Maria Soares',
  firstName: 'Maria',
  middleName: 'da',
  lastName: 'Soares',
  dateOfBirth: '1985-03-10',
  phones: [
    { id: 'p1', label: 'Mobile', countryCode: '670', number: '7723 4567' },
    { id: 'p2', label: 'Home', countryCode: '670', number: '3334455' },
  ],
  emails: [
    { id: 'e1', label: 'Personal', address: 'maria@example.com' },
    { id: 'e2', label: 'Work', address: 'maria.work@example.com' },
  ],
  address: 'Bidau, Dili',
  gpsCoordinates: '-8.556856, 125.560314',
  medicalNotes: 'Penicillin allergy',
  additionalNotes: 'Prefers Tetun',
  tags: ['  Medical ', 'bidau', 'BIDAU', ''],
  emergencyContacts: [
    {
      id: 'ec1',
      name: 'Jose Soares',
      relationship: 'Brother',
      email: 'jose@example.com',
      phones: [{ id: 'ep1', label: 'Mobile', countryCode: '670', number: '7799 8877' }],
    },
  ],
}

describe('csvExportService', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('formats export filenames as overseer-contacts-YYYY-MM-DD.csv', () => {
    expect(formatCsvExportFilename(new Date(2026, 11, 9))).toBe('overseer-contacts-2026-12-09.csv')
    expect(formatCsvExportFilename(new Date(2026, 0, 5))).toBe('overseer-contacts-2026-01-05.csv')
  })

  it('formats UUIDv7 timestamps for humans and returns empty string for invalid values', () => {
    expect(formatUuidTimestampHuman('not-a-uuid', 'en')).toBe('')
    expect(formatUuidTimestampHuman('', 'en')).toBe('')
    expect(formatUuidTimestampHuman(null, 'en')).toBe('')

    const formatted = formatUuidTimestampHuman('018f0000-0000-7000-8000-000000000001', 'en')
    expect(typeof formatted).toBe('string')
    expect(formatted.length).toBeGreaterThan(0)
    // Should be parseable as a date-like formatted output (contains a year)
    expect(formatted).toMatch(/20\d{2}/)

    const tetFormatted = formatUuidTimestampHuman('018f0000-0000-7000-8000-000000000001', 'tet')
    expect(tetFormatted.length).toBeGreaterThan(0)
  })

  it('resolves CSV field values with readable formatting and safe fallbacks', () => {
    expect(getContactCsvValue(sampleContact, 'displayName')).toBe('Maria Soares')
    expect(getContactCsvValue(sampleContact, 'fullName')).toBe('Maria da Soares')
    expect(getContactCsvValue(sampleContact, 'dateOfBirth')).toBe('1985-03-10')
    expect(getContactCsvValue(sampleContact, 'address')).toBe('Bidau, Dili')
    expect(getContactCsvValue(sampleContact, 'gpsCoordinates')).toBe('-8.556856, 125.560314')
    expect(getContactCsvValue(sampleContact, 'medicalNotes')).toBe('Penicillin allergy')
    expect(getContactCsvValue(sampleContact, 'additionalNotes')).toBe('Prefers Tetun')

    const phones = getContactCsvValue(sampleContact, 'phones')
    expect(phones).toContain('Mobile:')
    expect(phones).toContain('Home:')
    expect(phones).toContain('+670')
    expect(phones).toContain('7723 4567')
    expect(phones).toContain('3334455')

    const emails = getContactCsvValue(sampleContact, 'emails')
    expect(emails).toBe('Personal: maria@example.com; Work: maria.work@example.com')

    // Tags are normalized, deduped, and human-labeled
    expect(getContactCsvValue(sampleContact, 'tags')).toBe('Medical; Bidau')

    const emergency = getContactCsvValue(sampleContact, 'emergencyContacts')
    expect(emergency).toContain('Jose Soares (Brother)')
    expect(emergency).toContain('jose@example.com')
    expect(emergency).toContain('+670')

    expect(getContactCsvValue(sampleContact, 'dateCreated', 'en')).toMatch(/20\d{2}/)
    expect(getContactCsvValue(sampleContact, 'lastUpdated', 'en')).toMatch(/20\d{2}/)

    // Unknown field / missing data fallbacks
    expect(getContactCsvValue(sampleContact, 'nope')).toBe('')
    expect(getContactCsvValue({ ...sampleContact, phones: undefined }, 'phones')).toBe('')
    expect(getContactCsvValue({ ...sampleContact, emails: null }, 'emails')).toBe('')
    expect(getContactCsvValue({ ...sampleContact, tags: null }, 'tags')).toBe('')
    expect(getContactCsvValue({ ...sampleContact, emergencyContacts: [] }, 'emergencyContacts')).toBe('')
  })

  it('builds UTF-8 BOM CSV with selected columns in canonical order and RFC 4180 escaping', () => {
    const headerLabelByKey = {
      displayName: 'Display Name',
      fullName: 'Full Name',
      dateOfBirth: 'Date of Birth',
      phones: 'Phones',
      emails: 'Emails',
      tags: 'Tags',
      address: 'Address',
      gpsCoordinates: 'GPS Coordinates',
      emergencyContacts: 'Emergency Contacts',
      medicalNotes: 'Medical Notes',
      additionalNotes: 'Additional Notes',
      dateCreated: 'Date Created',
      lastUpdated: 'Last Updated',
    }

    const contactWithSpecialChars = {
      ...sampleContact,
      displayName: 'Maria, "Mae" Soares',
      additionalNotes: 'Line 1\nLine 2',
      // Keep others simple for assertion clarity
      phones: [],
      emails: [],
      tags: [],
      emergencyContacts: [],
    }

    // Pass keys out of order; output should follow canonical CSV_EXPORT_FIELDS order
    const csv = buildContactsCsv({
      contacts: [contactWithSpecialChars],
      selectedFieldKeys: ['additionalNotes', 'dateOfBirth', 'displayName', 'address'],
      headerLabelByKey,
      locale: 'en',
    })

    expect(csv.startsWith('\uFEFF')).toBe(true)
    const lines = csv.replace(/^\uFEFF/, '').split('\r\n')
    expect(lines[0]).toBe('Display Name,Date of Birth,Address,Additional Notes')

    // RFC 4180: comma + quotes escaped, newline quoted
    expect(lines[1]).toContain('"Maria, ""Mae"" Soares"')
    expect(lines[1]).toContain('1985-03-10')
    expect(lines[1]).toContain('Bidau, Dili')
    expect(lines[1]).toContain('"Line 1\nLine 2"')

    // Unselected columns must not appear
    expect(lines[0]).not.toContain('Phones')
    expect(lines[0]).not.toContain('Medical Notes')
  })

  it('returns header-only CSV when no contacts are provided and respects empty column selection', () => {
    const headerLabelByKey = Object.fromEntries(CSV_EXPORT_FIELDS.map((f) => [f.key, f.labelKey]))
    const csv = buildContactsCsv({
      contacts: [],
      selectedFieldKeys: ['displayName', 'tags'],
      headerLabelByKey,
      locale: 'en',
    })
    const lines = csv.replace(/^\uFEFF/, '').split('\r\n')
    expect(lines).toEqual(['transfer.csvFields.displayName,transfer.csvFields.tags'])
  })

  it('exposes all default CSV field keys in canonical order', () => {
    expect(DEFAULT_CSV_FIELD_KEYS).toEqual(CSV_EXPORT_FIELDS.map((f) => f.key))
    expect(DEFAULT_CSV_FIELD_KEYS).toContain('displayName')
    expect(DEFAULT_CSV_FIELD_KEYS).toContain('lastUpdated')
  })

  it('downloads CSV content as a UTF-8 BOM blob with the provided filename', () => {
    const createObjectURL = vi.fn(() => 'blob:csv-test')
    const revokeObjectURL = vi.fn()
    const originalCreateObjectURL = URL.createObjectURL
    const originalRevokeObjectURL = URL.revokeObjectURL
    URL.createObjectURL = createObjectURL
    URL.revokeObjectURL = revokeObjectURL

    const click = vi.fn()
    const anchor = { href: '', download: '', style: {}, click }
    const createElementSpy = vi.spyOn(document, 'createElement').mockReturnValue(anchor)
    const appendSpy = vi.spyOn(document.body, 'appendChild').mockImplementation(() => anchor)
    const removeSpy = vi.spyOn(document.body, 'removeChild').mockImplementation(() => anchor)

    try {
      downloadCsv('\uFEFFa,b\r\n1,2', 'overseer-contacts-2026-12-09.csv')

      expect(createElementSpy).toHaveBeenCalledWith('a')
      expect(anchor.download).toBe('overseer-contacts-2026-12-09.csv')
      expect(anchor.href).toBe('blob:csv-test')
      expect(click).toHaveBeenCalledTimes(1)
      expect(appendSpy).toHaveBeenCalled()
      expect(removeSpy).toHaveBeenCalled()

      const blobArg = createObjectURL.mock.calls[0][0]
      expect(blobArg).toBeInstanceOf(Blob)
      expect(blobArg.type).toBe('text/csv;charset=utf-8;')
    } finally {
      URL.createObjectURL = originalCreateObjectURL
      URL.revokeObjectURL = originalRevokeObjectURL
    }
  })
})
