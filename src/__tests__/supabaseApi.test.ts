import { describe, expect, it } from 'vitest';

describe('supabaseApi module structure', () => {
  it('exports profilesApi with CRUD methods', async () => {
    const mod = await import('../lib/supabaseApi');
    expect(mod.profilesApi).toBeDefined();
    expect(typeof mod.profilesApi.list).toBe('function');
    expect(typeof mod.profilesApi.create).toBe('function');
    expect(typeof mod.profilesApi.update).toBe('function');
    expect(typeof mod.profilesApi.delete).toBe('function');
  });

  it('exports storiesApi with list, get, delete, favorite, generate', async () => {
    const mod = await import('../lib/supabaseApi');
    expect(mod.storiesApi).toBeDefined();
    expect(typeof mod.storiesApi.list).toBe('function');
    expect(typeof mod.storiesApi.get).toBe('function');
    expect(typeof mod.storiesApi.delete).toBe('function');
    expect(typeof mod.storiesApi.favorite).toBe('function');
    expect(typeof mod.storiesApi.generate).toBe('function');
  });

  it('exports tokenApi with getBalance and spend', async () => {
    const mod = await import('../lib/supabaseApi');
    expect(mod.tokenApi).toBeDefined();
    expect(typeof mod.tokenApi.getBalance).toBe('function');
    expect(typeof mod.tokenApi.spend).toBe('function');
  });
});
