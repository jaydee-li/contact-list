import { describe, it, expect } from 'vitest'
import {
  formatPhoneDisplay,
  buildCallLink,
  buildSmsLink,
  buildWhatsAppLink,
  buildMailtoLink,
  buildCountryCodeOptions,
  sanitizeCountryCodeInput,
  stripLeadingZeros,
} from '../utils/phoneFormat.js'

describe('phoneFormat utilities', () => {
  it('formats phone numbers and builds tel/sms/wa.me links', () => {
    const phone = { id: '1', label: 'Mobile', countryCode: '+670', number: '07723-4567' }

    expect(formatPhoneDisplay(phone)).toBe('+670 07723-4567')
    expect(buildCallLink(phone)).toBe('tel:+67077234567')
    expect(buildSmsLink(phone)).toBe('sms:+67077234567')
    expect(buildWhatsAppLink(phone)).toBe('https://wa.me/67077234567')
  })

  it('strips leading zeros and handles missing/empty phone fields safely', () => {
    expect(stripLeadingZeros('00412345')).toBe('412345')
    expect(buildCallLink(null)).toBe('')
    expect(buildSmsLink({ countryCode: '670', number: '   ' })).toBe('')
    expect(buildWhatsAppLink({ countryCode: '670', number: '0000' })).toBe('')
    expect(formatPhoneDisplay({ countryCode: '670', number: '' })).toBe('')
  })

  it('sanitizes mailto links and rejects invalid or injection-laden emails', () => {
    expect(buildMailtoLink('  overseer@example.org  ')).toBe('mailto:overseer@example.org')
    expect(buildMailtoLink('')).toBe('')
    expect(buildMailtoLink('bad email@example.org')).toBe('')
    expect(buildMailtoLink('user@example.org?subject=evil')).toBe('')
  })

  it('sanitizes custom country code input and builds deduped options', () => {
    expect(sanitizeCountryCodeInput('+886')).toBe('886')
    expect(sanitizeCountryCodeInput('  +1-234 ')).toBe('1234')
    expect(sanitizeCountryCodeInput('')).toBe('')

    const options = buildCountryCodeOptions(['886', '64', '+49'], '886')
    expect(options.some((o) => o.code === '886')).toBe(true)
    expect(options.filter((o) => o.code === '886')).toHaveLength(1)
    expect(options.some((o) => o.code === '49' && o.custom)).toBe(true)
    // preset remains present once
    expect(options.filter((o) => o.code === '64')).toHaveLength(1)
  })
})
