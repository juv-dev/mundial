// @vitest-environment jsdom
import { afterEach, describe, it, expect, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { ParticipantProvider, useParticipant } from '../../../src/hooks/useParticipant'

const wrapper = ({ children }: { children: ReactNode }) => <ParticipantProvider>{children}</ParticipantProvider>

describe('useParticipant', () => {
  afterEach(() => {
    localStorage.clear()
    vi.restoreAllMocks()
  })

  it('should default to no participant without a provider', () => {
    const { result } = renderHook(() => useParticipant())

    expect(result.current.participant).toBeNull()
    expect(() => result.current.setParticipant('x')).not.toThrow()
  })

  it('should restore the stored participant', () => {
    localStorage.setItem('mundial:participant', 'Ana')

    const { result } = renderHook(() => useParticipant(), { wrapper })

    expect(result.current.participant).toBe('Ana')
  })

  it('should trim, persist and expose the chosen participant', () => {
    const { result } = renderHook(() => useParticipant(), { wrapper })

    act(() => result.current.setParticipant('  Luis  '))

    expect(result.current.participant).toBe('Luis')
    expect(localStorage.getItem('mundial:participant')).toBe('Luis')
  })

  it('should ignore blank names', () => {
    const { result } = renderHook(() => useParticipant(), { wrapper })

    act(() => result.current.setParticipant('   '))

    expect(result.current.participant).toBeNull()
    expect(localStorage.getItem('mundial:participant')).toBeNull()
  })

  it('should keep working when storage is unavailable', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    const { result } = renderHook(() => useParticipant(), { wrapper })
    expect(result.current.participant).toBeNull()

    act(() => result.current.setParticipant('Eva'))

    expect(result.current.participant).toBe('Eva')
  })
})
