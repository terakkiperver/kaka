import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';

/** Single source of truth for “masal klon referansı” local recording URI (no clone list). */
export const STORY_NARRATION_REFERENCE_AUDIO_URI_KEY =
  '@kaka/story_narration_reference_audio_uri';

export async function getStoryNarrationReferenceAudioUri(): Promise<string | null> {
  const v = await AsyncStorage.getItem(STORY_NARRATION_REFERENCE_AUDIO_URI_KEY);
  return v && v.trim() !== '' ? v.trim() : null;
}

export async function setStoryNarrationReferenceAudioUri(uri: string): Promise<void> {
  await AsyncStorage.setItem(STORY_NARRATION_REFERENCE_AUDIO_URI_KEY, uri.trim());
}

export async function clearStoryNarrationReferenceAudioUri(): Promise<void> {
  await AsyncStorage.removeItem(STORY_NARRATION_REFERENCE_AUDIO_URI_KEY);
}

export async function hasStoryReferenceMp3(): Promise<boolean> {
  const uri = await getStoryNarrationReferenceAudioUri();
  if (!uri) return false;
  try {
    const info = await FileSystem.getInfoAsync(uri);
    return info.exists;
  } catch {
    return false;
  }
}
