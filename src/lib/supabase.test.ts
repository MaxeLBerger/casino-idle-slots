import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co');
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'test-key');
  vi.stubEnv('VITE_ENABLE_DEMO_MODE', 'false');
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.doUnmock('@/lib/supabase-client');
});

describe('initSupabase', () => {
  it('legt den Client im Backend-Modus erst beim Aufruf an', async () => {
    const client = {};
    vi.doMock('@/lib/supabase-client', () => ({ createClient: () => client }));
    const backend = await import('@/lib/supabase');
    expect(backend.supabase).toBeNull();
    await backend.initSupabase();
    expect(backend.supabase).toBe(client);
  });

  it('schlägt fehl, statt ohne Client weiterzumachen, wenn der Chunk fehlt', async () => {
    vi.doMock('@/lib/supabase-client', () => {
      throw new Error('Chunk fehlt');
    });
    const backend = await import('@/lib/supabase');
    await expect(backend.initSupabase()).rejects.toThrow();
    expect(backend.isDemoMode).toBe(false);
    expect(backend.supabase).toBeNull();
  });
});
