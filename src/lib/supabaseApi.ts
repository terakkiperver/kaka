import { supabase, getSupabasePublicConfig } from '../config/supabase';
import { features } from '../config/features';
import { useAuthStore } from '../store/authStore';
import type {
  CreateProfileRequest,
  Profile,
  SceneMoodEntry,
  MusicCuePlan,
  Story,
  StoryGenerationRequest,
  StoryGenerationResponse,
} from '../types';

function bareAccessToken(token: string): string {
  const t = token.trim();
  return t.toLowerCase().startsWith('bearer ') ? t.slice(7).trim() : t;
}

function isHostedSupabaseUrl(url: string): boolean {
  try {
    return new URL(url.replace(/\/$/, '')).hostname.endsWith('.supabase.co');
  } catch {
    return false;
  }
}

function expectedProjectRefFromUrl(supabaseUrl: string): string | null {
  try {
    const host = new URL(supabaseUrl.replace(/\/$/, '')).hostname;
    const sub = host.split('.')[0];
    return sub || null;
  } catch {
    return null;
  }
}

/** Decode JWT payload (no verification) — base64url-safe for React Native. */
function decodeJwtPayload(jwt: string): Record<string, unknown> | null {
  const bare = bareAccessToken(jwt);
  const parts = bare.split('.');
  if (parts.length !== 3) return null;
  try {
    let b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64.length % 4;
    if (pad) b64 += '='.repeat(4 - pad);
    const json = atob(b64);
    return JSON.parse(json) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function projectRefFromTokenPayload(payload: Record<string, unknown>): string | null {
  if (typeof payload.ref === 'string' && payload.ref.length > 0) return payload.ref;
  const iss = payload.iss;
  if (typeof iss !== 'string') return null;
  const m = iss.match(/https:\/\/([a-z0-9]+)\.supabase\.co/i);
  if (m?.[1]) return m[1];
  try {
    const u = new URL(iss);
    if (u.hostname.endsWith('.supabase.co')) {
      const sub = u.hostname.split('.')[0];
      return sub || null;
    }
  } catch {
    /* ignore */
  }
  return null;
}

function isLikelyAnonymousJwtPayload(payload: Record<string, unknown>): boolean {
  if (payload.is_anonymous === true) return true;
  const am = payload.app_metadata;
  if (am && typeof am === 'object' && !Array.isArray(am)) {
    const provider = (am as { provider?: unknown }).provider;
    if (provider === 'anonymous') return true;
  }
  return false;
}

function isAnonymousSupabaseUser(user: { is_anonymous?: boolean; app_metadata?: { provider?: string } } | null | undefined): boolean {
  if (!user) return false;
  if (user.is_anonymous === true) return true;
  return user.app_metadata?.provider === 'anonymous';
}

/**
 * Stale AsyncStorage sessions after changing EXPO_PUBLIC_SUPABASE_URL produce gateway "Invalid JWT".
 */
async function ensureAccessTokenMatchesProjectUrl(accessToken: string): Promise<void> {
  const { url: configuredUrl } = getSupabasePublicConfig();
  if (!isHostedSupabaseUrl(configuredUrl)) return;

  const expected = expectedProjectRefFromUrl(configuredUrl);
  if (!expected) return;

  const payload = decodeJwtPayload(accessToken);
  if (!payload) {
    await useAuthStore.getState().signOut();
    throw new Error(
      'Session token is malformed. Clear app storage or sign out, then sign in again (same Supabase project as EXPO_PUBLIC_SUPABASE_URL).'
    );
  }

  const fromToken = projectRefFromTokenPayload(payload);
  if (fromToken && fromToken !== expected) {
    await useAuthStore.getState().signOut();
    throw new Error(
      `Session is for Supabase project "${fromToken}" but the app uses "${expected}" in EXPO_PUBLIC_SUPABASE_URL. Sign out or delete app data, run expo start --clear, then sign in again.`
    );
  }
}

function ensureAnonKeyMatchesProjectUrl(anonJwt: string): void {
  const { url: configuredUrl } = getSupabasePublicConfig();
  if (!isHostedSupabaseUrl(configuredUrl)) return;

  const expected = expectedProjectRefFromUrl(configuredUrl);
  if (!expected) return;

  const payload = decodeJwtPayload(anonJwt);
  if (!payload) {
    throw new Error(
      'EXPO_PUBLIC_SUPABASE_ANON_KEY must be the anon JWT (eyJ…) from Supabase → Settings → API, not the publishable key alone.'
    );
  }

  const fromKey = projectRefFromTokenPayload(payload);
  if (fromKey && fromKey !== expected) {
    throw new Error(
      `EXPO_PUBLIC_SUPABASE_ANON_KEY is for project "${fromKey}" but EXPO_PUBLIC_SUPABASE_URL is for "${expected}". Use both from the same project.`
    );
  }
}

function jwtInvalidHint(message: string): string {
  const m = message.trim();
  if (/invalid jwt/i.test(m)) {
    return `${m} If you changed EXPO_PUBLIC_SUPABASE_URL or the anon key, sign out or clear app storage, run expo start --clear, then sign in again.`;
  }
  return m;
}

/** Re-establish anonymous Supabase session once (same guest flow as Auth) when JWT in storage is corrupt. */
async function withGuestRecoveryForInvalidJwt<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (!/invalid jwt/i.test(msg)) throw e;
    if (__DEV__) console.log('[guestRecovery] invalid JWT caught, checking if guest…');
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const payload = session?.access_token ? decodeJwtPayload(session.access_token) : null;
    const storeGuest = useAuthStore.getState().isGuestAuthenticated;
    const userGuest = isAnonymousSupabaseUser(session?.user);
    const jwtGuest = payload ? isLikelyAnonymousJwtPayload(payload) : false;
    const wasGuest = storeGuest || userGuest || jwtGuest;
    if (__DEV__) console.log('[guestRecovery] storeGuest', storeGuest, 'userGuest', userGuest, 'jwtGuest', jwtGuest, '→ wasGuest', wasGuest);
    if (!wasGuest) throw e;
    await useAuthStore.getState().signOut();
    if (__DEV__) console.log('[guestRecovery] signed out, attempting fresh anonymous sign-in…');
    const { error: gErr } = await useAuthStore.getState().guestSignIn();
    if (gErr) {
      if (__DEV__) console.warn('[guestRecovery] guestSignIn failed:', gErr);
      throw e;
    }
    if (__DEV__) console.log('[guestRecovery] guest re-auth succeeded, retrying fn…');
    return await fn();
  }
}

async function recoverAuthAfterInvalidJwt(): Promise<void> {
  const {
    data: { session: s0 },
  } = await supabase.auth.getSession();
  const p0 = s0?.access_token ? decodeJwtPayload(s0.access_token) : null;
  // Read guest flag *before* signOut: authStore.signOut clears isGuestAuthenticated.
  const wasGuest =
    useAuthStore.getState().isGuestAuthenticated ||
    isAnonymousSupabaseUser(s0?.user) ||
    (p0 ? isLikelyAnonymousJwtPayload(p0) : false);
  await useAuthStore.getState().signOut();

  if (wasGuest) {
    const { error: gErr } = await useAuthStore.getState().guestSignIn();
    if (gErr) {
      throw new Error(
        'Supabase anonymous session was invalid and could not be recreated. Go back and try again, or restart the app.'
      );
    }
    return;
  }

  throw new Error(
    'Your sign-in session became invalid. Please sign out and sign in again (Account), then retry story generation.'
  );
}

function getFunctionsErrorHttpStatus(err: unknown): number | null {
  if (!err || typeof err !== 'object') return null;
  const ctx = (err as { context?: { status?: number } }).context;
  return typeof ctx?.status === 'number' ? ctx.status : null;
}

async function messageFromFunctionsError(err: unknown): Promise<string | null> {
  if (!err || typeof err !== 'object') return null;
  const name = (err as { name?: string }).name;
  if (name !== 'FunctionsHttpError') return null;
  const res = (err as { context?: Response }).context;
  if (!res || typeof res.clone !== 'function') return null;
  return messageFromHttpResponse(res);
}

function sessionNeedsRefresh(session: { access_token?: string; expires_at?: number } | null): boolean {
  if (!session?.access_token) return true;
  const now = Math.floor(Date.now() / 1000);
  const bufferSec = 120;
  const expiresAt = session.expires_at;
  return expiresAt != null && expiresAt < now + bufferSec;
}

/**
 * Ensures access token is valid for Edge Functions (gateway verify_jwt + getUser).
 *
 * IMPORTANT: This function must NOT call signOut(). If a JWT is invalid the
 * callers (withGuestRecoveryForInvalidJwt / recoverAuthAfterInvalidJwt) need
 * the session still present so they can detect guest-mode and re-create it.
 */
async function getFreshAccessToken(): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const bufferSec = 120;

  let {
    data: { session },
  } = await supabase.auth.getSession();

  if (__DEV__) {
    const exAt = session?.expires_at;
    console.log('[getFreshAccessToken] session?', !!session, 'expires_at', exAt, 'now', now);
  }

  if (sessionNeedsRefresh(session)) {
    const { data: ref, error: refErr } = await supabase.auth.refreshSession();
    if (refErr || !ref.session?.access_token) {
      if (__DEV__) console.warn('[getFreshAccessToken] refreshSession failed:', refErr?.message);
      throw new Error(
        jwtInvalidHint(
          refErr?.message ||
            'Session expired or invalid. Sign out and sign in again. If you use anonymous mode, go back and start again.'
        )
      );
    }
    session = ref.session;
  }

  const token = session?.access_token;
  if (!token) {
    throw new Error('Not authenticated');
  }

  const { data: userData, error: userErr } = await supabase.auth.getUser();
  if (userErr || !userData.user) {
    if (__DEV__) console.warn('[getFreshAccessToken] getUser failed:', userErr?.message, '— retrying refresh');
    const { data: ref2, error: refErr2 } = await supabase.auth.refreshSession();
    if (refErr2 || !ref2.session?.access_token) {
      if (__DEV__) console.warn('[getFreshAccessToken] second refreshSession failed:', refErr2?.message);
      throw new Error(
        jwtInvalidHint(
          refErr2?.message ||
            'Session expired or invalid. Sign out and sign in again.'
        )
      );
    }
    session = ref2.session;
  }

  const finalSession = session;
  if (!finalSession?.access_token) throw new Error('Not authenticated');

  const finalToken = finalSession.access_token;
  const exp = finalSession.expires_at;
  if (exp != null && exp < now + bufferSec) {
    throw new Error(
      'Could not refresh session (token still expired). Sign out and sign in again, then retry.'
    );
  }

  const bare = bareAccessToken(finalToken);
  await ensureAccessTokenMatchesProjectUrl(bare);

  if (__DEV__) console.log('[getFreshAccessToken] success, token length', bare.length);
  return bare;
}

async function messageFromHttpResponse(res: Response): Promise<string | null> {
  const status = res.status;
  try {
    const body = await res.clone().json();
    const code = body?.error?.code;
    const message =
      (typeof body?.error?.message === 'string' && body.error.message) ||
      (typeof body?.message === 'string' && body.message) ||
      (typeof body?.msg === 'string' && body.msg);
    if (typeof message === 'string' && message.trim()) {
      const trimmed = message.trim();
      if (/invalid jwt/i.test(trimmed)) {
        const hint =
          ' If you changed EXPO_PUBLIC_SUPABASE_URL or the anon key, sign out or clear app storage, run expo start --clear, then sign in again.';
        return (code ? `[${code}] ${trimmed}` : trimmed) + hint;
      }
      return code ? `[${code}] ${trimmed}` : trimmed;
    }
    if (typeof code === 'string') return code;
  } catch {
    try {
      const text = await res.clone().text();
      if (text?.trim()) return text.trim().slice(0, 400);
    } catch {
      /* ignore */
    }
  }
  if (status === 404) {
    return 'Story Edge Function is not deployed (HTTP 404). Run: npx supabase functions deploy generate-story-low generate-story-high generate-story-clone generate-audio-clone clone-voice --project-ref YOUR_REF';
  }
  if (status === 401) {
    return 'Session expired or invalid. Sign out and sign in again. If this keeps happening, set EXPO_PUBLIC_SUPABASE_ANON_KEY to the anon JWT from Supabase Dashboard → Settings → API (not the publishable key alone).';
  }
  if (status === 402) {
    return 'Not enough Veni tokens.';
  }
  return status ? `Edge Function failed (HTTP ${status})` : null;
}

function mapDbProfile(row: any): Profile {
  return {
    profile_id: row.id,
    child_name: row.child_name,
    birth_date: row.birth_date,
    gender: row.gender ?? undefined,
    photo_uri: row.photo_path ?? undefined,
    language_development: row.language_development ?? undefined,
    thinking_style: row.thinking_style ?? undefined,
    name_locale: row.name_locale ?? undefined,
  };
}

export const profilesApi = {
  list: async (): Promise<Profile[]> => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Not authenticated');
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: true });
    if (error) throw error;
    return (data ?? []).map(mapDbProfile);
  },
  create: async (req: CreateProfileRequest): Promise<Profile> => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Not authenticated');
    // Prevent accidental double-create (fast double taps / retry race):
    // if same user already has same name + birth date, return existing profile.
    const normalizedName = req.child_name.trim();
    const { data: existing, error: existingErr } = await supabase
      .from('profiles')
      .select('*')
      .eq('user_id', user.id)
      .eq('child_name', normalizedName)
      .eq('birth_date', req.birth_date)
      .order('created_at', { ascending: true })
      .limit(1);
    if (existingErr) throw existingErr;
    if (existing && existing.length > 0) {
      return mapDbProfile(existing[0]);
    }
    const { data, error } = await supabase
      .from('profiles')
      .insert({
        child_name: normalizedName,
        birth_date: req.birth_date,
        gender: req.gender,
        photo_path: req.photo_uri,
        language_development: req.language_development,
        thinking_style: req.thinking_style,
        name_locale: req.name_locale,
        user_id: user.id,
      })
      .select()
      .single();
    if (error) throw error;
    return mapDbProfile(data);
  },
  update: async (id: string, req: Partial<CreateProfileRequest>): Promise<Profile> => {
    const updateData: Record<string, any> = { updated_at: new Date().toISOString() };
    if (req.child_name !== undefined) updateData.child_name = req.child_name;
    if (req.birth_date !== undefined) updateData.birth_date = req.birth_date;
    if (req.gender !== undefined) updateData.gender = req.gender;
    if (req.photo_uri !== undefined) updateData.photo_path = req.photo_uri;
    if (req.language_development !== undefined) updateData.language_development = req.language_development;
    if (req.thinking_style !== undefined) updateData.thinking_style = req.thinking_style;
    if (req.name_locale !== undefined) updateData.name_locale = req.name_locale;
    const { data, error } = await supabase
      .from('profiles')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;
    return mapDbProfile(data);
  },
  delete: async (id: string) => {
    const { error } = await supabase.from('profiles').delete().eq('id', id);
    if (error) throw error;
  },
};

/** Deletes the signed-in user's server data and auth account (via Edge Function). */
export async function deleteAllMyData(): Promise<void> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('Not authenticated');

  const { data, error } = await supabase.functions.invoke('delete-account', {
    method: 'POST',
    body: {},
  });
  if (error) throw error;

  const payload = data as { error?: { message?: string } } | null;
  if (payload?.error?.message) {
    throw new Error(payload.error.message);
  }
}

export const storiesApi = {
  list: async (params?: { profile_id?: string; is_favorite?: boolean; limit?: number; offset?: number }) => {
    const limit = params?.limit ?? 20;
    const offset = params?.offset ?? 0;
    let query = supabase
      .from('stories')
      .select('*', { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);
    if (params?.profile_id) query = query.eq('profile_id', params.profile_id);
    if (params?.is_favorite !== undefined) query = query.eq('is_favorite', params.is_favorite);
    const { data, error, count } = await query;
    if (error) throw error;
    const stories = await attachSignedUrls(data ?? []);
    return { stories, total: count ?? 0, limit, offset };
  },
  get: async (id: string) => {
    const { data, error } = await supabase.from('stories').select('*').eq('id', id).single();
    if (error) throw error;
    const [story] = await attachSignedUrls([data]);
    return story;
  },
  delete: async (id: string) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      await supabase.storage.from('story-audio').remove([`${user.id}/${id}.mp3`]);
      await supabase.storage.from('story-images').remove([`${user.id}/${id}.webp`]);
    }
    const { error } = await supabase.from('stories').delete().eq('id', id);
    if (error) throw error;
  },
  favorite: async (id: string) => {
    const { data, error } = await supabase.rpc('toggle_favorite', { p_story_id: id });
    if (error) throw error;
    return data as boolean;
  },
  generate: async (req: StoryGenerationRequest) => {
    const { anonKey } = getSupabasePublicConfig();
    if (!anonKey || anonKey === 'your-anon-key-here') {
      throw new Error(
        'EXPO_PUBLIC_SUPABASE_ANON_KEY is missing. Set the anon JWT from Supabase Dashboard → Settings → API.'
      );
    }
    ensureAnonKeyMatchesProjectUrl(anonKey);

    let lastError: unknown;
    const runInvokeLoop = async (): Promise<StoryGenerationResponse> => {
      for (let attempt = 0; attempt < 2; attempt++) {
        if (__DEV__) console.log('[storiesApi.generate] invoke attempt', attempt);
        const accessToken = await withGuestRecoveryForInvalidJwt(() => getFreshAccessToken());
        const useHigh =
          features.premiumStoryQualityEnabled && req.preferences?.quality === 'high';
        const useFishClone =
          !useHigh &&
          req.use_cloned_narration_voice === true &&
          req.preferences?.include_narration !== false &&
          features.grokNarrationVoiceSelectionEnabled &&
          typeof req.fish_reference_id === 'string' &&
          req.fish_reference_id.trim() !== '';
        const fnName = useHigh
          ? 'generate-story-high'
          : useFishClone
            ? 'generate-story-clone'
            : 'generate-story-low';
        if (__DEV__) console.log(`[storiesApi.generate] got accessToken, calling ${fnName} edge fn…`);
        const { data, error } = await supabase.functions.invoke(fnName, {
          body: req,
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        if (!error && data) {
          if (__DEV__) console.log('[storiesApi.generate] success');
          return data as StoryGenerationResponse;
        }
        lastError = error;
        const st = getFunctionsErrorHttpStatus(error);
        if (__DEV__) console.warn('[storiesApi.generate] invoke error, status', st, 'name', (error as any)?.name, 'msg', (error as any)?.message);
        if (st === 401 && attempt === 0) {
          await supabase.auth.refreshSession();
          continue;
        }
        break;
      }
      const detailFn = await messageFromFunctionsError(lastError);
      if (detailFn) throw new Error(detailFn);
      const detail =
        typeof lastError === 'object' &&
        lastError !== null &&
        'message' in lastError &&
        typeof (lastError as { message?: string }).message === 'string'
          ? (lastError as { message: string }).message
          : null;
      if (detail) throw new Error(jwtInvalidHint(detail));
      throw lastError instanceof Error ? lastError : new Error(String(lastError));
    };

    try {
      return await runInvokeLoop();
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (!/invalid jwt/i.test(msg)) throw e;
      if (__DEV__) console.log('[storiesApi.generate] outer recovery: calling recoverAuthAfterInvalidJwt…');
      await recoverAuthAfterInvalidJwt();
      if (__DEV__) console.log('[storiesApi.generate] outer recovery succeeded, retrying runInvokeLoop…');
      return await runInvokeLoop();
    }
  },
};

export const tokenApi = {
  getBalance: async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return 0;
    const { data, error } = await supabase
      .from('user_settings')
      .select('veni_token_balance')
      .eq('id', user.id)
      .single();
    // #region agent log
    fetch('http://127.0.0.1:7615/ingest/afc1d6ae-103a-4e1d-b040-a0ff00959ed5',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'a339a3'},body:JSON.stringify({sessionId:'a339a3',location:'supabaseApi.ts:getBalance',message:'user_settings query result',data:{userId:user.id,balance:data?.veni_token_balance??null,hasError:!!error,errorCode:error?.code??null},timestamp:Date.now(),hypothesisId:'H1-H4'})}).catch(()=>{});
    // #endregion
    if (error) return 0;
    return data?.veni_token_balance ?? 0;
  },
  spend: async (cost: number) => {
    const { data, error } = await supabase.rpc('spend_tokens', { cost });
    if (error) return false;
    return data as boolean;
  },
  addTokens: async (amount: number) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    await supabase.rpc('add_tokens', { amount });
  },
};

async function attachSignedUrls(stories: any[]): Promise<Story[]> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return stories;
  return Promise.all(
    stories.map(async (s) => {
      let cover_image_url: string | null = null;
      let audio_url: string | null = null;
      if (s.cover_image_path) {
        const { data } = await supabase.storage
          .from('story-images')
          .createSignedUrl(s.cover_image_path, 3600);
        cover_image_url = data?.signedUrl ?? null;
      }
      if (s.audio_path) {
        const { data } = await supabase.storage
          .from('story-audio')
          .createSignedUrl(s.audio_path, 3600);
        audio_url = data?.signedUrl ?? null;
      }
      const generationPrompts = (s.generation_prompts ?? null) as Record<string, unknown> | null;
      const sceneMoods = extractSceneMoods(generationPrompts, s.scene_moods ?? null);
      const musicCuePlan = extractMusicCuePlan(generationPrompts, s.music_cue_plan ?? null);
      return {
        story_id: s.id,
        profile_id: s.profile_id,
        title: s.title,
        story_text: s.story_text,
        story_text_tts: s.story_text_tts ?? null,
        story_text_fish_tts: s.story_text_fish_tts ?? null,
        cover_image_url,
        audio_url,
        audio_timeline: s.audio_timeline,
        audio_duration_ms: s.audio_duration_ms,
        preference_snapshot: s.preference_snapshot,
        generation_prompts: generationPrompts,
        scene_moods: sceneMoods,
        music_cue_plan: musicCuePlan,
        is_favorite: s.is_favorite,
        created_at: s.created_at,
        generation_origin: s.generation_origin,
        media_status: s.media_status,
        audio_skipped: s.audio_skipped,
      } as Story;
    })
  );
}

function extractSceneMoods(
  generationPrompts: Record<string, unknown> | null,
  directValue: unknown,
): SceneMoodEntry[] | null {
  if (Array.isArray(directValue) && directValue.length > 0) return directValue as SceneMoodEntry[];
  if (!generationPrompts) return null;
  const val = generationPrompts.scene_moods;
  return Array.isArray(val) ? (val as SceneMoodEntry[]) : null;
}

function extractMusicCuePlan(
  generationPrompts: Record<string, unknown> | null,
  directValue: unknown,
): MusicCuePlan | null {
  if (directValue && typeof directValue === 'object') return directValue as MusicCuePlan;
  if (!generationPrompts || typeof generationPrompts.audio !== 'object' || !generationPrompts.audio) return null;
  const audio = generationPrompts.audio as Record<string, unknown>;
  const plan = audio.music_cue_plan;
  return plan && typeof plan === 'object' ? (plan as MusicCuePlan) : null;
}
