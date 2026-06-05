import { corsHeaders } from '../_shared/cors.ts';
import { supabaseAdmin } from '../_shared/supabase-admin.ts';
import type { StoryPreferences } from '../_shared/types.ts';
import type { TtsReadAloudStyle } from '../_shared/openai-tts.ts';
import { splitTextIntoCharacterChunks } from '../_shared/xai-tts.ts';
import { fishTtsSynthesizeMp3, FISH_TTS_MODEL, resolveFishTtsOptions, resolveFishTtsMaxRequestChars } from '../_shared/fish-audio-tts.ts';
import { buildSentenceTimeline } from '../_shared/audio-timeline.ts';
import { mergeStoryGenerationPrompts } from '../_shared/generation-prompt-merge.ts';
import { recomputeMediaStatus } from '../_shared/media-status.ts';
import { isDebugEnabled, debugLog } from '../_shared/debug-prompts.ts';
import { buildLowCloneMusicCuePlan } from '../_shared/music-cue-plan.ts';
import { pickMotherTrackPackForMainPurpose } from '../_shared/mother-track-pack.ts';

const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;

const AUDIO_DEADLINE_BASE_MS = Number(Deno.env.get('GENERATE_AUDIO_DEADLINE_MS') ?? '140000');

function resolveAudioCloneDeadlineMs(chunksTotal: number): number {
  const scaled = 90_000 + Math.max(1, chunksTotal) * 50_000;
  return Math.min(600_000, Math.max(AUDIO_DEADLINE_BASE_MS, scaled));
}

interface AudioCloneBody {
  story_id: string;
  story_text: string;
  story_text_fish_tts?: string | null;
  fish_reference_id: string;
  user_id: string;
  preferences: StoryPreferences;
  include_narration: boolean;
  audio_chunk_index?: number;
  read_aloud_style?: TtsReadAloudStyle | null;
  scene_moods?: Array<Record<string, unknown>> | null;
  debug_prompts?: boolean;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization') ?? '';
    if (!authHeader.includes(SERVICE_ROLE_KEY)) {
      return jsonError('forbidden', 'Service role key required.', 403);
    }

    const body = (await req.json()) as AudioCloneBody;
    const {
      story_id: storyId,
      story_text: storyText,
      user_id: userId,
      include_narration: includeNarration,
      fish_reference_id: fishRef,
    } = body;
    const debug = isDebugEnabled(body.debug_prompts);

    if (!storyId || !storyText || !userId) {
      return jsonError('bad_request', 'story_id, story_text, and user_id are required.', 400);
    }
    const refId = (fishRef ?? '').trim();
    if (!refId) {
      return jsonError('bad_request', 'fish_reference_id is required.', 400);
    }

    if (!includeNarration) {
      const mediaStatus = await recomputeMediaStatus({ storyId, includeNarration });
      return json({ ok: true, story_id: storyId, media_status: mediaStatus, skipped: true });
    }

    const fishRaw = (body.story_text_fish_tts ?? '').trim();
    const ttsInput = fishRaw.length > 0 ? fishRaw : storyText;

    const maxChars = resolveFishTtsMaxRequestChars();
    const chunks = splitTextIntoCharacterChunks(ttsInput, maxChars);
    const partialPath = `${userId}/${storyId}.partial.mp3`;
    const finalAudioPath = `${userId}/${storyId}.mp3`;
    const prefs = body.preferences;

    const fishOpts = resolveFishTtsOptions();

    if (chunks.length === 0) {
      await mergeStoryGenerationPrompts(supabaseAdmin, storyId, {
        audio: {
          ok: false,
          provider: 'fish',
          error: 'no_chunks',
          model_id: FISH_TTS_MODEL,
          reference_id: refId,
        },
      });
      const mediaStatus = await recomputeMediaStatus({ storyId, includeNarration });
      return json({ ok: false, story_id: storyId, media_status: mediaStatus, error: 'no_chunks' });
    }

    debugLog('generate-audio-clone', {
      story_id: storyId,
      chunks_total: chunks.length,
      mode: 'all_chunks_single_invocation',
      model_id: FISH_TTS_MODEL,
      reference_id: refId,
      fish_chunk_length: fishOpts.chunk_length,
      condition_on_previous_chunks: fishOpts.condition_on_previous_chunks,
      latency: fishOpts.latency,
      mp3_bitrate: fishOpts.mp3_bitrate,
      temperature: fishOpts.temperature,
      top_p: fishOpts.top_p,
      prosody: fishOpts.prosody,
      max_request_chars: maxChars,
    });

    const audioDeadlineMs = resolveAudioCloneDeadlineMs(chunks.length);
    let deadlineId: ReturnType<typeof setTimeout> | undefined;
    const deadlinePromise = new Promise<boolean>((resolve) => {
      deadlineId = setTimeout(() => {
        resolve(false);
      }, audioDeadlineMs);
    });

    const runAllChunks = async (): Promise<boolean> => {
      let combined = new Uint8Array(0);
      for (let i = 0; i < chunks.length; i++) {
        const buf = await fishTtsSynthesizeMp3(chunks[i]!, refId);
        const piece = new Uint8Array(buf);
        const next = new Uint8Array(combined.byteLength + piece.byteLength);
        if (combined.byteLength > 0) next.set(combined, 0);
        next.set(piece, combined.byteLength);
        combined = next;
      }

      const { error: finalErr } = await supabaseAdmin.storage
        .from('story-audio')
        .upload(finalAudioPath, combined, { contentType: 'audio/mpeg', upsert: true });
      if (finalErr) throw finalErr;

      await supabaseAdmin.storage.from('story-audio').remove([partialPath]).catch(() => {});

      const estimatedDurationMs = Math.round((combined.byteLength / 16000) * 1000);
      const timeline = buildSentenceTimeline(storyText, estimatedDurationMs);
      const musicCuePlan = buildLowCloneMusicCuePlan({
        timeline,
        motherTrackPack: pickMotherTrackPackForMainPurpose(prefs?.main_purpose),
      });

      await supabaseAdmin
        .from('stories')
        .update({
          audio_path: finalAudioPath,
          audio_timeline: timeline,
          audio_duration_ms: estimatedDurationMs,
        })
        .eq('id', storyId);

      await mergeStoryGenerationPrompts(supabaseAdmin, storyId, {
        audio: {
          ok: true,
          provider: 'fish',
          model_id: FISH_TTS_MODEL,
          reference_id: refId,
          read_aloud_style: body.read_aloud_style ?? null,
          chunk_length: fishOpts.chunk_length,
          condition_on_previous_chunks: fishOpts.condition_on_previous_chunks,
          latency: fishOpts.latency,
          mp3_bitrate: fishOpts.mp3_bitrate,
          normalize: fishOpts.normalize,
          temperature: fishOpts.temperature,
          top_p: fishOpts.top_p,
          prosody: fishOpts.prosody,
          max_request_chars: maxChars,
          tagged_chunks: chunks,
          chunks_processed: chunks.length,
          bytes_total: combined.byteLength,
          music_cue_plan: musicCuePlan,
        },
      });

      return true;
    };

    let chunkOk: boolean;
    try {
      chunkOk = await Promise.race([runAllChunks(), deadlinePromise]);
    } catch (e) {
      console.error('generate-audio-clone chunk error:', e);
      chunkOk = false;
    } finally {
      if (deadlineId) clearTimeout(deadlineId);
    }

    if (!chunkOk) {
      await mergeStoryGenerationPrompts(supabaseAdmin, storyId, {
        audio: {
          ok: false,
          provider: 'fish',
          model_id: FISH_TTS_MODEL,
          reference_id: refId,
          error: 'chunk_failed_or_deadline',
          chunks_total: chunks.length,
        },
      });
      const mediaStatus = await recomputeMediaStatus({ storyId, includeNarration });
      return json({
        ok: false,
        story_id: storyId,
        media_status: mediaStatus,
        error: 'chunk_failed_or_deadline',
      });
    }

    const mediaStatus = await recomputeMediaStatus({ storyId, includeNarration });
    const result: Record<string, unknown> = {
      ok: true,
      story_id: storyId,
      media_status: mediaStatus,
      hasAudio: true,
      chunks_total: chunks.length,
    };
    if (debug) {
      result.debug = {
        prompts: {
          model_id: FISH_TTS_MODEL,
          reference_id: refId,
          all_chunks: chunks,
        },
      };
    }
    return json(result);
  } catch (err) {
    console.error('generate-audio-clone error:', err);
    return jsonError(
      'audio_generation_failed',
      err instanceof Error ? err.message : 'Unknown error',
      500,
    );
  }
});

function json(data: Record<string, unknown>): Response {
  return new Response(JSON.stringify(data), {
    status: 200,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function jsonError(code: string, message: string, status: number): Response {
  return new Response(
    JSON.stringify({ error: { code, message } }),
    { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
  );
}
