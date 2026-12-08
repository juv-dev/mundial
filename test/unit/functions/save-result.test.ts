import { afterEach, describe, it, expect, vi } from 'vitest'
import { onRequest } from '../../../functions/api/save-result.js'

function post(body: unknown) {
  return new Request('https://app.test/api/save-result', { method: 'POST', body: JSON.stringify(body) })
}

const config = { matchId: 'KO-73', supabaseUrl: 'https://demo.supabase.co', supabaseKey: 'key' }

describe('save-result function', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('should answer CORS preflight requests', async () => {
    const res = await onRequest({ request: new Request('https://app.test/api/save-result', { method: 'OPTIONS' }) })

    expect(res.status).toBe(200)
    expect(res.headers.get('Access-Control-Allow-Methods')).toBe('POST, OPTIONS')
    expect(res.headers.get('Access-Control-Max-Age')).toBe('86400')
  })

  it('should reject methods other than POST', async () => {
    const res = await onRequest({ request: new Request('https://app.test/api/save-result') })

    expect(res.status).toBe(405)
    expect(await res.text()).toBe('Method Not Allowed')
  })

  it('should fail when the supabase configuration is missing', async () => {
    const res = await onRequest({ request: post({ matchId: 'x' }) })

    expect(res.status).toBe(500)
    expect(await res.json()).toEqual({ error: 'Supabase configuration missing' })
  })

  it('should patch the match with a finished result and return the rows', async () => {
    const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => new Response(JSON.stringify([{ id: 'KO-73' }]), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    const res = await onRequest({ request: post({ ...config, homeScore: 2, away_score: 1, homePens: 4, away_pens: 3 }) })

    expect(res.status).toBe(200)
    expect(await res.json()).toEqual([{ id: 'KO-73' }])
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('https://demo.supabase.co/rest/v1/matches?id=eq.KO-73&select=*')
    expect(init.method).toBe('PATCH')
    expect(JSON.parse(init.body as string)).toMatchObject({
      home_score: 2,
      away_score: 1,
      home_pens: 4,
      away_pens: 3,
      status: 'finished',
    })
  })

  it('should clear the result when resetOnly is set', async () => {
    const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => new Response('', { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    const res = await onRequest({ request: post({ ...config, resetOnly: true }) })

    expect(await res.json()).toEqual([])
    const init = fetchMock.mock.calls[0][1]
    expect(JSON.parse(init.body as string)).toMatchObject({
      home_score: null,
      away_score: null,
      status: 'scheduled',
    })
  })

  it('should default missing scores to null', async () => {
    const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => new Response('{}', { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    const res = await onRequest({ request: post(config) })

    expect(await res.json()).toEqual([])
    const init = fetchMock.mock.calls[0][1]
    expect(JSON.parse(init.body as string)).toMatchObject({ home_score: null, home_pens: null })
  })

  it('should forward the upstream status and detail when supabase rejects the patch', async () => {
    vi.stubGlobal('fetch', vi.fn(async (_url: string, _init: RequestInit) => new Response('forbidden', { status: 403 })))

    const res = await onRequest({ request: post(config) })

    expect(res.status).toBe(403)
    expect(await res.json()).toEqual({ error: 'Supabase PATCH failed: 403', detail: 'forbidden' })
  })

  it('should use an empty detail when the upstream body cannot be read', async () => {
    const broken = { ok: false, status: 500, text: () => Promise.reject(new Error('x')) }
    vi.stubGlobal('fetch', vi.fn(async () => broken))

    const res = await onRequest({ request: post(config) })

    expect(await res.json()).toEqual({ error: 'Supabase PATCH failed: 500', detail: '' })
  })

  it('should report invalid json bodies as a server error', async () => {
    const res = await onRequest({ request: new Request('https://app.test/x', { method: 'POST', body: '{' }) })

    expect(res.status).toBe(500)
    expect(typeof (await res.json()).error).toBe('string')
  })

  it('should stringify non-error failures', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject('offline')))

    const res = await onRequest({ request: post(config) })

    expect(await res.json()).toEqual({ error: 'offline' })
  })
})
