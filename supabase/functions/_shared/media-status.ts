import { supabaseAdmin } from './supabase-admin.ts';

export interface MediaStatusContext {
  storyId: string;
  includeNarration: boolean;
}

/**
 * Reads the current image/audio state from the DB and computes `media_status`.
 *
 * - `ready`   = image exists AND (audio exists OR narration was skipped)
 * - `partial` = exactly one of image/audio exists
 * - `failed`  = neither exists
 */
export async function recomputeMediaStatus(
  ctx: MediaStatusContext,
  overrides?: { hasImage?: boolean; hasAudio?: boolean },
): Promise<string> {
  const { data: row } = await supabaseAdmin
    .from('stories')
    .select('cover_image_path, audio_path, audio_skipped')
    .eq('id', ctx.storyId)
    .single();

  const hasImage = overrides?.hasImage ?? Boolean(row?.cover_image_path);
  const hasAudio = overrides?.hasAudio ?? Boolean(row?.audio_path);
  const audioSkipped = !ctx.includeNarration || Boolean(row?.audio_skipped);

  let mediaStatus: string;
  if (hasImage && (hasAudio || audioSkipped)) {
    mediaStatus = 'ready';
  } else if (hasImage || hasAudio) {
    mediaStatus = 'partial';
  } else {
    mediaStatus = 'failed';
  }

  await supabaseAdmin
    .from('stories')
    .update({
      media_status: mediaStatus,
      audio_skipped: audioSkipped,
      updated_at: new Date().toISOString(),
    })
    .eq('id', ctx.storyId);

  return mediaStatus;
}
