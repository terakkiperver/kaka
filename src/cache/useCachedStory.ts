import { useEffect, useState } from 'react';
import { supabase } from '../config/supabase';
import { getLocalStory } from './cacheDb';
import { getCachedAudioPath, getCachedImagePath, downloadAndCacheAudio, downloadAndCacheImage } from './mediaCacheManager';
import type { Story } from '../types';

interface CachedStoryResult {
  story: Story | null;
  audioUri: string | null;
  imageUri: string | null;
  loading: boolean;
}

export function useCachedStory(storyId: string | undefined): CachedStoryResult {
  const [story, setStory] = useState<Story | null>(null);
  const [audioUri, setAudioUri] = useState<string | null>(null);
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!storyId) { setLoading(false); return; }
    let cancelled = false;

    (async () => {
      const local = await getLocalStory(storyId);
      if (cancelled) return;

      if (local) {
        setStory(local);

        const cachedAudio = await getCachedAudioPath(storyId);
        const cachedImage = await getCachedImagePath(storyId);
        if (cachedAudio) setAudioUri(cachedAudio);
        if (cachedImage) setImageUri(cachedImage);
        setLoading(false);

        const { data: { user } } = await supabase.auth.getUser();
        if (!user || cancelled) return;

        if (!cachedAudio && !local.audio_skipped && local.media_status === 'ready') {
          const { data } = await supabase.storage
            .from('story-audio')
            .createSignedUrl(`${user.id}/${storyId}.mp3`, 3600);
          if (data?.signedUrl && !cancelled) {
            const path = await downloadAndCacheAudio(storyId, data.signedUrl).catch(() => null);
            if (path && !cancelled) setAudioUri(path);
          }
        }

        if (!cachedImage && local.media_status === 'ready') {
          const { data } = await supabase.storage
            .from('story-images')
            .createSignedUrl(`${user.id}/${storyId}.webp`, 3600);
          if (data?.signedUrl && !cancelled) {
            const path = await downloadAndCacheImage(storyId, data.signedUrl).catch(() => null);
            if (path && !cancelled) setImageUri(path);
          }
        }
        return;
      }

      const { data, error } = await supabase.from('stories').select('*').eq('id', storyId).single();
      if (error || !data || cancelled) { setLoading(false); return; }

      const remoteStory: Story = {
        story_id: data.id,
        profile_id: data.profile_id,
        title: data.title,
        story_text: data.story_text,
        story_text_tts: data.story_text_tts ?? null,
        story_text_fish_tts: data.story_text_fish_tts ?? null,
        cover_image_url: null,
        audio_url: null,
        audio_timeline: data.audio_timeline,
        audio_duration_ms: data.audio_duration_ms,
        preference_snapshot: data.preference_snapshot,
        generation_prompts: data.generation_prompts ?? null,
        is_favorite: data.is_favorite,
        created_at: data.created_at,
        generation_origin: data.generation_origin,
        media_status: data.media_status,
        audio_skipped: data.audio_skipped,
      };
      setStory(remoteStory);
      setLoading(false);
    })();

    return () => { cancelled = true; };
  }, [storyId]);

  return { story, audioUri, imageUri, loading };
}
