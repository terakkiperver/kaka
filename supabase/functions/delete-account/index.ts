/**
 * delete-account — Permanently delete the authenticated user's account and data.
 *
 * Auth: Supabase JWT (Bearer).
 * Deletes story/profile storage objects, then auth user (DB rows cascade).
 */

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

const STORAGE_BUCKETS = ['story-audio', 'story-images', 'profile-photos'] as const;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonError('method_not_allowed', 'POST required.', 405);
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return jsonError('missing_token', 'Authorization header required.', 401);
    }

    const supabaseUser = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const {
      data: { user },
      error: authError,
    } = await supabaseUser.auth.getUser();
    if (authError || !user) {
      return jsonError('unauthorized', 'Invalid or expired token.', 401);
    }

    const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const userId = user.id;

    const { data: stories, error: storiesErr } = await admin
      .from('stories')
      .select('id')
      .eq('user_id', userId);
    if (storiesErr) {
      return jsonError('stories_list_failed', storiesErr.message, 500);
    }

    for (const row of stories ?? []) {
      const storyId = typeof row.id === 'string' ? row.id : '';
      if (!storyId) continue;
      await admin.storage.from('story-audio').remove([`${userId}/${storyId}.mp3`]);
      await admin.storage.from('story-images').remove([`${userId}/${storyId}.webp`]);
    }

    const { data: profiles, error: profilesErr } = await admin
      .from('profiles')
      .select('photo_path')
      .eq('user_id', userId);
    if (profilesErr) {
      return jsonError('profiles_list_failed', profilesErr.message, 500);
    }

    const photoPaths = (profiles ?? [])
      .map((p) => (typeof p.photo_path === 'string' ? p.photo_path.trim() : ''))
      .filter((path) => path.length > 0);
    if (photoPaths.length > 0) {
      await admin.storage.from('profile-photos').remove(photoPaths);
    }

    for (const bucket of STORAGE_BUCKETS) {
      const { data: listed } = await admin.storage.from(bucket).list(userId, { limit: 1000 });
      if (listed?.length) {
        const paths = listed.map((f) => `${userId}/${f.name}`);
        await admin.storage.from(bucket).remove(paths);
      }
    }

    const { error: deleteUserErr } = await admin.auth.admin.deleteUser(userId);
    if (deleteUserErr) {
      return jsonError('delete_user_failed', deleteUserErr.message, 500);
    }

    return jsonOk({ deleted: true });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    return jsonError('delete_account_failed', message, 500);
  }
});

function jsonOk(data: Record<string, unknown>): Response {
  return new Response(JSON.stringify(data), {
    status: 200,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function jsonError(code: string, message: string, status: number): Response {
  return new Response(JSON.stringify({ error: { code, message } }), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}
