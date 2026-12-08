// @vitest-environment jsdom
import { beforeEach, describe, it, expect, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'

const source = vi.hoisted(() => ({
  saveResult: vi.fn(),
  resetResult: vi.fn(),
}))

vi.mock('../../../src/data/store', () => ({ source }))

import { useSaveResult } from '../../../src/hooks/useSaveResult'

describe('useSaveResult', () => {
  beforeEach(() => {
    source.saveResult.mockReset()
    source.resetResult.mockReset()
  })

  it('should save a result and report success', async () => {
    source.saveResult.mockResolvedValue({ ok: true })
    const { result } = renderHook(() => useSaveResult())

    let ok = false
    await act(async () => {
      ok = await result.current.save('G-1', 2, 1, [4, 3])
    })

    expect(ok).toBe(true)
    expect(source.saveResult).toHaveBeenCalledWith('G-1', 2, 1, [4, 3])
    expect(result.current.saving).toBe(false)
    expect(result.current.error).toBeNull()
  })

  it('should expose the error returned by the source when saving fails', async () => {
    source.saveResult.mockResolvedValue({ ok: false, error: 'denied' })
    const { result } = renderHook(() => useSaveResult())

    let ok = true
    await act(async () => {
      ok = await result.current.save('G-1', 2, 1)
    })

    expect(ok).toBe(false)
    expect(result.current.error).toBe('denied')
  })

  it('should use a default message when the source gives no error text', async () => {
    source.saveResult.mockResolvedValue({ ok: false, error: '' })
    const { result } = renderHook(() => useSaveResult())

    await act(async () => {
      await result.current.save('G-1', 2, 1)
    })

    expect(result.current.error).toBe('Error al guardar el resultado')
  })

  it('should expose a thrown error message and a fallback for non-errors on save', async () => {
    const { result } = renderHook(() => useSaveResult())

    source.saveResult.mockRejectedValueOnce(new Error('network down'))
    await act(async () => {
      await result.current.save('G-1', 2, 1)
    })
    expect(result.current.error).toBe('network down')

    source.saveResult.mockRejectedValueOnce('weird')
    await act(async () => {
      await result.current.save('G-1', 2, 1)
    })
    expect(result.current.error).toBe('Error inesperado al guardar')
  })

  it('should reset a result and report success', async () => {
    source.resetResult.mockResolvedValue({ ok: true })
    const { result } = renderHook(() => useSaveResult())

    let ok = false
    await act(async () => {
      ok = await result.current.reset('G-1')
    })

    expect(ok).toBe(true)
    expect(source.resetResult).toHaveBeenCalledWith('G-1')
  })

  it('should expose reset failures with the matching messages', async () => {
    const { result } = renderHook(() => useSaveResult())

    source.resetResult.mockResolvedValueOnce({ ok: false, error: '' })
    await act(async () => {
      await result.current.reset('G-1')
    })
    expect(result.current.error).toBe('Error al resetear el resultado')

    source.resetResult.mockResolvedValueOnce({ ok: false, error: 'locked' })
    await act(async () => {
      await result.current.reset('G-1')
    })
    expect(result.current.error).toBe('locked')

    source.resetResult.mockRejectedValueOnce(new Error('boom'))
    await act(async () => {
      await result.current.reset('G-1')
    })
    expect(result.current.error).toBe('boom')

    source.resetResult.mockRejectedValueOnce(42)
    await act(async () => {
      await result.current.reset('G-1')
    })
    expect(result.current.error).toBe('Error inesperado al resetear')
  })

  it('should clear the error on demand', async () => {
    source.saveResult.mockResolvedValue({ ok: false, error: 'denied' })
    const { result } = renderHook(() => useSaveResult())
    await act(async () => {
      await result.current.save('G-1', 1, 0)
    })

    act(() => result.current.clearError())

    expect(result.current.error).toBeNull()
  })
})
