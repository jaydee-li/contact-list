import { describe, it, expect } from 'vitest'
import {
  generateUuidV7,
  isValidUuid,
  extractUuidV7Timestamp,
  compareUuidV7,
} from '../utils/uuid.js'

describe('uuid utilities', () => {
  it('generates valid RFC 9562 UUIDv7 strings with extractable timestamps', () => {
    const id = generateUuidV7()
    expect(isValidUuid(id)).toBe(true)

    const ts = extractUuidV7Timestamp(id)
    expect(typeof ts).toBe('number')
    expect(ts).toBeGreaterThan(1700000000000)
  })

  it('rejects non-UUIDv7 values in extractUuidV7Timestamp', () => {
    expect(extractUuidV7Timestamp('')).toBeNull()
    expect(extractUuidV7Timestamp('not-a-uuid')).toBeNull()
    // UUIDv4 has version nibble 4 instead of 7
    expect(extractUuidV7Timestamp('550e8400-e29b-41d4-a716-446655440000')).toBeNull()
  })

  it('orders UUIDv7 strings chronologically', () => {
    const earlier = '018f0000-0000-7000-8000-000000000001'
    const later = '018f0001-0000-7000-8000-000000000001'

    expect(compareUuidV7(earlier, later)).toBe(-1)
    expect(compareUuidV7(later, earlier)).toBe(1)
    expect(compareUuidV7(earlier, earlier)).toBe(0)
  })
})
