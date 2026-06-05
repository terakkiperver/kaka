import AsyncStorage from '@react-native-async-storage/async-storage';
import { SOUND_CATALOG } from '../data/sounds';

/** Same key SoundsScreen persists its favorites under. */
const SOUNDS_FAV_KEY = 'sounds.favorites.v1';

function playableLullabyIds(): string[] {
  return SOUND_CATALOG.filter((s) => s.kind === 'lullaby' && s.asset != null).map((s) => s.id);
}

function randomFrom(ids: string[]): string | null {
  if (ids.length === 0) return null;
  return ids[Math.floor(Math.random() * ids.length)];
}

/**
 * Pick the lullaby to autoplay after an autoplay session ends: a random
 * favorite lullaby if any are favorited, otherwise a random playable lullaby.
 */
export async function pickAutoplayLullaby(): Promise<string | null> {
  const playable = playableLullabyIds();
  if (playable.length === 0) return null;

  let favorites = new Set<string>();
  try {
    const raw = await AsyncStorage.getItem(SOUNDS_FAV_KEY);
    if (raw) {
      const arr: unknown = JSON.parse(raw);
      if (Array.isArray(arr)) favorites = new Set(arr.filter((x): x is string => typeof x === 'string'));
    }
  } catch {
    // ignore — fall back to any playable lullaby
  }

  const favoritePlayable = playable.filter((id) => favorites.has(id));
  return randomFrom(favoritePlayable.length > 0 ? favoritePlayable : playable);
}
