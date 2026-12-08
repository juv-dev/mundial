import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest'

const state = vi.hoisted(() => ({
  selectResult: { data: [] as unknown[] | null, error: null as unknown },
  updateResult: { data: [] as unknown[] | null, error: null as unknown },
  updatePayload: undefined as unknown,
  channelCallback: undefined as (() => void) | undefined,
  removeChannel: undefined as ReturnType<typeof vi.fn> | undefined,
}))

vi.mock('../../../src/data/source/supabaseClient', () => {
  const removeChannel = vi.fn()
  state.removeChannel = removeChannel
  const channel = {
    on: vi.fn((_event: string, _filter: unknown, cb: () => void) => {
      state.channelCallback = cb
      return channel
    }),
    subscribe: vi.fn(() => channel),
  }
  return {
    supabaseUrl: 'https://demo.supabase.co',
    supabase: {
      channel: vi.fn(() => channel),
      removeChannel,
      from: vi.fn(() => ({
        select: vi.fn(() => ({ order: vi.fn(async () => state.selectResult) })),
        update: vi.fn((payload: unknown) => {
          state.updatePayload = payload
          return { eq: vi.fn(() => ({ select: vi.fn(async () => state.updateResult) })) }
        }),
      })),
    },
  }
})

import { SupabaseDataSource } from '../../../src/data/source/SupabaseDataSource'

function row(over: Record<string, unknown> = {}) {
  return {
    id: 'G-1',
    stage: 'group',
    group_name: 'A',
    label: null,
    home_code: 'MEX',
    away_code: 'RSA',
    home_slot: null,
    away_slot: null,
    home_score: 2,
    away_score: 1,
    home_pens: null,
    away_pens: null,
    status: 'finished',
    kickoff: '2026-06-11T19:00:00Z',
    matchday: 1,
    updated_at: '2026-06-11T21:00:00Z',
    ...over,
  }
}

type FetchMock = ReturnType<typeof makeFetchMock>

function makeFetchMock(respond: () => Response) {
  return vi.fn(async (_url: string, _init?: RequestInit) => respond())
}

function firstCall(fetchMock: FetchMock) {
  const call = fetchMock.mock.calls.at(0)
  if (!call) throw new Error('fetch was not called')
  const [url, init] = call
  if (typeof init?.body !== 'string') throw new Error('fetch was called without a string body')
  return { url, body: JSON.parse(init.body) as Record<string, unknown> }
}

async function flush() {
  await new Promise((r) => setTimeout(r, 0))
}

describe('SupabaseDataSource', () => {
  beforeEach(() => {
    state.removeChannel?.mockClear()
    state.selectResult = { data: [], error: null }
    state.updateResult = { data: [], error: null }
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('should start with the twelve groups and no matches', () => {
    const snapshot = new SupabaseDataSource().getSnapshot()

    expect(snapshot.groups).toHaveLength(12)
    expect(snapshot.matches).toEqual([])
  })

  it('should load matches on start, map rows to domain matches and notify', async () => {
    state.selectResult = {
      data: [row(), row({ id: 'G-2', group_name: null, home_code: null, away_code: 'XXX', matchday: null, home_pens: 4, away_pens: 3 })],
      error: null,
    }
    const ds = new SupabaseDataSource()
    const listener = vi.fn()
    ds.subscribe(listener)

    ds.start()
    await flush()

    const [first, second] = ds.getSnapshot().matches
    expect(listener).toHaveBeenCalledTimes(1)
    expect(first).toMatchObject({ id: 'G-1', group: 'A', homeScore: 2, awayScore: 1, matchday: 1, status: 'finished' })
    expect(first.home?.code).toBe('MEX')
    expect(second).toMatchObject({ group: undefined, home: null, away: null, homePens: 4, awayPens: 3, matchday: undefined })
    ds.stop()
  })

  it('should keep the snapshot when loading fails', async () => {
    state.selectResult = { data: null, error: { message: 'boom' } }
    const ds = new SupabaseDataSource()

    ds.start()
    await flush()

    expect(ds.getSnapshot().matches).toEqual([])
    expect(ds.getSnapshot().updatedAt).toBe(0)
  })

  it('should reload when the realtime channel reports a change and remove the channel on stop', async () => {
    const ds = new SupabaseDataSource()
    ds.start()
    await flush()
    state.selectResult = { data: [row()], error: null }

    state.channelCallback?.()
    await flush()
    expect(ds.getSnapshot().matches).toHaveLength(1)

    ds.stop()
    expect(state.removeChannel).toHaveBeenCalledTimes(1)
    ds.stop()
    expect(state.removeChannel).toHaveBeenCalledTimes(1)
  })

  it('should save a result directly in development and update the snapshot', async () => {
    state.selectResult = { data: [row({ home_score: 0, away_score: 0 })], error: null }
    const ds = new SupabaseDataSource()
    ds.start()
    await flush()
    state.updateResult = { data: [row({ home_score: 3, away_score: 3, home_pens: 5, away_pens: 4 })], error: null }
    const listener = vi.fn()
    ds.subscribe(listener)

    const result = await ds.saveResult('G-1', 3, 3, [5, 4])

    expect(result).toEqual({ ok: true })
    expect(state.updatePayload).toMatchObject({ home_score: 3, away_score: 3, home_pens: 5, away_pens: 4, status: 'finished' })
    expect(ds.getSnapshot().matches[0]).toMatchObject({ homeScore: 3, homePens: 5 })
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('should send null penalties when none are given', async () => {
    state.updateResult = { data: [row()], error: null }

    await new SupabaseDataSource().saveResult('G-1', 1, 0, undefined)

    expect(state.updatePayload).toMatchObject({ home_pens: null, away_pens: null })
  })

  it('should report an error when no row was updated', async () => {
    const result = await new SupabaseDataSource().saveResult('G-1', 1, 0, undefined)

    expect(result).toEqual({ ok: false, error: 'No se guardó el resultado' })
  })

  it('should report the supabase error when the update fails', async () => {
    state.updateResult = { data: null, error: new Error('permission denied') }

    const result = await new SupabaseDataSource().saveResult('G-1', 1, 0, undefined)

    expect(result).toEqual({ ok: false, error: 'permission denied' })
  })

  it('should stringify non-error failures', async () => {
    state.updateResult = { data: null, error: 'plain failure' }

    const result = await new SupabaseDataSource().resetResult('G-1')

    expect(result).toEqual({ ok: false, error: 'plain failure' })
  })

  it('should post to the proxy outside development', async () => {
    vi.stubEnv('DEV', false)
    const fetchMock = makeFetchMock(() => new Response(JSON.stringify([row()]), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    const result = await new SupabaseDataSource().saveResult('G-1', 2, 1, undefined)

    expect(result).toEqual({ ok: true })
    const { url, body } = firstCall(fetchMock)
    expect(url).toBe('/api/save-result')
    expect(body).toMatchObject({
      matchId: 'G-1',
      supabaseUrl: 'https://demo.supabase.co',
      resetOnly: false,
      home_score: 2,
    })
  })

  it('should surface the proxy error message', async () => {
    vi.stubEnv('DEV', false)
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ error: 'nope' }), { status: 500 })))

    const result = await new SupabaseDataSource().saveResult('G-1', 2, 1, undefined)

    expect(result).toEqual({ ok: false, error: 'nope' })
  })

  it('should fall back to the status code when the proxy body is not json', async () => {
    vi.stubEnv('DEV', false)
    vi.stubGlobal('fetch', vi.fn(async () => new Response('bad gateway', { status: 502 })))

    const result = await new SupabaseDataSource().saveResult('G-1', 2, 1, undefined)

    expect(result).toEqual({ ok: false, error: 'save-result proxy returned 502' })
  })

  it('should reset a result with the stored row when the update returns it', async () => {
    state.selectResult = { data: [row()], error: null }
    const ds = new SupabaseDataSource()
    ds.start()
    await flush()
    state.updateResult = { data: [row({ home_score: 0, away_score: 0, status: 'scheduled' })], error: null }

    const result = await ds.resetResult('G-1')

    expect(result).toEqual({ ok: true })
    expect(state.updatePayload).toMatchObject({ home_score: null, status: 'scheduled' })
    expect(ds.getSnapshot().matches.at(0)?.status).toBe('scheduled')
  })

  it('should reset the local match when the update returns no rows', async () => {
    state.selectResult = { data: [row(), row({ id: 'G-2' })], error: null }
    const ds = new SupabaseDataSource()
    ds.start()
    await flush()

    const result = await ds.resetResult('G-1')

    expect(result).toEqual({ ok: true })
    const matches = ds.getSnapshot().matches
    expect(matches.at(0)).toMatchObject({ status: 'scheduled', homePens: undefined })
    expect(matches.at(1)?.status).toBe('finished')
  })

  it('should reset through the proxy outside development', async () => {
    vi.stubEnv('DEV', false)
    const fetchMock = makeFetchMock(() => new Response('[]', { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    const result = await new SupabaseDataSource().resetResult('G-1')

    expect(result).toEqual({ ok: true })
    expect(firstCall(fetchMock).body).toMatchObject({ resetOnly: true, status: 'scheduled' })
  })
})
