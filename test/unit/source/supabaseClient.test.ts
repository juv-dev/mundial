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

    const mod = await import('../../../src/data/source/supabaseClient')

    expect(mod.supabaseUrl).toBe('https://demo.supabase.co')
    vi.unstubAllGlobals()
  })
})
