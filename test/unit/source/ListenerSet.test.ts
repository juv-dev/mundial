import { describe, it, expect, vi } from 'vitest'
import { ListenerSet } from '../../../src/data/source/ListenerSet'

describe('ListenerSet', () => {
  it('should notify every subscribed listener', () => {
    const set = new ListenerSet()
    const a = vi.fn()
    const b = vi.fn()
    set.subscribe(a)
    set.subscribe(b)

    set.notify()

    expect(a).toHaveBeenCalledTimes(1)
    expect(b).toHaveBeenCalledTimes(1)
  })

  it('should stop notifying a listener after it unsubscribes', () => {
    const set = new ListenerSet()
    const a = vi.fn()
    const unsubscribe = set.subscribe(a)
    unsubscribe()

    set.notify()

    expect(a).not.toHaveBeenCalled()
  })
})
