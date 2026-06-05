import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import {
  clearStoryNarrationReferenceAudioUri,
  setStoryNarrationReferenceAudioUri,
} from './storyReferenceAudio';

/** `VoiceCloneScreen` ile birebir — aktif klonyu ve liste anahtarlarını ayırır. */
export const STORAGE_ACTIVE_CLONE_ID = '@kaka/active_voice_clone_id';
export const STORAGE_VOICE_CLONES_JSON = '@kaka/voice_clones_v2';

const MAX_VOICE_CLONES_STORED = 2;

export type VoiceClonePickable = {
  id: string;
  title: string;
  createdAt: number;
  fish_reference_id?: string;
  referenceAudioUri?: string;
};

function normalizeCloneList(entries: VoiceClonePickable[]): VoiceClonePickable[] {
  return [...entries].sort((a, b) => b.createdAt - a.createdAt).slice(0, MAX_VOICE_CLONES_STORED);
}

async function syncStoryReferenceUriFromPickable(clone: VoiceClonePickable | undefined): Promise<void> {
  const uri = clone?.referenceAudioUri?.trim();
  if (!uri) {
    await clearStoryNarrationReferenceAudioUri();
    return;
  }
  try {
    const inf = await FileSystem.getInfoAsync(uri);
    if (inf.exists) {
      await setStoryNarrationReferenceAudioUri(uri);
      return;
    }
  } catch {
    /* ignore */
  }
  await clearStoryNarrationReferenceAudioUri();
}

export async function loadPickableVoiceClones(): Promise<VoiceClonePickable[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_VOICE_CLONES_JSON);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const list: VoiceClonePickable[] = [];
    for (const x of parsed) {
      if (
        x != null &&
        typeof (x as VoiceClonePickable).id === 'string' &&
        typeof (x as VoiceClonePickable).title === 'string' &&
        typeof (x as VoiceClonePickable).createdAt === 'number'
      ) {
        const o = x as VoiceClonePickable;
        list.push({
          id: o.id,
          title: o.title,
          createdAt: o.createdAt,
          fish_reference_id: typeof o.fish_reference_id === 'string' ? o.fish_reference_id.trim() : undefined,
          referenceAudioUri: typeof o.referenceAudioUri === 'string' ? o.referenceAudioUri.trim() : undefined,
        });
      }
    }
    if (list.length === 0) return [];
    return normalizeCloneList(list);
  } catch {
    return [];
  }
}

export async function getStoredActiveVoiceCloneId(): Promise<string | null> {
  const id = (await AsyncStorage.getItem(STORAGE_ACTIVE_CLONE_ID))?.trim();
  return id ? id : null;
}

/** Ses klonunu aktif yapar ve masal TTS yükleme yolundaki yerel MP3 URI’sini eşler. */
export async function applyVoiceCloneSelectionForStory(cloneId: string): Promise<void> {
  const list = await loadPickableVoiceClones();
  const clone = list.find((c) => c.id === cloneId);
  if (!clone) return;
  await AsyncStorage.setItem(STORAGE_ACTIVE_CLONE_ID, cloneId.trim());
  await syncStoryReferenceUriFromPickable(clone);
}

/** Fish referansı yoksa bu klon Fish TTS narration hattına gidemez. */
export function isCloneReadyForNarration(clone: VoiceClonePickable): boolean {
  return Boolean(clone.fish_reference_id?.trim());
}
