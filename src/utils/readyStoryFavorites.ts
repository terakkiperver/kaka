import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Story } from '../types';

/** Persisted favorite ids for curated ready stories (no Supabase row). */
export const READY_STORY_FAV_KEY = 'readyStories.favorites.v1';

export async function loadReadyStoryFavorites(): Promise<Set<string>> {
  try {
    const raw = await AsyncStorage.getItem(READY_STORY_FAV_KEY);
    if (raw) {
      const arr: unknown = JSON.parse(raw);
      if (Array.isArray(arr)) return new Set(arr.filter((x): x is string => typeof x === 'string'));
    }
  } catch {
    // ignore corrupt / missing
  }
  return new Set();
}

export async function persistReadyStoryFavorites(ids: Set<string>): Promise<void> {
  try {
    await AsyncStorage.setItem(READY_STORY_FAV_KEY, JSON.stringify([...ids]));
  } catch {
    // ignore
  }
}

/**
 * Effective favorite state. The ready catalog defaults to `is_favorite: false`,
 * so the persisted set is the source of truth, with the catalog flag as fallback.
 */
export function isReadyStoryFavorite(id: string, story: Story, favorites: Set<string>): boolean {
  return favorites.has(id) || Boolean(story.is_favorite);
}
