// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import type { TournamentSnapshot } from '../../../src/data/types'

const store = vi.hoisted(() => {
  const listeners = new Set<() => void>()
  const state = { snapshot: { groups: [], matches: [], updatedAt: 0 } as TournamentSnapshot }
  return {
    listeners,
    state,
    source: {
      getSnapshot: () => state.snapshot,
      subscribe: (cb: () => void) => {
        listeners.add(cb)
        return () => listeners.delete(cb)
      },
    },
  }
})

vi.mock('../../../src/data/store', () => ({ source: store.source }))

import { useTournament } from '../../../src/hooks/useTournament'

describe('useTournament', () => {
  it('should return the current snapshot and re-render when the source notifies', () => {
    const { result, unmount } = renderHook(() => useTournament())
    expect(result.current.updatedAt).toBe(0)

    act(() => {
      store.state.snapshot = { groups: [], matches: [], updatedAt: 99 }
      store.listeners.forEach((l) => l())
    })

    expect(result.current.updatedAt).toBe(99)
    unmount()
    expect(store.listeners.size).toBe(0)
  })
})
