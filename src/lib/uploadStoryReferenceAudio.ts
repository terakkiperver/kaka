import { supabase } from '../config/supabase';

const OBJECT_REL_PATH = 'narration_reference.m4a';

/**
 * Uploads the local reference recording to `story-audio` at `{userId}/narration_reference.m4a`.
 * Returns the storage path (same as object key) for Edge `reference_audio_storage_path`.
 */
export async function uploadStoryReferenceAudio(localFileUri: string): Promise<string> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('NOT_AUTHENTICATED');

  const path = `${user.id}/${OBJECT_REL_PATH}`;
  const res = await fetch(localFileUri);
  const blob = await res.blob();
  const { error } = await supabase.storage.from('story-audio').upload(path, blob, {
    contentType: 'audio/mp4',
    upsert: true,
  });
  if (error) throw error;
  return path;
}
