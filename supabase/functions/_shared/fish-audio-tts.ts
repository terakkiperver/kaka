/**
 * Fish Audio OpenAPI: POST https://api.fish.audio/v1/tts (model s2-pro) and POST /model (voice create).
 * Notes from docs review:
 * - Public OpenAPI schema does not expose a separate "analyse" endpoint.
 * - `/model` supports `voices` and optional `texts`; omitting `texts` lets Fish run ASR.
 * - We keep TTS defaults conservative unless preview quality issues are observed.
 * @see https://docs.fish.audio/api-reference/endpoint/openapi-v1/text-to-speech
 */

const FISH_API_BASE = 'https://api.fish.audio';
export const FISH_TTS_MODEL = 's2-pro' as const;

/** Fish `prosody` object for `POST /v1/tts` (S2-Pro). */
export interface FishProsodySettings {
  speed: number;
  volume: number;
  normalize_loudness: boolean;
}

export interface ResolvedFishTtsRequestBody {
  chunk_length: number;
  normalize: boolean;
  format: 'mp3';
  sample_rate: number | null;
  mp3_bitrate: 64 | 128 | 192;
  latency: 'low' | 'normal' | 'balanced';
  condition_on_previous_chunks: boolean;
  /** Sampling / prosody (Fish OpenAPI). */
  temperature: number;
  top_p: number;
  prosody: FishProsodySettings;
  min_chunk_length?: number;
  early_stop_threshold?: number;
}

function parseBoolEnv(raw: string | undefined, defaultValue: boolean): boolean {
  if (raw == null || raw === '') return defaultValue;
  const lower = raw.trim().toLowerCase();
  if (lower === 'false' || lower === '0' || lower === 'no') return false;
  if (lower === 'true' || lower === '1' || lower === 'yes') return true;
  return defaultValue;
}

function clampInt(n: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(n)));
}

/** Parse optional env float; clamp to [min, max]; invalid → defaultValue. */
function resolveFloatEnv(key: string, min: number, max: number, defaultValue: number): number {
  const raw = Deno.env.get(key);
  if (raw == null || raw === '') return defaultValue;
  const n = Number(raw);
  if (!Number.isFinite(n)) return defaultValue;
  return Math.max(min, Math.min(max, n));
}

/** Server-side max characters per HTTP TTS request (multi-request concat). Not Fish `chunk_length`. */
export function resolveFishTtsMaxRequestChars(): number {
  const raw = Deno.env.get('FISH_TTS_MAX_REQUEST_CHARS');
  if (raw == null || raw === '') return 6000;
  const n = Number(raw);
  if (!Number.isFinite(n)) return 6000;
  return Math.max(2000, Math.min(Math.floor(n), 12_000));
}

export function resolveFishTtsOptions(): ResolvedFishTtsRequestBody {
  const chunkRaw = Deno.env.get('FISH_TTS_CHUNK_LENGTH');
  const chunkParsed = chunkRaw != null && chunkRaw !== '' ? Number(chunkRaw) : 200;
  const chunk_length = clampInt(chunkParsed, 100, 300, 200);

  const latencyRaw = (Deno.env.get('FISH_TTS_LATENCY') ?? 'normal').trim().toLowerCase();
  const latency: 'low' | 'normal' | 'balanced' =
    latencyRaw === 'balanced' || latencyRaw === 'low' ? (latencyRaw as 'low' | 'balanced') : 'normal';

  const brRaw = Number(Deno.env.get('FISH_TTS_MP3_BITRATE') ?? '128');
  const mp3_bitrate: 64 | 128 | 192 =
    brRaw === 64 || brRaw === 192 ? (brRaw as 64 | 192) : 128;

  const normalize = parseBoolEnv(Deno.env.get('FISH_TTS_NORMALIZE'), true);
  const condition_on_previous_chunks = parseBoolEnv(
    Deno.env.get('FISH_TTS_CONDITION_ON_PREVIOUS_CHUNKS'),
    true,
  );

  const minRaw = Deno.env.get('FISH_TTS_MIN_CHUNK_LENGTH');
  let min_chunk_length: number | undefined;
  if (minRaw != null && minRaw !== '') {
    const m = Number(minRaw);
    if (Number.isFinite(m)) min_chunk_length = clampInt(m, 0, 100, 50);
  }

  const earlyRaw = Deno.env.get('FISH_TTS_EARLY_STOP_THRESHOLD');
  let early_stop_threshold: number | undefined;
  if (earlyRaw != null && earlyRaw !== '') {
    const e = Number(earlyRaw);
    if (Number.isFinite(e)) early_stop_threshold = Math.max(0, Math.min(1, e));
  }

  const srRaw = Deno.env.get('FISH_TTS_SAMPLE_RATE');
  let sample_rate: number | null = null;
  if (srRaw != null && srRaw !== '') {
    const sr = Number(srRaw);
    if (Number.isFinite(sr)) sample_rate = sr;
  }

  const temperature = resolveFloatEnv('FISH_TTS_TEMPERATURE', 0, 1, 0.8);
  const top_p = resolveFloatEnv('FISH_TTS_TOP_P', 0, 1, 0.7);
  const prosody: FishProsodySettings = {
    speed: resolveFloatEnv('FISH_TTS_PROSODY_SPEED', 0.5, 2.0, 0.85),
    volume: resolveFloatEnv('FISH_TTS_PROSODY_VOLUME', -96, 12, 0),
    normalize_loudness: parseBoolEnv(Deno.env.get('FISH_TTS_PROSODY_NORMALIZE_LOUDNESS'), true),
  };

  return {
    chunk_length,
    normalize,
    format: 'mp3',
    sample_rate,
    mp3_bitrate,
    latency,
    condition_on_previous_chunks,
    temperature,
    top_p,
    prosody,
    ...(min_chunk_length !== undefined ? { min_chunk_length } : {}),
    ...(early_stop_threshold !== undefined ? { early_stop_threshold } : {}),
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Synthesize speech with Fish S2-Pro. Returns raw MP3 bytes.
 */
export async function fishTtsSynthesizeMp3(text: string, referenceId: string): Promise<ArrayBuffer> {
  const apiKey = Deno.env.get('FISH_AUDIO_API_KEY')?.trim();
  if (!apiKey) throw new Error('FISH_AUDIO_API_KEY not set');

  const t = text.trim();
  if (!t) throw new Error('Fish TTS: empty text');
  if (!referenceId.trim()) throw new Error('Fish TTS: missing reference_id');

  const opts = resolveFishTtsOptions();
  const body: Record<string, unknown> = {
    text: t,
    reference_id: referenceId.trim(),
    temperature: opts.temperature,
    top_p: opts.top_p,
    prosody: opts.prosody,
    chunk_length: opts.chunk_length,
    normalize: opts.normalize,
    format: opts.format,
    mp3_bitrate: opts.mp3_bitrate,
    latency: opts.latency,
    condition_on_previous_chunks: opts.condition_on_previous_chunks,
  };
  if (opts.sample_rate != null) body.sample_rate = opts.sample_rate;
  if (opts.min_chunk_length !== undefined) body.min_chunk_length = opts.min_chunk_length;
  if (opts.early_stop_threshold !== undefined) body.early_stop_threshold = opts.early_stop_threshold;

  const maxRetries = 3;
  let lastErr = '';

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    const res = await fetch(`${FISH_API_BASE}/v1/tts`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        model: FISH_TTS_MODEL,
      },
      body: JSON.stringify(body),
    });

    if (res.ok) {
      return res.arrayBuffer();
    }

    lastErr = await res.text();
    if ([429, 500, 503].includes(res.status) && attempt < maxRetries - 1) {
      await sleep(2 ** attempt * 1000);
      continue;
    }
    throw new Error(`Fish TTS error ${res.status}: ${lastErr}`);
  }

  throw new Error(`Fish TTS error after retries: ${lastErr}`);
}

function decodeBase64ToBytes(b64: string): Uint8Array {
  const clean = b64.replace(/\s/g, '');
  const bin = atob(clean);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

export interface FishCreateModelParams {
  /** Raw audio bytes (e.g. M4A from mobile recording). */
  voiceBytes: Uint8Array;
  /** Filename hint for multipart (e.g. voice.m4a). */
  filename: string;
  /** MIME type for the voice part. */
  mimeType: string;
  title: string;
  /** Exact transcript of the reference clip (improves clone quality); omit for Fish ASR path. */
  transcriptText?: string;
  visibility?: 'public' | 'unlist' | 'private';
}

/**
 * POST /model — instant TTS model (`train_mode: fast`). Returns Fish `_id` for `reference_id` in TTS.
 */
export async function fishCreateVoiceModel(params: FishCreateModelParams): Promise<string> {
  const apiKey = Deno.env.get('FISH_AUDIO_API_KEY')?.trim();
  if (!apiKey) throw new Error('FISH_AUDIO_API_KEY not set');

  const form = new FormData();
  form.append('type', 'tts');
  form.append('title', params.title.slice(0, 200));
  form.append('train_mode', 'fast');
  form.append('visibility', params.visibility ?? 'private');
  form.append('enhance_audio_quality', 'true');
  form.append('generate_sample', 'false');

  const blob = new Blob([params.voiceBytes], { type: params.mimeType || 'application/octet-stream' });
  form.append('voices', blob, params.filename || 'voice.m4a');
  if (params.transcriptText && params.transcriptText.trim()) {
    form.append('texts', params.transcriptText.trim());
  }

  const res = await fetch(`${FISH_API_BASE}/model`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    body: form,
  });

  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Fish create model ${res.status}: ${text}`);
  }

  let data: { _id?: string };
  try {
    data = JSON.parse(text) as { _id?: string };
  } catch {
    throw new Error(`Fish create model: invalid JSON: ${text.slice(0, 200)}`);
  }
  const id = typeof data._id === 'string' ? data._id.trim() : '';
  if (!id) throw new Error('Fish create model: missing _id in response');
  return id;
}

/** Decode base64 reference clip and create Fish model (used by `clone-voice`). */
export async function fishCreateVoiceModelFromBase64(
  referenceAudioBase64: string,
  title: string,
  transcriptText?: string,
  filename = 'voice.m4a',
  mimeType = 'audio/mp4',
): Promise<string> {
  const bytes = decodeBase64ToBytes(referenceAudioBase64);
  return fishCreateVoiceModel({
    voiceBytes: bytes,
    filename,
    mimeType,
    title,
    transcriptText,
    visibility: 'private',
  });
}
