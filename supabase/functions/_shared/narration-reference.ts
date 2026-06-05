import { supabaseAdmin } from './supabase-admin.ts';

/**
 * Confirms `story-audio` object exists under the caller's folder (path must start with `userId/`).
 */
export async function verifyNarrationReferenceAudio(
  userId: string,
  storagePath: string | null | undefined,
): Promise<{ ok: boolean; bytes?: number }> {
  if (!storagePath || typeof storagePath !== 'string') return { ok: false };
  const p = storagePath.trim();
  if (!p.startsWith(`${userId}/`)) return { ok: false };
  if (p.includes('..') || p.includes('//')) return { ok: false };
  const { data, error } = await supabaseAdmin.storage.from('story-audio').download(p);
  if (error || !data) return { ok: false };
  return { ok: true, bytes: data.size };
}
