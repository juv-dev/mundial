import { describe, it, expect } from 'vitest'
import { flagUrl, flagUrlByName } from '../../../src/data/flags'

describe('flagUrl', () => {
  it('should build the flag url for a known team code', () => {
    expect(flagUrl('MEX')).toBe('https://flagcdn.com/mx.svg')
  })

  it('should return null for an unknown team code', () => {
    expect(flagUrl('ZZZ')).toBeNull()
  })
})

describe('flagUrlByName', () => {
  it('should resolve an English team name case-insensitively', () => {
    expect(flagUrlByName('Spain')).toBe('https://flagcdn.com/es.svg')
  })

  it('should resolve a Spanish team name ignoring accents', () => {
    expect(flagUrlByName('  México ')).toBe('https://flagcdn.com/mx.svg')
  })

  it('should return null for an unknown team name', () => {
    expect(flagUrlByName('Atlantis')).toBeNull()
  })
})
