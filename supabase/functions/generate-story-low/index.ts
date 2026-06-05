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
  generateStory,
  generateCustomizedStory,
  type StoryLlmPromptLog,
} from '../_shared/story-llm.ts';
import type { StoryTextTtsValidationLog } from '../_shared/grok-tts-validate.ts';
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
    // --- Auth ---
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

    // --- Parse request ---
    const body: MobileStoryGenerateRequest = await req.json();
    const preferences = toStoryPreferences(body);
    const generationOrigin = inferGenerationOrigin(body.goals.main_goal);
    const includeNarration = body.preferences.include_narration ?? true;

    const veniStoryCost = resolveVeniStoryGenerationCost({
      length: preferences.length,
      includeNarration,
      narrationProvider: includeNarration ? 'grok' : undefined,
    });

    if (body.use_cloned_narration_voice === true && includeNarration) {
      return jsonError(
        'use_generate_story_clone',
        'Cloned narration with audio requires the generate-story-clone function (app must send fish_reference_id).',
        400,
      );
    }

    // spend_tokens is SECURITY DEFINER and uses auth.uid() — must call with the user's client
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

    // --- Parallel: LLM story + optional narration reference verification ---
    const isCustomize = body.goals.main_goal.toLowerCase().startsWith('customize:');
    let taleId = '';
    if (isCustomize) {
      taleId = body.goals.main_goal.replace(/^customize:/i, '').trim();
      const blueprint = getBlueprintById(taleId);
      if (!blueprint) {
        return jsonError('blueprint_not_found', `Blueprint not found: ${taleId}`, 404);
      }
    }

    const wantsCloneRef = body.use_cloned_narration_voice === true;
    const refPathRaw = body.reference_audio_storage_path;
    if (wantsCloneRef) {
      const rp = typeof refPathRaw === 'string' ? refPathRaw.trim() : '';
      if (!rp) {
        return jsonError(
          'missing_reference_audio',
          'reference_audio_storage_path required when use_cloned_narration_voice is true.',
          400,
        );
      }
    }

    type LlmOut = {
      storyText: string;
      storyTextTts: string | null;
      title: string | null;
      readAloudStyle: 'calm' | 'playful' | 'adventure';
      sceneMoods: unknown;
      dialogueMetrics: DialogueMetrics | null;
      llmPrompt: StoryLlmPromptLog;
      ttsValidation: StoryTextTtsValidationLog | null;
    };

    const llmPromise: Promise<LlmOut> = (async () => {
      if (isCustomize) {
        const result = await generateCustomizedStory(taleId, preferences, undefined, 'low', {
          includeNarration,
        });
        return {
          storyText: result.story_text,
          storyTextTts: result.story_text_tts,
          title: result.title ?? null,
          readAloudStyle: result.read_aloud_style,
          sceneMoods: result.scene_moods,
          dialogueMetrics: result.dialogue_metrics,
          llmPrompt: result.llm,
          ttsValidation: result.tts_validation,
        };
      }
      const result = await generateStory(preferences, undefined, 'low', { includeNarration });
      return {
        storyText: result.story_text,
        storyTextTts: result.story_text_tts,
        title: result.title ?? null,
        readAloudStyle: result.read_aloud_style,
        sceneMoods: result.scene_moods,
        dialogueMetrics: result.dialogue_metrics,
        llmPrompt: result.llm,
        ttsValidation: result.tts_validation,
      };
    })();

    const refPromise = wantsCloneRef
      ? verifyNarrationReferenceAudio(userId, refPathRaw)
      : Promise.resolve({ ok: true as const, bytes: undefined });

    const [llm, refCheck] = await Promise.all([llmPromise, refPromise]);

    if (wantsCloneRef && !refCheck.ok) {
      return jsonError('invalid_reference_audio', 'Reference audio not found or invalid path.', 400);
    }

    const storyText = llm.storyText;
    const storyTextTts = llm.storyTextTts;
    const title = llm.title;
    const readAloudStyle = llm.readAloudStyle;
    const sceneMoods = llm.sceneMoods;
    const llmPrompt = llm.llmPrompt;
    const dialogueMetrics = llm.dialogueMetrics;
    const ttsValidation = llm.ttsValidation;

    const narrationRefMeta =
      wantsCloneRef && typeof refPathRaw === 'string' && refPathRaw.trim() !== ''
        ? {
            storage_path: refPathRaw.trim(),
            verified_bytes: refCheck.bytes ?? null,
            use_cloned_narration_voice: true,
          }
        : null;

    const preferenceSnapshot = storyPreferencesToSnapshot(preferences);

    // --- Insert story record ---
    const { data: story, error: insertErr } = await supabaseAdmin
      .from('stories')
      .insert({
        user_id: userId,
        profile_id: body.profile_id ?? null,
        title,
        story_text: storyText,
        story_text_tts: storyTextTts,
        story_text_fish_tts: null,
        preference_snapshot: preferenceSnapshot,
        generation_prompts: {
          schema_version: 1,
          llm: llmPrompt,
          read_aloud_style: readAloudStyle,
          scene_moods: sceneMoods,
          ...(ttsValidation ? { tts_validation: ttsValidation } : {}),
          ...(dialogueMetrics ? { dialogue_metrics: dialogueMetrics } : {}),
          ...(narrationRefMeta ? { narration_reference: narrationRefMeta } : {}),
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

    // Fire-and-forget cover image; narration is produced by the app via `stream-tts-low`
    // (WebSocket proxy). `generate-audio-low` still exists as a fallback the app can invoke
    // with the user's JWT when the WS session fails or is cancelled.
    const commonPayload = {
      story_id: story.id,
      story_text: storyText,
      story_text_tts: storyTextTts,
      user_id: userId,
      preferences,
      include_narration: includeNarration,
      read_aloud_style: readAloudStyle,
      scene_moods: sceneMoods,
    };

    fetch(`${SUPABASE_URL}/functions/v1/generate-image`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
      },
      body: JSON.stringify({
        ...commonPayload,
        image_style: preferences.image_style,
      }),
    }).catch((err) => console.error('generate-image fire-and-forget failed:', err));

    // --- Response ---
    return new Response(
      JSON.stringify({
        story_id: story.id,
        story_text: storyText,
        story_text_tts: storyTextTts,
        story_text_fish_tts: null,
        title,
        preference_snapshot: preferenceSnapshot,
        generation_prompts: {
          schema_version: 1,
          llm: llmPrompt,
          read_aloud_style: readAloudStyle,
          scene_moods: sceneMoods,
          ...(ttsValidation ? { tts_validation: ttsValidation } : {}),
          ...(dialogueMetrics ? { dialogue_metrics: dialogueMetrics } : {}),
          ...(narrationRefMeta ? { narration_reference: narrationRefMeta } : {}),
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
    console.error('generate-story-low error:', err);
    return jsonError('generation_failed', err instanceof Error ? err.message : 'Unknown error', 500);
  }
});

function jsonError(code: string, message: string, status: number): Response {
  return new Response(
    JSON.stringify({ error: { code, message } }),
    { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
  );
}
