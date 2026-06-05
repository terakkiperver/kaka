/**
 * ElevenLabs TTS helper (Eleven Turbo v2.5).
 *
 * Same chunking as openai-tts `splitTextIntoChunks`; ArrayBuffer return for generate-audio.
 */

import { splitTextIntoChunks } from './openai-tts.ts';

const ELEVENLABS_API_BASE = 'https://api.elevenlabs.io';

/**
 * Turbo v2.5 supports 40,000 chars per request.
 * ~3,300 tokens @ ~3 chars/token keeps a healthy margin and means most
 * stories (medium ≈ 800 words ≈ 4,500 chars) fit in a single call.
 */
export const ELEVENLABS_MAX_TOKENS_PER_CHUNK = 3300;

const ELEVENLABS_FETCH_TIMEOUT_MS = Number(
  Deno.env.get('ELEVENLABS_FETCH_TIMEOUT_MS') ?? '90000',
);

const DEFAULT_MODEL_ID = 'eleven_turbo_v2_5';
const DEFAULT_OUTPUT_FORMAT = 'mp3_44100_128';
const FALLBACK_VOICE_ID = '21m00Tcm4TlvDq8ikWAM'; // Rachel

function getElevenLabsApiKey(): string {
  const key = Deno.env.get('ELEVENLABS_API_KEY');
  if (!key) throw new Error('ELEVENLABS_API_KEY not set');
  return key;
}

export function getDefaultVoiceId(): string {
  return Deno.env.get('ELEVENLABS_DEFAULT_VOICE_ID') || FALLBACK_VOICE_ID;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const timeoutController = new AbortController();
  const id = setTimeout(() => timeoutController.abort(), timeoutMs);
  const outer = init.signal;
  const { signal: _s, ...rest } = init;
  let signal: AbortSignal = timeoutController.signal;
  if (outer && typeof AbortSignal.any === 'function') {
    signal = AbortSignal.any([outer, timeoutController.signal]);
  }
  return fetch(url, { ...rest, signal }).finally(() => clearTimeout(id));
}

export interface ElevenLabsVoiceSettings {
  stability?: number;
  similarity_boost?: number;
  style?: number;
  speed?: number;
  use_speaker_boost?: boolean;
}

export interface PronunciationDictionaryLocator {
  pronunciation_dictionary_id: string;
  version_id: string;
}

export async function generateSpeechViaElevenLabs(
  text: string,
  voiceId: string,
  modelId: string = DEFAULT_MODEL_ID,
  outputFormat: string = DEFAULT_OUTPUT_FORMAT,
  signal?: AbortSignal,
  voiceSettings?: ElevenLabsVoiceSettings,
  pronunciationLocators?: PronunciationDictionaryLocator[] | null,
): Promise<ArrayBuffer> {
  const apiKey = getElevenLabsApiKey();

  const url =
    `${ELEVENLABS_API_BASE}/v1/text-to-speech/${encodeURIComponent(voiceId)}` +
    `?output_format=${encodeURIComponent(outputFormat)}`;

  const payload: Record<string, unknown> = {
    text,
    model_id: modelId,
  };
  if (voiceSettings && Object.keys(voiceSettings).length > 0) {
    payload.voice_settings = voiceSettings;
  }
  if (pronunciationLocators && pronunciationLocators.length > 0) {
    payload.pronunciation_dictionary_locators = pronunciationLocators;
  }
  const body = JSON.stringify(payload);

  let lastBody = '';
  for (let attempt = 0; attempt < 3; attempt++) {
    if (signal?.aborted) {
      throw new Error('ElevenLabs TTS aborted');
    }
    const res = await fetchWithTimeout(
      url,
      {
        method: 'POST',
        headers: {
          'xi-api-key': apiKey,
          'Content-Type': 'application/json',
          Accept: 'audio/mpeg, */*',
        },
        body,
        signal,
      },
      ELEVENLABS_FETCH_TIMEOUT_MS,
    );

    const buf = await res.arrayBuffer();

    if (res.ok) {
      return buf;
    }

    lastBody = new TextDecoder().decode(buf.slice(0, 8000));
    if (res.status >= 500 && attempt < 2) {
      await sleep(2500 * (attempt + 1));
      continue;
    }

    throw new Error(`ElevenLabs TTS error ${res.status}: ${lastBody}`);
  }

  throw new Error(`ElevenLabs TTS error: ${lastBody}`);
}

/** Splits story text into chunks sized for ElevenLabs Turbo v2.5. */
export function getElevenLabsNarrationChunks(storyText: string): string[] {
  return splitTextIntoChunks(storyText, ELEVENLABS_MAX_TOKENS_PER_CHUNK);
}

// ── Segmented (multi-voice) synthesis (Phase 4) ──────────────────────────

export interface SegmentedScriptLine {
  speaker: string;
  text: string;
}

export interface SegmentedVoicePlanEntry {
  voice_id: string;
  voice_settings?: ElevenLabsVoiceSettings;
}

export interface SegmentedSynthesisOptions {
  modelId?: string;
  outputFormat?: string;
  signal?: AbortSignal;
  /** Concurrency cap for parallel TTS calls. Default 1 (serial). */
  concurrency?: number;
  /** ElevenLabs pronunciation dictionary locators applied to every segment. */
  pronunciationLocators?: PronunciationDictionaryLocator[] | null;
}

/**
 * Synthesizes a list of (speaker, text) lines, each rendered with the
 * voice resolved via `resolver(speaker)`. Returns a single concatenated
 * MP3 ArrayBuffer (byte-concat of MP3 frames; supported by most players
 * for ElevenLabs 44.1 kHz 128 kbps output).
 */
export async function generateSegmentedSpeech(
  script: SegmentedScriptLine[],
  resolver: (speaker: string) => SegmentedVoicePlanEntry | null,
  opts: SegmentedSynthesisOptions = {},
): Promise<ArrayBuffer> {
  const concurrency = Math.max(1, Math.min(opts.concurrency ?? 1, 4));

  const tasks = script.map((line, idx) => async (): Promise<{ idx: number; buf: ArrayBuffer }> => {
    if (opts.signal?.aborted) throw new Error('Segmented TTS aborted');
    const resolved = resolver(line.speaker);
    if (!resolved) {
      throw new Error(`No voice resolved for speaker "${line.speaker}"`);
    }
    const buf = await generateSpeechViaElevenLabs(
      line.text,
      resolved.voice_id,
      opts.modelId,
      opts.outputFormat,
      opts.signal,
      resolved.voice_settings,
      opts.pronunciationLocators ?? null,
    );
    return { idx, buf };
  });

  const results: Array<{ idx: number; buf: ArrayBuffer }> = [];
  let cursor = 0;
  while (cursor < tasks.length) {
    const slice = tasks.slice(cursor, cursor + concurrency);
    const settled = await Promise.all(slice.map((t) => t()));
    results.push(...settled);
    cursor += slice.length;
  }
  results.sort((a, b) => a.idx - b.idx);

  let total = 0;
  for (const r of results) total += r.buf.byteLength;
  const combined = new Uint8Array(total);
  let offset = 0;
  for (const r of results) {
    combined.set(new Uint8Array(r.buf), offset);
    offset += r.buf.byteLength;
  }
  return combined.buffer;
}
