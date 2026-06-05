/**
 * Stream Grok TTS audio from xAI to the app over WebSocket, archiving the final MP3.
 *
 * Protocol (JSON unless noted):
 *  - Client → Server: `{ type: "start", story_id }` once after upgrade, optional `{ type: "cancel" }`.
 *  - Server → Client: `{ type: "ready", ... }`, binary frames (MP3 audio chunks),
 *    `{ type: "audio.done", bytes_total, trace_id? }`,
 *    `{ type: "archived", audio_path, audio_duration_ms, media_status }`,
 *    `{ type: "error", code, message }`.
 *
 * Auth: JWT via `?token=<access_token>` query (RN WebSocket can't set headers reliably).
 * Function-level `verify_jwt = false`; we call `getUser()` ourselves with the user's anon client.
 */

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

import { corsHeaders } from '../_shared/cors.ts';
import { supabaseAdmin } from '../_shared/supabase-admin.ts';
import type { StoryPreferences } from '../_shared/types.ts';
import {
  prepareGrokTtsForApi,
  resolveGrokOutputFormat,
  resolveXaiLanguage,
  resolveXaiTextNormalization,
  resolveXaiTtsSpeed,
  resolveXaiVoiceId,
} from '../_shared/xai-tts.ts';
import { openGrokTtsWebSocket } from '../_shared/xai-tts-ws.ts';
import { buildSentenceTimeline } from '../_shared/audio-timeline.ts';
import { mergeStoryGenerationPrompts } from '../_shared/generation-prompt-merge.ts';
import { recomputeMediaStatus } from '../_shared/media-status.ts';
import { buildLowCloneMusicCuePlan } from '../_shared/music-cue-plan.ts';
import { pickMotherTrackPackForMainPurpose } from '../_shared/mother-track-pack.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!;

const STREAM_DEADLINE_BASE_MS = Number(Deno.env.get('STREAM_TTS_DEADLINE_MS') ?? '170000');

/** Scale WS archive deadline with TTS input size (~15ms/char, floor = env default). */
function resolveStreamDeadlineMs(ttsInputChars: number): number {
  const scaled = 120_000 + Math.max(0, ttsInputChars) * 15;
  return Math.min(600_000, Math.max(STREAM_DEADLINE_BASE_MS, scaled));
}
const GROK_TTS_MODEL_LABEL = 'grok-tts';

interface StoryRow {
  id: string;
  user_id: string;
  story_text: string;
  story_text_tts: string | null;
  audio_path: string | null;
  audio_skipped: boolean | null;
  audio_duration_ms: number | null;
  preference_snapshot: StoryPreferences | null;
  content_language: string | null;
  read_aloud_style?: string | null;
  generation_prompts?: Record<string, unknown> | null;
}

interface StartMessage {
  type: 'start';
  story_id: string;
  /** Optional override for the xAI voice (eve, leo, …). */
  xai_voice_id?: string | null;
}

function sendJson(ws: WebSocket, payload: Record<string, unknown>): void {
  if (ws.readyState !== WebSocket.OPEN) return;
  try { ws.send(JSON.stringify(payload)); } catch { /* socket may be closing */ }
}

function sendError(ws: WebSocket, code: string, message: string): void {
  sendJson(ws, { type: 'error', code, message });
  try { ws.close(1011, code); } catch { /* noop */ }
}

async function loadStoryForUser(
  jwt: string,
  storyId: string,
): Promise<{ ok: true; story: StoryRow; userId: string } | { ok: false; code: string; message: string; status?: number }> {
  const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${jwt}` } },
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: { user }, error: authError } = await userClient.auth.getUser();
  if (authError || !user) {
    return { ok: false, code: 'unauthorized', message: 'Invalid or expired token.' };
  }

  const { data: row, error: rowErr } = await supabaseAdmin
    .from('stories')
    .select('id, user_id, story_text, story_text_tts, audio_path, audio_skipped, audio_duration_ms, preference_snapshot, content_language, generation_prompts')
    .eq('id', storyId)
    .single<StoryRow>();

  if (rowErr || !row) {
    return { ok: false, code: 'story_not_found', message: rowErr?.message ?? 'Story not found.' };
  }
  if (row.user_id !== user.id) {
    return { ok: false, code: 'forbidden', message: 'Story does not belong to this user.' };
  }
  if (row.audio_skipped) {
    return { ok: false, code: 'narration_skipped', message: 'Narration was disabled for this story.' };
  }
  return { ok: true, story: row, userId: user.id };
}

async function archiveAudio(args: {
  storyId: string;
  userId: string;
  mp3Bytes: Uint8Array;
  storyText: string;
  preferences: StoryPreferences | null;
  voiceId: string;
  language: string;
  outputFormat: ReturnType<typeof resolveGrokOutputFormat>;
  textNormalization: boolean;
  speed: number;
  grokInputChars: number;
  grokMarkupSource: 'story_text_tts' | 'story_text';
  readAloudStyle?: string | null;
}): Promise<{ audioPath: string; durationMs: number; mediaStatus: string }> {
  const finalAudioPath = `${args.userId}/${args.storyId}.mp3`;

  const { error: upErr } = await supabaseAdmin.storage
    .from('story-audio')
    .upload(finalAudioPath, args.mp3Bytes, { contentType: 'audio/mpeg', upsert: true });
  if (upErr) throw upErr;

  // Same byte-rate heuristic as `generate-audio-low` (~16 KB/s ≈ 128 kbps MP3).
  const estimatedDurationMs = Math.round((args.mp3Bytes.byteLength / 16000) * 1000);
  const timeline = buildSentenceTimeline(args.storyText, estimatedDurationMs);
  const musicCuePlan = buildLowCloneMusicCuePlan({
    timeline,
    motherTrackPack: pickMotherTrackPackForMainPurpose(args.preferences?.main_purpose),
  });

  await supabaseAdmin
    .from('stories')
    .update({
      audio_path: finalAudioPath,
      audio_timeline: timeline,
      audio_duration_ms: estimatedDurationMs,
    })
    .eq('id', args.storyId);

  await mergeStoryGenerationPrompts(supabaseAdmin, args.storyId, {
    audio: {
      ok: true,
      provider: 'xai',
      delivery: 'websocket',
      model: GROK_TTS_MODEL_LABEL,
      voice: args.voiceId,
      language: args.language,
      read_aloud_style: args.readAloudStyle ?? null,
      calm_pacing_applied: true,
      grok_markup_source: args.grokMarkupSource,
      single_request_mode: true,
      max_chunk_chars: args.grokInputChars,
      speed: args.speed,
      expressive_tags_allowed: true,
      output_format: args.outputFormat,
      text_normalization: args.textNormalization,
      music_cue_plan: musicCuePlan,
      bytes_total: args.mp3Bytes.byteLength,
    },
  });

  const mediaStatus = await recomputeMediaStatus({ storyId: args.storyId, includeNarration: true });
  return { audioPath: finalAudioPath, durationMs: estimatedDurationMs, mediaStatus };
}

Deno.serve((req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const upgradeHeader = req.headers.get('upgrade')?.toLowerCase() ?? '';
  if (upgradeHeader !== 'websocket') {
    return new Response('Expected WebSocket upgrade', { status: 426, headers: corsHeaders });
  }

  const url = new URL(req.url);
  const jwt = url.searchParams.get('token')?.trim() ?? '';
  if (!jwt) {
    return new Response('missing token', { status: 401, headers: corsHeaders });
  }

  const { socket: clientWs, response } = Deno.upgradeWebSocket(req);

  let xaiCloser: (() => void) | null = null;
  let stoppedDueToError = false;

  const cleanup = () => {
    if (xaiCloser) {
      try { xaiCloser(); } catch { /* noop */ }
      xaiCloser = null;
    }
  };

  clientWs.onclose = cleanup;
  clientWs.onerror = cleanup;

  clientWs.onmessage = async (ev) => {
    if (xaiCloser) return; // Only handle the first `start`.
    if (typeof ev.data !== 'string') {
      sendError(clientWs, 'bad_request', 'Expected JSON start message.');
      return;
    }

    let parsed: StartMessage;
    try {
      parsed = JSON.parse(ev.data) as StartMessage;
    } catch {
      sendError(clientWs, 'bad_request', 'Invalid JSON.');
      return;
    }

    if (parsed.type === 'cancel') {
      cleanup();
      try { clientWs.close(1000, 'cancelled'); } catch { /* noop */ }
      return;
    }
    if (parsed.type !== 'start' || !parsed.story_id) {
      sendError(clientWs, 'bad_request', 'First message must be `start` with a `story_id`.');
      return;
    }

    const loaded = await loadStoryForUser(jwt, parsed.story_id);
    if (!loaded.ok) {
      sendError(clientWs, loaded.code, loaded.message);
      return;
    }
    const { story, userId } = loaded;

    if (story.audio_path) {
      // Idempotent: already archived. Tell the client to use the existing path.
      const mediaStatus = await recomputeMediaStatus({ storyId: story.id, includeNarration: true });
      sendJson(clientWs, {
        type: 'archived',
        already_archived: true,
        audio_path: story.audio_path,
        audio_duration_ms: story.audio_duration_ms ?? null,
        media_status: mediaStatus,
      });
      try { clientWs.close(1000, 'already_archived'); } catch { /* noop */ }
      return;
    }

    const ttsRaw = (story.story_text_tts ?? '').trim();
    const useLlmGrokMarkup = ttsRaw.length > 0;
    const grokInput = prepareGrokTtsForApi(useLlmGrokMarkup ? ttsRaw : story.story_text, {
      fromStoredStoryTts: useLlmGrokMarkup,
    });

    const prefs = story.preference_snapshot;
    const voiceId = resolveXaiVoiceId(parsed.xai_voice_id ?? Deno.env.get('XAI_TTS_VOICE'));
    const language = resolveXaiLanguage(prefs?.content_language ?? story.content_language ?? null);
    const outputFormat = resolveGrokOutputFormat();
    const textNormalization = resolveXaiTextNormalization(Deno.env.get('XAI_TTS_TEXT_NORMALIZATION'));
    const speed = resolveXaiTtsSpeed(Deno.env.get('XAI_TTS_SPEED'));
    const readAloudStyle = (story.generation_prompts as { read_aloud_style?: string | null } | null | undefined)
      ?.read_aloud_style ?? null;

    sendJson(clientWs, {
      type: 'ready',
      story_id: story.id,
      voice_id: voiceId,
      language,
      output_format: outputFormat,
      grok_markup_source: useLlmGrokMarkup ? 'story_text_tts' : 'story_text',
      tts_input_chars: grokInput.length,
    });

    const audioChunks: Uint8Array[] = [];
    let totalBytes = 0;

    const streamDeadlineMs = resolveStreamDeadlineMs(grokInput.length);
    const deadlineId = setTimeout(() => {
      if (xaiCloser && !stoppedDueToError) {
        stoppedDueToError = true;
        sendError(clientWs, 'deadline_exceeded', `xAI streaming TTS did not complete in ${streamDeadlineMs}ms.`);
        cleanup();
      }
    }, streamDeadlineMs);

    try {
      const session = await openGrokTtsWebSocket(
        { voiceId, language, outputFormat, speed, textNormalization, optimizeStreamingLatency: 0 },
        {
          onAudioChunk: (bytes) => {
            audioChunks.push(bytes);
            totalBytes += bytes.byteLength;
            if (clientWs.readyState === WebSocket.OPEN) {
              try { clientWs.send(bytes); } catch { /* socket may be closing */ }
            }
          },
          onAudioDone: ({ traceId }) => {
            sendJson(clientWs, { type: 'audio.done', bytes_total: totalBytes, trace_id: traceId ?? null });
          },
          onError: (err) => {
            stoppedDueToError = true;
            sendError(clientWs, err.code, err.message);
          },
        },
      );

      xaiCloser = () => session.close(1000, 'client_closed');

      // Send the full prepared text in one or more deltas (capped at 15_000 chars per docs).
      const MAX_DELTA = 15_000;
      for (let i = 0; i < grokInput.length; i += MAX_DELTA) {
        session.sendText(grokInput.slice(i, i + MAX_DELTA));
      }
      session.endText();

      // Wait until either `audio.done` or an error is observed.
      await new Promise<void>((resolve) => {
        const pollId = setInterval(() => {
          if (stoppedDueToError || session.isDone()) {
            clearInterval(pollId);
            resolve();
          }
        }, 50);
      });

      clearTimeout(deadlineId);

      if (stoppedDueToError) {
        cleanup();
        return;
      }

      // Merge chunks for archival.
      const merged = new Uint8Array(totalBytes);
      let offset = 0;
      for (const c of audioChunks) {
        merged.set(c, offset);
        offset += c.byteLength;
      }

      const { audioPath, durationMs, mediaStatus } = await archiveAudio({
        storyId: story.id,
        userId,
        mp3Bytes: merged,
        storyText: story.story_text,
        preferences: prefs,
        voiceId,
        language,
        outputFormat,
        textNormalization,
        speed,
        grokInputChars: grokInput.length,
        grokMarkupSource: useLlmGrokMarkup ? 'story_text_tts' : 'story_text',
        readAloudStyle,
      });

      sendJson(clientWs, {
        type: 'archived',
        audio_path: audioPath,
        audio_duration_ms: durationMs,
        media_status: mediaStatus,
      });
      try { clientWs.close(1000, 'archived'); } catch { /* noop */ }
    } catch (err) {
      clearTimeout(deadlineId);
      console.error('stream-tts-low error:', err);
      if (!stoppedDueToError) {
        await mergeStoryGenerationPrompts(supabaseAdmin, story.id, {
          audio: {
            ok: false,
            provider: 'xai',
            delivery: 'websocket',
            model: GROK_TTS_MODEL_LABEL,
            voice: voiceId,
            language,
            error: err instanceof Error ? err.message : String(err),
          },
        }).catch((e) => console.error('mergeStoryGenerationPrompts failed:', e));
        sendError(
          clientWs,
          'stream_failed',
          err instanceof Error ? err.message : 'Unknown streaming TTS error.',
        );
      }
      cleanup();
    }
  };

  return response;
});
