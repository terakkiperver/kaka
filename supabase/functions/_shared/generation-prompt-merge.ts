import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';

/**
 * Shallow-merge top-level keys into `stories.generation_prompts`.
 * Uses the service-role PostgREST client so RLS does not block updates (unlike an SQL SECURITY DEFINER RPC where auth.uid() is null).
 */
export async function mergeStoryGenerationPrompts(
  admin: SupabaseClient,
  storyId: string,
  patch: Record<string, unknown>,
): Promise<void> {
  const { data: row, error: selErr } = await admin
    .from('stories')
    .select('generation_prompts')
    .eq('id', storyId)
    .maybeSingle();

  if (selErr) {
    console.error('mergeStoryGenerationPrompts select:', JSON.stringify(selErr));
    return;
  }

  const raw = row?.generation_prompts;
  const prev =
    raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  const merged = { ...prev, ...patch };

  const { error: upErr } = await admin
    .from('stories')
    .update({
      generation_prompts: merged,
      updated_at: new Date().toISOString(),
    })
    .eq('id', storyId);

  if (upErr) {
    console.error('mergeStoryGenerationPrompts update:', JSON.stringify(upErr));
  }
}
