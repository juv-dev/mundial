import { afterEach, describe, it, expect, vi } from 'vitest'

describe('supabaseClient', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it('should throw when the supabase environment variables are missing', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', '')
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', '')

    await expect(import('../../../src/data/source/supabaseClient')).rejects.toThrow(
      'Missing required environment variables: VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY must be set.',
    )
  })

  it('should expose the configured url and a client when the variables are set', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://demo.supabase.co')
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon-key')
    vi.stubEnv('DEV', false)

    const mod = await import('../../../src/data/source/supabaseClient')

    expect(mod.supabaseUrl).toBe('https://demo.supabase.co')
    expect(typeof mod.supabase.from).toBe('function')
  })

  it('should route through the dev proxy when running in development', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://demo.supabase.co')
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon-key')
    vi.stubEnv('DEV', true)
    vi.stubGlobal('window', { location: { origin: 'http://localhost:5173' } })

    const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => new Response('[]', { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    const mod = await import('../../../src/data/source/supabaseClient')
    await mod.supabase.from('matches').select('*')

    expect(mod.supabaseUrl).toBe('https://demo.supabase.co')
    const [input] = fetchMock.mock.calls[0]
    const requested = input instanceof Request ? input.url : String(input)
    expect(requested.startsWith('http://localhost:5173/__supabase/rest/v1/matches')).toBe(true)
    vi.unstubAllGlobals()
  })
})
