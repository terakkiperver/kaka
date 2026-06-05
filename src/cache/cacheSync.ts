import { supabase } from '../config/supabase';
import {
  upsertLocalStory,
  getAllLocalStoryIds,
  deleteLocalStory,
  getLastSyncTimestamp,
  setLastSyncTimestamp,
} from './cacheDb';
import { deleteStoryMedia, downloadAndCacheAudio, downloadAndCacheImage } from './mediaCacheManager';

export async function syncStories(): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;

  const lastSync = await getLastSyncTimestamp();

  let query = supabase.from('stories').select('*').eq('user_id', user.id);
  if (lastSync) {
    query = query.gt('updated_at', lastSync);
  }
  query = query.order('updated_at', { ascending: true });

  const { data: remoteStories, error } = await query;
  if (error) { console.warn('[cacheSync] fetch error:', error.message); return; }

  for (const story of remoteStories ?? []) {
    await upsertLocalStory(story);
  }

  const { data: remoteIds } = await supabase
    .from('stories')
    .select('id')
    .eq('user_id', user.id);
  const remoteIdSet = new Set((remoteIds ?? []).map((r: any) => r.id));
  const localIds = await getAllLocalStoryIds();
  for (const localId of localIds) {
    if (!remoteIdSet.has(localId)) {
      await deleteLocalStory(localId);
      await deleteStoryMedia(localId);
    }
  }

  await setLastSyncTimestamp(new Date().toISOString());
}

export async function downloadStoryMedia(storyId: string, userId: string): Promise<void> {
  try {
    const { data: audioData } = await supabase.storage
      .from('story-audio')
      .createSignedUrl(`${userId}/${storyId}.mp3`, 3600);
    if (audioData?.signedUrl) {
      await downloadAndCacheAudio(storyId, audioData.signedUrl).catch(() => {});
    }
  } catch {}

  try {
    const { data: imageData } = await supabase.storage
      .from('story-images')
      .createSignedUrl(`${userId}/${storyId}.webp`, 3600);
    if (imageData?.signedUrl) {
      await downloadAndCacheImage(storyId, imageData.signedUrl).catch(() => {});
    }
  } catch {}
}
