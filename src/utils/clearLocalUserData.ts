import AsyncStorage from '@react-native-async-storage/async-storage';
import { APP_LANGUAGE_KEY, STORY_FOREIGN_LANGUAGE_KEY, STORY_LANGUAGE_KEY } from '../i18n';
import { ONBOARDING_STORAGE_KEY } from '../screens/SplashAnimScreen';
import { HOME_TOUR_STORAGE_KEY } from '../store/homeTourStore';
import { LIBRARY_TOUR_STORAGE_KEY } from '../store/libraryTourStore';
import {
  STORAGE_ACTIVE_CLONE_ID,
  STORAGE_VOICE_CLONES_JSON,
} from '../voiceClone/voiceClonePickerStorage';
import { STORY_NARRATION_REFERENCE_AUDIO_URI_KEY } from '../voiceClone/storyReferenceAudio';
import { READY_STORY_FAV_KEY } from './readyStoryFavorites';
import { STORY_AUTOPLAY_PREF_KEY } from '../store/storyAutoplayStore';

const ACCOUNT_IMAGE_STYLE_KEY = '@image_style';
const ACCOUNT_FANTASY_LEVEL_KEY = '@fantasy_level';
const ACCOUNT_STORY_PERSPECTIVE_KEY = '@story_perspective';
const SOUNDS_FAV_KEY = 'sounds.favorites.v1';

/** Clears on-device prefs/cache after server-side data deletion (not Supabase auth session). */
export async function clearLocalUserData(): Promise<void> {
  await AsyncStorage.multiRemove([
    ONBOARDING_STORAGE_KEY,
    HOME_TOUR_STORAGE_KEY,
    LIBRARY_TOUR_STORAGE_KEY,
    APP_LANGUAGE_KEY,
    STORY_LANGUAGE_KEY,
    STORY_FOREIGN_LANGUAGE_KEY,
    STORAGE_ACTIVE_CLONE_ID,
    STORAGE_VOICE_CLONES_JSON,
    STORY_NARRATION_REFERENCE_AUDIO_URI_KEY,
    ACCOUNT_IMAGE_STYLE_KEY,
    ACCOUNT_FANTASY_LEVEL_KEY,
    ACCOUNT_STORY_PERSPECTIVE_KEY,
    SOUNDS_FAV_KEY,
    READY_STORY_FAV_KEY,
    STORY_AUTOPLAY_PREF_KEY,
  ]);

  try {
    const { getDb } = await import('../cache/cacheDb');
    const db = await getDb();
    await db.execAsync('DELETE FROM cached_stories');
  } catch {
    // cache optional
  }
}
