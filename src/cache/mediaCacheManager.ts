import {
  documentDirectory,
  makeDirectoryAsync,
  getInfoAsync,
  downloadAsync,
  deleteAsync,
} from 'expo-file-system/legacy';
import { updateLocalStoryMediaPath, clearAllLocalMediaPaths } from './cacheDb';

const AUDIO_DIR = `${documentDirectory}story-audio/`;
const IMAGE_DIR = `${documentDirectory}story-images/`;

export async function ensureDirs(): Promise<void> {
  await makeDirectoryAsync(AUDIO_DIR, { intermediates: true }).catch(() => {});
  await makeDirectoryAsync(IMAGE_DIR, { intermediates: true }).catch(() => {});
}

export async function getCachedAudioPath(storyId: string): Promise<string | null> {
  const path = `${AUDIO_DIR}${storyId}.mp3`;
  const info = await getInfoAsync(path);
  return info.exists ? path : null;
}

export async function getCachedImagePath(storyId: string): Promise<string | null> {
  const path = `${IMAGE_DIR}${storyId}.webp`;
  const info = await getInfoAsync(path);
  if (info.exists) return path;
  const jpgPath = `${IMAGE_DIR}${storyId}.jpg`;
  const jpgInfo = await getInfoAsync(jpgPath);
  return jpgInfo.exists ? jpgPath : null;
}

export async function downloadAndCacheAudio(storyId: string, signedUrl: string): Promise<string> {
  await ensureDirs();
  const localPath = `${AUDIO_DIR}${storyId}.mp3`;
  const result = await downloadAsync(signedUrl, localPath);
  if (result.status !== 200) throw new Error(`Audio download failed: ${result.status}`);
  await updateLocalStoryMediaPath(storyId, 'audio', localPath);
  return localPath;
}

export async function downloadAndCacheImage(storyId: string, signedUrl: string): Promise<string> {
  await ensureDirs();
  const ext = signedUrl.includes('.webp') ? 'webp' : 'jpg';
  const localPath = `${IMAGE_DIR}${storyId}.${ext}`;
  const result = await downloadAsync(signedUrl, localPath);
  if (result.status !== 200) throw new Error(`Image download failed: ${result.status}`);
  await updateLocalStoryMediaPath(storyId, 'image', localPath);
  return localPath;
}

export async function deleteStoryMedia(storyId: string): Promise<void> {
  const audioPaths = [`${AUDIO_DIR}${storyId}.mp3`];
  const imagePaths = [`${IMAGE_DIR}${storyId}.webp`, `${IMAGE_DIR}${storyId}.jpg`];
  for (const p of [...audioPaths, ...imagePaths]) {
    await deleteAsync(p, { idempotent: true }).catch(() => {});
  }
}

export async function getCacheSizeBytes(): Promise<number> {
  let total = 0;
  for (const dir of [AUDIO_DIR, IMAGE_DIR]) {
    try {
      const info = await getInfoAsync(dir);
      if (info.exists && info.size) total += info.size;
    } catch {}
  }
  return total;
}

export async function clearAllCache(): Promise<void> {
  await deleteAsync(AUDIO_DIR, { idempotent: true }).catch(() => {});
  await deleteAsync(IMAGE_DIR, { idempotent: true }).catch(() => {});
  await clearAllLocalMediaPaths();
}
