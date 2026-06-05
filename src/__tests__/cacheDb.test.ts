import { describe, expect, it } from 'vitest';

describe('cacheDb module structure', () => {
  it('exports all required functions', async () => {
    const mod = await import('../cache/cacheDb');
    expect(typeof mod.getDb).toBe('function');
    expect(typeof mod.upsertLocalStory).toBe('function');
    expect(typeof mod.getLocalStory).toBe('function');
    expect(typeof mod.getAllLocalStories).toBe('function');
    expect(typeof mod.getAllLocalStoryIds).toBe('function');
    expect(typeof mod.deleteLocalStory).toBe('function');
    expect(typeof mod.updateLocalStoryMediaPath).toBe('function');
    expect(typeof mod.clearAllLocalMediaPaths).toBe('function');
    expect(typeof mod.getLastSyncTimestamp).toBe('function');
    expect(typeof mod.setLastSyncTimestamp).toBe('function');
  });
});

describe('mediaCacheManager module structure', () => {
  it('exports media cache functions', async () => {
    const mod = await import('../cache/mediaCacheManager');
    expect(typeof mod.getCachedAudioPath).toBe('function');
    expect(typeof mod.getCachedImagePath).toBe('function');
    expect(typeof mod.downloadAndCacheAudio).toBe('function');
    expect(typeof mod.downloadAndCacheImage).toBe('function');
    expect(typeof mod.deleteStoryMedia).toBe('function');
    expect(typeof mod.getCacheSizeBytes).toBe('function');
    expect(typeof mod.clearAllCache).toBe('function');
  });
});
