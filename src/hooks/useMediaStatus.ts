import { useEffect, useState } from 'react';
import { supabase } from '../config/supabase';
import type { Story } from '../types';

export function useMediaStatus(storyId: string | undefined) {
  const [mediaStatus, setMediaStatus] = useState<Story['media_status']>('processing');
  const [coverImageUrl, setCoverImageUrl] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!storyId) return;

    const channel = supabase
      .channel(`story-media-${storyId}`)
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'stories',
        filter: `id=eq.${storyId}`,
      }, async (payload) => {
        const newStatus = payload.new.media_status;
        setMediaStatus(newStatus);

        if (payload.new.cover_image_path) {
          const { data } = await supabase.storage
            .from('story-images')
            .createSignedUrl(payload.new.cover_image_path, 3600);
          if (data) setCoverImageUrl(data.signedUrl);
        }
        if (payload.new.audio_path) {
          const { data } = await supabase.storage
            .from('story-audio')
            .createSignedUrl(payload.new.audio_path, 3600);
          if (data) setAudioUrl(data.signedUrl);
        }
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [storyId]);

  return { mediaStatus, coverImageUrl, audioUrl };
}
