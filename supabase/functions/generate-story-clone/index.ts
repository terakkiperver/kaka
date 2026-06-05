import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';
import { supabaseAdmin } from '../_shared/supabase-admin.ts';
import {
  type MobileStoryGenerateRequest,
  toStoryPreferences,
  inferGenerationOrigin,
  storyPreferencesToSnapshot,
} from '../_shared/types.ts';
import {
  generateStoryFishClone,
  generateCustomizedStoryFishClone,
  type StoryLlmPromptLog,
} from '../_shared/story-llm.ts';
import type { DialogueMetrics } from '../_shared/dialogue-metrics.ts';
import { getBlueprintById } from '../_shared/blueprints.ts';
import { verifyNarrationReferenceAudio } from '../_shared/narration-reference.ts';
import { resolveVeniStoryGenerationCost } from '../_shared/veni-token-cost.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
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

    const { data: { user }, error: authError } = await supabaseUser.auth.getUser();
    if (authError || !user) {
      return jsonError('unauthorized', 'Invalid or expired token.', 401);
    }
    const userId = user.id;

    const body: MobileStoryGenerateRequest = await req.json();
    const preferences = toStoryPreferences(body);
    const generationOrigin = inferGenerationOrigin(body.goals.main_goal);
    const includeNarration = body.preferences.include_narration ?? true;

    const veniStoryCost = resolveVeniStoryGenerationCost({
      length: preferences.length,
      includeNarration,
      narrationProvider: includeNarration ? 'fish' : undefined,
    });

    const fishRef = typeof body.fish_reference_id === 'string' ? body.fish_reference_id.trim() : '';
    if (!fishRef) {
      return jsonError('missing_fish_reference_id', 'fish_reference_id is required for clone story generation.', 400);
    }

    const refPathRaw = body.reference_audio_storage_path;
    const rp = typeof refPathRaw === 'string' ? refPathRaw.trim() : '';
    if (!rp) {
      return jsonError(
        'missing_reference_audio',
        'reference_audio_storage_path required for generate-story-clone.',
        400,
      );
    }

    const { data: tokenResult, error: tokenRpcErr } = await supabaseUser.rpc('spend_tokens', {
      cost: veniStoryCost,
    });
    if (tokenRpcErr) {
      console.error('spend_tokens RPC failed:', JSON.stringify(tokenRpcErr));
      return jsonError('token_error', `Failed to check token balance: ${tokenRpcErr.message}`, 500);
    }
    if (tokenResult === false) {
      return jsonError('insufficient_tokens', 'Not enough Veni tokens.', 402);
    }

    const isCustomize = body.goals.main_goal.toLowerCase().startsWith('customize:');
    let taleId = '';
    if (isCustomize) {
      taleId = body.goals.main_goal.replace(/^customize:/i, '').trim();
      const blueprint = getBlueprintById(taleId);
      if (!blueprint) {
        return jsonError('blueprint_not_found', `Blueprint not found: ${taleId}`, 404);
      }
    }

    type LlmOut = {
      storyText: string;
      storyTextFishTts: string | null;
      title: string | null;
      readAloudStyle: 'calm' | 'playful' | 'adventure';
      sceneMoods: unknown;
      dialogueMetrics: DialogueMetrics | null;
      llmPrompt: StoryLlmPromptLog;
    };

    const llmPromise: Promise<LlmOut> = (async () => {
      if (isCustomize) {
        const result = await generateCustomizedStoryFishClone(taleId, preferences, undefined, {
          includeNarration,
        });
        return {
          storyText: result.story_text,
          storyTextFishTts: result.story_text_fish_tts,
          title: result.title ?? null,
          readAloudStyle: result.read_aloud_style,
          sceneMoods: result.scene_moods,
          dialogueMetrics: result.dialogue_metrics,
          llmPrompt: result.llm,
        };
      }
      const result = await generateStoryFishClone(preferences, undefined, { includeNarration });
      return {
        storyText: result.story_text,
        storyTextFishTts: result.story_text_fish_tts,
        title: result.title ?? null,
        readAloudStyle: result.read_aloud_style,
        sceneMoods: result.scene_moods,
        dialogueMetrics: result.dialogue_metrics,
        llmPrompt: result.llm,
      };
    })();

    const refPromise = verifyNarrationReferenceAudio(userId, rp);

    const [llm, refCheck] = await Promise.all([llmPromise, refPromise]);

    if (!refCheck.ok) {
      return jsonError('invalid_reference_audio', 'Reference audio not found or invalid path.', 400);
    }

    const storyText = llm.storyText;
    const storyTextFishTts = llm.storyTextFishTts;
    const title = llm.title;
    const readAloudStyle = llm.readAloudStyle;
    const sceneMoods = llm.sceneMoods;
    const llmPrompt = llm.llmPrompt;
    const dialogueMetrics = llm.dialogueMetrics;

    const narrationRefMeta = {
      storage_path: rp,
      verified_bytes: refCheck.bytes ?? null,
      use_cloned_narration_voice: true,
      fish_reference_id: fishRef,
    };

    const preferenceSnapshot = storyPreferencesToSnapshot(preferences);

    const { data: story, error: insertErr } = await supabaseAdmin
      .from('stories')
      .insert({
        user_id: userId,
        profile_id: body.profile_id ?? null,
        title,
        story_text: storyText,
        story_text_tts: null,
        story_text_fish_tts: storyTextFishTts,
        preference_snapshot: preferenceSnapshot,
        generation_prompts: {
          schema_version: 1,
          llm: llmPrompt,
          read_aloud_style: readAloudStyle,
          scene_moods: sceneMoods,
          ...(dialogueMetrics ? { dialogue_metrics: dialogueMetrics } : {}),
          narration_reference: narrationRefMeta,
        },
        generation_origin: generationOrigin,
        media_status: 'processing',
        audio_skipped: !includeNarration,
        content_language: body.content_language ?? 'tr',
      })
      .select('id, created_at')
      .single();

    if (insertErr || !story) {
      console.error('Story insert failed:', JSON.stringify(insertErr));
      return jsonError('db_error', `Failed to save story: ${insertErr?.message ?? 'unknown'}`, 500);
    }

    const commonPayload = {
      story_id: story.id,
      story_text: storyText,
      story_text_fish_tts: storyTextFishTts,
      fish_reference_id: fishRef,
      user_id: userId,
      preferences,
      include_narration: includeNarration,
      read_aloud_style: readAloudStyle,
      scene_moods: sceneMoods,
    };
    const authHeaders = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
    };

    fetch(`${SUPABASE_URL}/functions/v1/generate-image`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        ...commonPayload,
        image_style: preferences.image_style,
      }),
    }).catch((err) => console.error('generate-image fire-and-forget failed:', err));

    if (includeNarration) {
      fetch(`${SUPABASE_URL}/functions/v1/generate-audio-clone`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          ...commonPayload,
          audio_chunk_index: 0,
        }),
      }).catch((err) => console.error('generate-audio-clone fire-and-forget failed:', err));
    }

    return new Response(
      JSON.stringify({
        story_id: story.id,
        story_text: storyText,
        story_text_tts: null,
        story_text_fish_tts: storyTextFishTts,
        title,
        preference_snapshot: preferenceSnapshot,
        generation_prompts: {
          schema_version: 1,
          llm: llmPrompt,
          read_aloud_style: readAloudStyle,
          scene_moods: sceneMoods,
          ...(dialogueMetrics ? { dialogue_metrics: dialogueMetrics } : {}),
          narration_reference: narrationRefMeta,
        },
        scene_moods: sceneMoods,
        cover_image_url: null,
        audio_url: null,
        media_status: 'processing',
        created_at: story.created_at,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (err) {
    console.error('generate-story-clone error:', err);
    return jsonError('generation_failed', err instanceof Error ? err.message : 'Unknown error', 500);
  }
});

function jsonError(code: string, message: string, status: number): Response {
  return new Response(
    JSON.stringify({ error: { code, message } }),
    { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
  );
}
