import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

import { corsHeaders } from '../_shared/cors.ts';
import { supabaseAdmin } from '../_shared/supabase-admin.ts';
import type { StoryPreferences } from '../_shared/types.ts';
import type { TtsReadAloudStyle } from '../_shared/openai-tts.ts';
import {
  buildGrokTtsChunks,
  generateGrokSpeechBuffer,
  isCalmReadAloudStyle,
  stripGrokInlinePauseTags,
  resolveGrokOutputFormat,
  resolveXaiLanguage,
  resolveXaiTextNormalization,
  resolveXaiTtsSpeed,
  resolveXaiVoiceId,
  XAI_TTS_DEFAULT_MAX_CHUNK_CHARS,
} from '../_shared/xai-tts.ts';
import { buildSentenceTimeline } from '../_shared/audio-timeline.ts';
import { mergeStoryGenerationPrompts } from '../_shared/generation-prompt-merge.ts';
import { recomputeMediaStatus } from '../_shared/media-status.ts';
import { isDebugEnabled, debugLog } from '../_shared/debug-prompts.ts';
import { buildLowCloneMusicCuePlan } from '../_shared/music-cue-plan.ts';
import { pickMotherTrackPackForMainPurpose } from '../_shared/mother-track-pack.ts';

const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!;

const AUDIO_DEADLINE_BASE_MS = Number(Deno.env.get('GENERATE_AUDIO_DEADLINE_MS') ?? '140000');

function resolveBatchAudioDeadlineMs(chunksTotal: number): number {
  const scaled = 90_000 + Math.max(1, chunksTotal) * 50_000;
  return Math.min(600_000, Math.max(AUDIO_DEADLINE_BASE_MS, scaled));
}

const GROK_TTS_MODEL_LABEL = 'grok-tts';

function resolveMaxChunkChars(): number {
  const raw = Deno.env.get('XAI_TTS_MAX_CHUNK_CHARS');
  if (raw == null || raw === '') return XAI_TTS_DEFAULT_MAX_CHUNK_CHARS;
  const n = Number(raw);
  if (!Number.isFinite(n)) return XAI_TTS_DEFAULT_MAX_CHUNK_CHARS;
  return Math.max(1000, Math.min(Math.floor(n), 14_500));
}

interface AudioBody {
  story_id: string;
  story_text: string;
  /** Validated LLM Grok markup from `generate-story-low`; when non-empty, used as TTS input instead of server-wrapped plain text. */
  story_text_tts?: string | null;
  user_id: string;
  preferences: StoryPreferences;
  include_narration: boolean;
  /** Kept for payload compatibility with generate-story; ignored in low-quality mode. */
  elevenlabs_voice_id?: string | null;
  /** User-selected xAI Grok voice (eve, leo, …); overrides env default when set. */
  xai_voice_id?: string | null;
  /** 0-based chunk index; one TTS chunk per Edge invocation. */
  audio_chunk_index?: number;
  /** LLM-chosen narrator style (Grok chunk wrapping / metadata). */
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
    const isServiceRole = authHeader.includes(SERVICE_ROLE_KEY);

    const body = (await req.json()) as AudioBody;
    let {
      story_id: storyId,
      story_text: storyText,
      user_id: userId,
      include_narration: includeNarration,
    } = body;
    const debug = isDebugEnabled(body.debug_prompts);

    if (!storyId) {
      return jsonError('bad_request', 'story_id is required.', 400);
    }

    // User JWT fallback path: app re-invokes when the WebSocket stream failed/cancelled.
    // We re-derive `user_id`, `story_text`, and friends from the DB to keep the call safe
    // against tampering; the request body fields are ignored in this mode.
    if (!isServiceRole) {
      if (!authHeader) {
        return jsonError('missing_token', 'Authorization header required.', 401);
      }
      const jwt = authHeader.replace(/^Bearer\s+/i, '').trim();
      const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        global: { headers: { Authorization: `Bearer ${jwt}` } },
        auth: { autoRefreshToken: false, persistSession: false },
      });
      const { data: { user }, error: authErr } = await userClient.auth.getUser();
      if (authErr || !user) {
        return jsonError('unauthorized', 'Invalid or expired token.', 401);
      }

      const { data: storyRow, error: storyErr } = await supabaseAdmin
        .from('stories')
        .select('id, user_id, story_text, story_text_tts, audio_path, audio_skipped, preference_snapshot, content_language, generation_prompts')
        .eq('id', storyId)
        .single<{
          id: string;
          user_id: string;
          story_text: string;
          story_text_tts: string | null;
          audio_path: string | null;
          audio_skipped: boolean | null;
          preference_snapshot: StoryPreferences | null;
          content_language: string | null;
          generation_prompts: { read_aloud_style?: TtsReadAloudStyle | null } | null;
        }>();
      if (storyErr || !storyRow) {
        return jsonError('story_not_found', storyErr?.message ?? 'Story not found.', 404);
      }
      if (storyRow.user_id !== user.id) {
        return jsonError('forbidden', 'Story does not belong to this user.', 403);
      }
      if (storyRow.audio_path) {
        return jsonError('already_archived', 'Audio is already archived for this story.', 409);
      }

      storyText = storyRow.story_text;
      userId = storyRow.user_id;
      includeNarration = storyRow.audio_skipped !== true;
      body.story_text = storyRow.story_text;
      body.story_text_tts = storyRow.story_text_tts;
      body.user_id = storyRow.user_id;
      body.include_narration = includeNarration;
      body.preferences = storyRow.preference_snapshot ?? body.preferences;
      body.read_aloud_style = storyRow.generation_prompts?.read_aloud_style ?? body.read_aloud_style ?? null;
    }

    if (!storyText || !userId) {
      return jsonError('bad_request', 'story_text and user_id are required (or story_id with a valid user JWT).', 400);
    }

    if (!includeNarration) {
      const mediaStatus = await recomputeMediaStatus({ storyId, includeNarration });
      return json({ ok: true, story_id: storyId, media_status: mediaStatus, skipped: true });
    }

    const maxChunkChars = resolveMaxChunkChars();
    const ttsRaw = (body.story_text_tts ?? '').trim();
    const useLlmGrokMarkup = ttsRaw.length > 0;
    const normalizedTts = useLlmGrokMarkup ? stripGrokInlinePauseTags(ttsRaw) : '';
    const grokInput = useLlmGrokMarkup ? normalizedTts : storyText;
    const readAloudStyle = body.read_aloud_style ?? undefined;
    const calmPacingApplied = isCalmReadAloudStyle(readAloudStyle);
    const chunks = buildGrokTtsChunks(grokInput, readAloudStyle, maxChunkChars, {
      skipServerEnvelope: useLlmGrokMarkup,
    });
    const singleRequestMode = chunks.length === 1;
    const partialPath = `${userId}/${storyId}.partial.mp3`;
    const finalAudioPath = `${userId}/${storyId}.mp3`;
    const prefs = body.preferences;
    const voiceId = resolveXaiVoiceId(body.xai_voice_id ?? Deno.env.get('XAI_TTS_VOICE'));
    const language = resolveXaiLanguage(prefs?.content_language ?? null);
    const outputFormat = resolveGrokOutputFormat();
    const textNormalization = resolveXaiTextNormalization(Deno.env.get('XAI_TTS_TEXT_NORMALIZATION'));
    const speed = resolveXaiTtsSpeed(Deno.env.get('XAI_TTS_SPEED'));

    if (chunks.length === 0) {
      await mergeStoryGenerationPrompts(supabaseAdmin, storyId, {
        audio: {
          ok: false,
          provider: 'xai',
          error: 'no_chunks',
          model: GROK_TTS_MODEL_LABEL,
          voice: voiceId,
        },
      });
      const mediaStatus = await recomputeMediaStatus({ storyId, includeNarration });
      return json({ ok: false, story_id: storyId, media_status: mediaStatus, error: 'no_chunks' });
    }

    debugLog('generate-audio-low', {
      story_id: storyId,
      chunks_total: chunks.length,
      mode: 'all_chunks_single_invocation',
      single_request_mode: singleRequestMode,
      max_chunk_chars: maxChunkChars,
      grok_markup_source: useLlmGrokMarkup ? 'story_text_tts' : 'story_text',
      voice_id: voiceId,
      model_id: GROK_TTS_MODEL_LABEL,
      language,
      calm_pacing_applied: calmPacingApplied,
      output_format: outputFormat,
      text_normalization: textNormalization,
      speed,
      tts_input_chars: grokInput.length,
    });

    const audioDeadlineMs = resolveBatchAudioDeadlineMs(chunks.length);
    let deadlineId: ReturnType<typeof setTimeout> | undefined;
    const deadlinePromise = new Promise<boolean>((resolve) => {
      deadlineId = setTimeout(() => {
        resolve(false);
      }, audioDeadlineMs);
    });

    const runAllChunks = async (): Promise<boolean> => {
      let combined = new Uint8Array(0);
      for (let i = 0; i < chunks.length; i++) {
        const buf = await generateGrokSpeechBuffer(chunks[i], {
          voiceId,
          language,
          outputFormat,
          textNormalization,
          speed,
        });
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
          provider: 'xai',
          model: GROK_TTS_MODEL_LABEL,
          voice: voiceId,
          language,
          read_aloud_style: body.read_aloud_style ?? null,
          calm_pacing_applied: calmPacingApplied,
          grok_markup_source: useLlmGrokMarkup ? 'story_text_tts' : 'story_text',
          single_request_mode: singleRequestMode,
          max_chunk_chars: maxChunkChars,
          speed,
          expressive_tags_allowed: true,
          output_format: outputFormat,
          text_normalization: textNormalization,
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
      console.error('generate-audio-low chunk error:', e);
      chunkOk = false;
    } finally {
      if (deadlineId) clearTimeout(deadlineId);
    }

    if (!chunkOk) {
      await mergeStoryGenerationPrompts(supabaseAdmin, storyId, {
        audio: {
          ok: false,
          provider: 'xai',
          model: GROK_TTS_MODEL_LABEL,
          voice: voiceId,
          language,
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
          voice_id: voiceId,
          model_id: GROK_TTS_MODEL_LABEL,
          language,
          output_format: outputFormat,
          text_normalization: textNormalization,
          all_chunks: chunks,
        },
      };
    }
    return json(result);
  } catch (err) {
    console.error('generate-audio-low error:', err);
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

