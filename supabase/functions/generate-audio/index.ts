import { corsHeaders } from '../_shared/cors.ts';
import { supabaseAdmin } from '../_shared/supabase-admin.ts';
import type { StoryPreferences } from '../_shared/types.ts';
import {
  generateSegmentedSpeech,
  generateSpeechViaElevenLabs,
  getDefaultVoiceId,
  getElevenLabsNarrationChunks,
  type SegmentedScriptLine,
  type SegmentedVoicePlanEntry,
} from '../_shared/elevenlabs-tts.ts';
import { buildSentenceTimeline } from '../_shared/audio-timeline.ts';
import { mergeStoryGenerationPrompts } from '../_shared/generation-prompt-merge.ts';
import { recomputeMediaStatus } from '../_shared/media-status.ts';
import { isDebugEnabled, debugLog } from '../_shared/debug-prompts.ts';
import {
  applyNarratorClassVoiceSettingsPatch,
  modifiersToVoiceSettings,
  resolveVoice,
} from '../_shared/voice-role-map.ts';
import { VOICE_ROLE_WHITELIST, type VoiceRole } from '../_shared/prompts.ts';
import {
  ensurePronunciationLocator,
  type PronunciationLocale,
} from '../_shared/pronunciation-dictionary.ts';
import type { PronunciationDictionaryLocator } from '../_shared/elevenlabs-tts.ts';
import { buildMusicCuePlan, type SceneMoodEntry as MusicSceneMoodEntry } from '../_shared/music-cue-plan.ts';
import { pickMotherTrackPackForMainPurpose } from '../_shared/mother-track-pack.ts';

const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;

const AUDIO_DEADLINE_MS = Number(Deno.env.get('GENERATE_AUDIO_DEADLINE_MS') ?? '140000');

interface AudioBody {
  story_id: string;
  story_text: string;
  user_id: string;
  preferences: StoryPreferences;
  include_narration: boolean;
  elevenlabs_voice_id?: string | null;
  /** 0-based chunk index; one TTS chunk per Edge invocation. */
  audio_chunk_index?: number;
  /** LLM-chosen narrator style; reserved for Phase 4 multi-voice synthesis. */
  read_aloud_style?: 'calm' | 'playful' | 'adventure' | null;
  /** Premium-only segmented narration script; reserved for Phase 4. */
  narration_script?: Array<{ speaker: string; text: string }> | null;
  /** Premium-only voice/role+modifier plan; reserved for Phase 4. */
  voice_plan?: Array<Record<string, unknown>> | null;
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

    const body = (await req.json()) as AudioBody;
    const {
      story_id: storyId,
      story_text: storyText,
      user_id: userId,
      preferences,
      include_narration: includeNarration,
    } = body;
    const voiceId = body.elevenlabs_voice_id || getDefaultVoiceId();
    const debug = isDebugEnabled(body.debug_prompts);

    if (!storyId || !storyText || !userId) {
      return jsonError('bad_request', 'story_id, story_text, and user_id are required.', 400);
    }

    if (!includeNarration) {
      const mediaStatus = await recomputeMediaStatus({ storyId, includeNarration });
      return json({ ok: true, story_id: storyId, media_status: mediaStatus, skipped: true });
    }

    const chunks = getElevenLabsNarrationChunks(storyText);
    const chunkIndex = body.audio_chunk_index ?? 0;
    const partialPath = `${userId}/${storyId}.partial.mp3`;
    const finalAudioPath = `${userId}/${storyId}.mp3`;

    // Phase 5 — best-effort pronunciation dictionary locator for the child name.
    let pronunciationLocators: PronunciationDictionaryLocator[] | null = null;
    try {
      const childName = preferences?.child_name ?? null;
      const nameLocale = (preferences?.child_name_locale ?? null) as PronunciationLocale | null;
      const contentLang = (preferences?.content_language ?? null) as PronunciationLocale | null;
      // Only attach the dictionary when the child's name comes from a different
      // locale than the story content; same-locale names already pronounce
      // correctly with the model's default phonetics for that language.
      if (childName && nameLocale && contentLang && nameLocale !== contentLang) {
        const { data: storyRow } = await supabaseAdmin
          .from('stories')
          .select('profile_id')
          .eq('id', storyId)
          .maybeSingle();
        const profileId = (storyRow?.profile_id as string | null | undefined) ?? null;
        const locator = await ensurePronunciationLocator({
          supabase: supabaseAdmin,
          profileId,
          childName,
          nameLocale,
        });
        if (locator) pronunciationLocators = [locator];
      }
    } catch (err) {
      console.warn('pronunciation locator lookup failed:', err);
    }

    // ── Segmented (multi-voice) path ─────────────────────────────────────
    if (
      chunkIndex === 0 &&
      Array.isArray(body.narration_script) && body.narration_script.length > 0 &&
      Array.isArray(body.voice_plan) && body.voice_plan.length > 0
    ) {
      const segmentedResult = await runSegmentedSynthesis({
        storyId,
        userId,
        storyText,
        narrationScript: body.narration_script,
        voicePlan: body.voice_plan,
        readAloudStyle: body.read_aloud_style ?? null,
        contentLanguage: preferences?.content_language ?? 'tr',
        mainPurpose: preferences?.main_purpose ?? '',
        finalAudioPath,
        partialPath,
        debug,
        pronunciationLocators,
        sceneMoods: coerceSceneMoods(body.scene_moods),
      });
      if (segmentedResult.ok) {
        const mediaStatus = await recomputeMediaStatus({ storyId, includeNarration });
        return json({
          ok: true,
          story_id: storyId,
          media_status: mediaStatus,
          hasAudio: true,
          segmented: true,
          ...(debug ? { debug: segmentedResult.debug } : {}),
        });
      }
      // Segmented path failed → fall through to single-voice chunked synthesis.
      console.warn('Segmented synthesis failed; falling back to single-voice path:', segmentedResult.error);
    }

    if (chunks.length === 0 || chunkIndex < 0 || chunkIndex >= chunks.length) {
      await mergeStoryGenerationPrompts(supabaseAdmin, storyId, {
        audio: { ok: false, provider: 'elevenlabs', error: 'no_chunks', voice_id: voiceId },
      });
      const mediaStatus = await recomputeMediaStatus({ storyId, includeNarration });
      return json({ ok: false, story_id: storyId, media_status: mediaStatus, error: 'no_chunks' });
    }

    const isLast = chunkIndex >= chunks.length - 1;

    debugLog('generate-audio', {
      story_id: storyId,
      chunk_index: chunkIndex,
      chunks_total: chunks.length,
      voice_id: voiceId,
      model_id: 'eleven_turbo_v2_5',
      audio_chunk_prompt: chunks[chunkIndex],
    });

    const audioAbort = new AbortController();
    let deadlineId: ReturnType<typeof setTimeout> | undefined;
    const deadlinePromise = new Promise<boolean>((resolve) => {
      deadlineId = setTimeout(() => {
        audioAbort.abort();
        resolve(false);
      }, AUDIO_DEADLINE_MS);
    });

    const runOneChunk = async (): Promise<boolean> => {
      const buf = await generateSpeechViaElevenLabs(
        chunks[chunkIndex],
        voiceId,
        undefined,
        undefined,
        audioAbort.signal,
        undefined,
        pronunciationLocators,
      );

      let combined: Uint8Array;
      if (chunkIndex === 0) {
        combined = new Uint8Array(buf);
      } else {
        const { data: prevFile, error: dlErr } = await supabaseAdmin.storage
          .from('story-audio')
          .download(partialPath);
        if (dlErr || !prevFile) throw new Error(`partial audio download failed: ${dlErr?.message}`);
        const prevBytes = new Uint8Array(await prevFile.arrayBuffer());
        combined = new Uint8Array(prevBytes.byteLength + buf.byteLength);
        combined.set(prevBytes, 0);
        combined.set(new Uint8Array(buf), prevBytes.byteLength);
      }

      if (!isLast) {
        const { error: upErr } = await supabaseAdmin.storage
          .from('story-audio')
          .upload(partialPath, combined, { contentType: 'audio/mpeg', upsert: true });
        if (upErr) throw upErr;
        chainNextChunk(body, chunkIndex + 1);
        return true;
      }

      const { error: finalErr } = await supabaseAdmin.storage
        .from('story-audio')
        .upload(finalAudioPath, combined, { contentType: 'audio/mpeg', upsert: true });
      if (finalErr) throw finalErr;

      await supabaseAdmin.storage.from('story-audio').remove([partialPath]).catch(() => {});

      const estimatedDurationMs = Math.round((combined.byteLength / 16000) * 1000);
      const timeline = buildSentenceTimeline(storyText, estimatedDurationMs);
      const musicCuePlan = buildMusicCuePlan({
        timeline,
        sceneMoods: coerceSceneMoods(body.scene_moods),
        steadyMidBodyMusic: true,
        motherTrackPack: pickMotherTrackPackForMainPurpose(preferences?.main_purpose),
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
          provider: 'elevenlabs',
          model_id: 'eleven_turbo_v2_5',
          voice_id: voiceId,
          chunks,
          music_cue_plan: musicCuePlan,
          pronunciation_locators: pronunciationLocators ?? null,
        },
      });

      return true;
    };

    let chunkOk: boolean;
    try {
      chunkOk = await Promise.race([runOneChunk(), deadlinePromise]);
    } catch (e) {
      console.error('generate-audio chunk error:', e);
      chunkOk = false;
    } finally {
      if (deadlineId) clearTimeout(deadlineId);
    }

    if (!chunkOk) {
      await mergeStoryGenerationPrompts(supabaseAdmin, storyId, {
        audio: {
          ok: false,
          provider: 'elevenlabs',
          model_id: 'eleven_turbo_v2_5',
          voice_id: voiceId,
          error: 'chunk_failed_or_deadline',
          failed_at_chunk_index: chunkIndex,
          chunks_total: chunks.length,
        },
      });
      const mediaStatus = await recomputeMediaStatus({ storyId, includeNarration });
      return json({
        ok: false,
        story_id: storyId,
        chunk_index: chunkIndex,
        media_status: mediaStatus,
        error: 'chunk_failed_or_deadline',
      });
    }

    if (!isLast) {
      const result: Record<string, unknown> = {
        ok: true,
        story_id: storyId,
        chunk_index: chunkIndex,
        chunks_total: chunks.length,
        chained_next: true,
      };
      if (debug) {
        result.debug = {
          prompts: {
            audio_chunk_prompt: chunks[chunkIndex],
            voice_id: voiceId,
            model_id: 'eleven_turbo_v2_5',
          },
        };
      }
      return json(result);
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
          audio_chunk_prompt: chunks[chunkIndex],
          voice_id: voiceId,
          model_id: 'eleven_turbo_v2_5',
          all_chunks: chunks,
        },
      };
    }
    return json(result);
  } catch (err) {
    console.error('generate-audio error:', err);
    return jsonError('audio_generation_failed', err instanceof Error ? err.message : 'Unknown error', 500);
  }
});

// ── Helpers ──────────────────────────────────────────────────────────────

function chainNextChunk(originalBody: AudioBody, nextIndex: number): void {
  const payload: AudioBody = { ...originalBody, audio_chunk_index: nextIndex };
  const url = `${SUPABASE_URL.replace(/\/+$/, '')}/functions/v1/generate-audio`;
  fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
    },
    body: JSON.stringify(payload),
  }).catch((err) => console.error('generate-audio chain failed:', err));
}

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

// ── Segmented (multi-voice) synthesis runner ─────────────────────────────

interface RunSegmentedArgs {
  storyId: string;
  userId: string;
  storyText: string;
  narrationScript: Array<{ speaker: string; text: string }>;
  voicePlan: Array<Record<string, unknown>>;
  readAloudStyle: 'calm' | 'playful' | 'adventure' | null;
  contentLanguage: string;
  mainPurpose: string | null | undefined;
  finalAudioPath: string;
  partialPath: string;
  debug: boolean;
  pronunciationLocators: PronunciationDictionaryLocator[] | null;
  sceneMoods: MusicSceneMoodEntry[] | null;
}

interface SegmentedRunResult {
  ok: boolean;
  error?: string;
  debug?: Record<string, unknown>;
}

const VOICE_ROLE_SET = new Set<string>(VOICE_ROLE_WHITELIST);

function voiceSettingsForSegmentedSpeaker(
  entry: Record<string, unknown>,
  role: VoiceRole,
  readAloudStyle: 'calm' | 'playful' | 'adventure' | null,
) {
  const texture = typeof entry.texture === 'string' ? entry.texture : undefined;
  const base = modifiersToVoiceSettings({
    energy: typeof entry.energy === 'string' ? entry.energy : undefined,
    tempo: typeof entry.tempo === 'string' ? entry.tempo : undefined,
    texture,
    affect: typeof entry.affect === 'string' ? entry.affect : undefined,
    register: typeof entry.register === 'string' ? entry.register : undefined,
    readAloudStyle,
  });
  return applyNarratorClassVoiceSettingsPatch(base, { role, readAloudStyle: readAloudStyle ?? 'calm' });
}

async function runSegmentedSynthesis(args: RunSegmentedArgs): Promise<SegmentedRunResult> {
  const speakerToPlan = new Map<string, Record<string, unknown>>();
  for (const entry of args.voicePlan) {
    if (!entry || typeof entry !== 'object') continue;
    const speaker = typeof entry.speaker === 'string' ? entry.speaker.trim() : '';
    if (speaker) speakerToPlan.set(speaker, entry);
  }

  /** First-appearance order in the script so narrator vs caregiver dedup is predictable. */
  const speakerOrder: string[] = [];
  const seenSp = new Set<string>();
  for (const line of args.narrationScript) {
    const s = typeof line.speaker === 'string' ? line.speaker.trim() : '';
    if (s && !seenSp.has(s)) {
      seenSp.add(s);
      speakerOrder.push(s);
    }
  }

  const usedVoiceIds = new Set<string>();
  const speakerToVoice = new Map<string, SegmentedVoicePlanEntry>();
  const debugSpeakers: Array<Record<string, unknown>> = [];
  for (const speaker of speakerOrder) {
    const entry = speakerToPlan.get(speaker);
    if (!entry) {
      return { ok: false, error: `unmapped_speaker_plan:${speaker}` };
    }
    const role = typeof entry.role === 'string' && VOICE_ROLE_SET.has(entry.role)
      ? (entry.role as VoiceRole)
      : 'narrator';
    const gender = (typeof entry.gender === 'string' ? entry.gender : 'neutral') as 'male' | 'female' | 'neutral';
    const age = (typeof entry.age === 'string' ? entry.age : 'adult') as 'child' | 'adult';
    const archetype = typeof entry.archetype === 'string' ? entry.archetype : undefined;
    const texture = typeof entry.texture === 'string' ? entry.texture : undefined;
    const affect = typeof entry.affect === 'string' ? entry.affect : undefined;

    const resolved = resolveVoice({
      lang: args.contentLanguage,
      role,
      gender,
      age,
      archetype,
      texture,
      affect,
      storyId: args.storyId,
      speaker,
      usedVoiceIds,
    });
    usedVoiceIds.add(resolved.voice_id);

    const voiceSettings = voiceSettingsForSegmentedSpeaker(entry, role, args.readAloudStyle);

    speakerToVoice.set(speaker, { voice_id: resolved.voice_id, voice_settings: voiceSettings });
    debugSpeakers.push({ speaker, role, voice_id: resolved.voice_id, source_key: resolved.source_key, voice_settings: voiceSettings });
  }

  for (const [speaker, entry] of speakerToPlan.entries()) {
    if (speakerToVoice.has(speaker)) continue;
    const role = typeof entry.role === 'string' && VOICE_ROLE_SET.has(entry.role)
      ? (entry.role as VoiceRole)
      : 'narrator';
    const gender = (typeof entry.gender === 'string' ? entry.gender : 'neutral') as 'male' | 'female' | 'neutral';
    const archetype = typeof entry.archetype === 'string' ? entry.archetype : undefined;
    const texture = typeof entry.texture === 'string' ? entry.texture : undefined;
    const affect = typeof entry.affect === 'string' ? entry.affect : undefined;
    const resolved = resolveVoice({
      lang: args.contentLanguage,
      role,
      gender,
      age: (typeof entry.age === 'string' ? entry.age : 'adult') as 'child' | 'adult',
      archetype,
      texture,
      affect,
      storyId: args.storyId,
      speaker,
      usedVoiceIds,
    });
    usedVoiceIds.add(resolved.voice_id);
    const voiceSettings = voiceSettingsForSegmentedSpeaker(entry, role, args.readAloudStyle);
    speakerToVoice.set(speaker, { voice_id: resolved.voice_id, voice_settings: voiceSettings });
    debugSpeakers.push({ speaker, role, voice_id: resolved.voice_id, source_key: resolved.source_key, voice_settings: voiceSettings });
  }

  for (const line of args.narrationScript) {
    if (!speakerToVoice.has(line.speaker)) {
      return { ok: false, error: `unmapped_speaker:${line.speaker}` };
    }
  }

  const audioAbort = new AbortController();
  let deadlineId: ReturnType<typeof setTimeout> | undefined;
  const deadlinePromise = new Promise<never>((_, reject) => {
    deadlineId = setTimeout(() => {
      audioAbort.abort();
      reject(new Error('segmented_deadline'));
    }, AUDIO_DEADLINE_MS);
  });

  let combined: ArrayBuffer;
  try {
    const synthPromise = generateSegmentedSpeech(
      args.narrationScript as SegmentedScriptLine[],
      (speaker) => speakerToVoice.get(speaker) ?? null,
      {
        signal: audioAbort.signal,
        concurrency: 2,
        pronunciationLocators: args.pronunciationLocators ?? null,
      },
    );
    combined = await Promise.race([synthPromise, deadlinePromise]) as ArrayBuffer;
  } catch (err) {
    if (deadlineId) clearTimeout(deadlineId);
    await mergeStoryGenerationPrompts(supabaseAdmin, args.storyId, {
      audio: {
        ok: false,
        provider: 'elevenlabs',
        mode: 'segmented',
        error: err instanceof Error ? err.message : 'segmented_failed',
        speakers: debugSpeakers,
      },
    });
    return { ok: false, error: err instanceof Error ? err.message : 'segmented_failed' };
  } finally {
    if (deadlineId) clearTimeout(deadlineId);
  }

  const combinedBytes = new Uint8Array(combined);
  const { error: upErr } = await supabaseAdmin.storage
    .from('story-audio')
    .upload(args.finalAudioPath, combinedBytes, { contentType: 'audio/mpeg', upsert: true });
  if (upErr) {
    return { ok: false, error: `upload_failed:${upErr.message}` };
  }

  await supabaseAdmin.storage.from('story-audio').remove([args.partialPath]).catch(() => {});

  const estimatedDurationMs = Math.round((combinedBytes.byteLength / 16000) * 1000);
  const timeline = buildSentenceTimeline(args.storyText, estimatedDurationMs);
  const musicCuePlan = buildMusicCuePlan({
    timeline,
    sceneMoods: args.sceneMoods,
    steadyMidBodyMusic: true,
    motherTrackPack: pickMotherTrackPackForMainPurpose(args.mainPurpose),
  });

  await supabaseAdmin
    .from('stories')
    .update({
      audio_path: args.finalAudioPath,
      audio_timeline: timeline,
      audio_duration_ms: estimatedDurationMs,
    })
    .eq('id', args.storyId);

  await mergeStoryGenerationPrompts(supabaseAdmin, args.storyId, {
    audio: {
      ok: true,
      provider: 'elevenlabs',
      mode: 'segmented',
      model_id: 'eleven_turbo_v2_5',
      speakers: debugSpeakers,
      segments_total: args.narrationScript.length,
      read_aloud_style: args.readAloudStyle,
      music_cue_plan: musicCuePlan,
      pronunciation_locators: args.pronunciationLocators ?? null,
    },
  });

  return {
    ok: true,
    debug: args.debug ? { speakers: debugSpeakers, segments_total: args.narrationScript.length } : undefined,
  };
}

function coerceSceneMoods(raw: unknown): MusicSceneMoodEntry[] | null {
  if (!Array.isArray(raw)) return null;
  const out: MusicSceneMoodEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const sceneId = typeof obj.scene_id === 'number' ? Math.floor(obj.scene_id) : Number.NaN;
    const mood = typeof obj.mood === 'string' ? obj.mood.trim().toLowerCase() : '';
    const intensity = typeof obj.intensity === 'string' ? obj.intensity.trim().toLowerCase() : '';
    const startAnchor = typeof obj.start_anchor_text === 'string' ? obj.start_anchor_text : '';
    const endAnchor = typeof obj.end_anchor_text === 'string' ? obj.end_anchor_text : '';
    const dialogDensity = typeof obj.dialog_density === 'string' ? obj.dialog_density.trim().toLowerCase() : '';
    if (!Number.isFinite(sceneId)) continue;
    if (!['opening', 'calm', 'wonder', 'playful', 'tense_safe', 'chase', 'sad', 'triumphant', 'lullaby'].includes(mood)) continue;
    if (!['low', 'high'].includes(intensity)) continue;
    if (!['none', 'low', 'medium', 'high'].includes(dialogDensity)) continue;
    out.push({
      scene_id: sceneId,
      mood: mood as MusicSceneMoodEntry['mood'],
      intensity: intensity as MusicSceneMoodEntry['intensity'],
      start_anchor_text: startAnchor,
      end_anchor_text: endAnchor,
      dialog_density: dialogDensity as MusicSceneMoodEntry['dialog_density'],
    });
  }
  return out.length ? out : null;
}
