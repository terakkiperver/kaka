/**
 * Client for the `stream-tts-low` Supabase Edge WebSocket TTS proxy.
 *
 * - Connects with `?token=<access_token>` query (RN WebSocket cannot set headers).
 * - Sends a single `start` message; receives JSON control frames + binary MP3 chunks.
 * - Flushes partial MP3 to cache during the stream so the reader can start playback early.
 * - On `archived`, resolves with storage metadata (final cache write in background).
 */

import * as FileSystem from 'expo-file-system/legacy';

import { environment } from '../config/environment';
import { supabase } from '../config/supabase';
import { markPhaseEnd, markPhaseStart } from '../utils/storyProductionTimings';

/** ~128 kbps MP3 heuristic (matches `generate-audio-low` byte-rate estimate). */
export const GROK_STREAM_BYTES_PER_SECOND = 16_000;
/** TTS length tiers for one-shot preview buffer (chars). */
export const GROK_STREAM_SHORT_STORY_MAX_TTS_CHARS = 4_500;
export const GROK_STREAM_MEDIUM_STORY_MAX_TTS_CHARS = 9_000;
/** Longer preview tiers so WS/fallback can finish before the snapshot ends. */
export const GROK_STREAM_PREVIEW_SECONDS_SHORT = 60;
export const GROK_STREAM_PREVIEW_SECONDS_MEDIUM = 90;
export const GROK_STREAM_PREVIEW_SECONDS_LONG = 120;
/** Max seconds of MP3 to buffer before first playback (UX cap; full tier may be longer). */
export const GROK_STREAM_PLAY_START_MAX_SECONDS = 30;

export interface GrokTtsStreamProgress {
  bytesReceived: number;
  firstChunkAt?: number;
  ready?: boolean;
  cachedFileUri?: string | null;
  canPlay?: boolean;
  ttsInputChars?: number;
  previewEligible?: boolean;
  /** Seconds of audio to buffer before preview playback for this story tier. */
  previewBufferSeconds?: number;
  /** Seconds of audio buffered before first play (≤ preview tier; capped for UX). */
  playStartBufferSeconds?: number;
  /** xAI finished streaming; full MP3 flushed to `cachedFileUri` (reload playback). */
  fullStreamCached?: boolean;
}

/** Preview buffer duration from TTS size: short 30s, medium 45s, long 60s. */
export function grokStreamPreviewSeconds(ttsInputChars?: number): number | null {
  if (ttsInputChars == null) return null;
  if (ttsInputChars <= GROK_STREAM_SHORT_STORY_MAX_TTS_CHARS) {
    return GROK_STREAM_PREVIEW_SECONDS_SHORT;
  }
  if (ttsInputChars <= GROK_STREAM_MEDIUM_STORY_MAX_TTS_CHARS) {
    return GROK_STREAM_PREVIEW_SECONDS_MEDIUM;
  }
  return GROK_STREAM_PREVIEW_SECONDS_LONG;
}

/** Bytes to buffer before preview play; `null` if TTS length unknown yet. */
export function grokStreamPreviewThresholdBytes(ttsInputChars?: number): number | null {
  const seconds = grokStreamPreviewSeconds(ttsInputChars);
  if (seconds == null) return null;
  return seconds * GROK_STREAM_BYTES_PER_SECOND;
}

/** Bytes required before first playback — capped so the reader does not wait for the full tier. */
export function grokStreamPlayStartThresholdBytes(ttsInputChars?: number): number {
  const tierBytes = grokStreamPreviewThresholdBytes(ttsInputChars);
  const capBytes = GROK_STREAM_PLAY_START_MAX_SECONDS * GROK_STREAM_BYTES_PER_SECOND;
  if (tierBytes == null) return capBytes;
  return Math.min(tierBytes, capBytes);
}

export function grokStreamPlayStartSeconds(ttsInputChars?: number): number {
  return Math.ceil(
    grokStreamPlayStartThresholdBytes(ttsInputChars) / GROK_STREAM_BYTES_PER_SECOND,
  );
}

export interface GrokTtsStreamResult {
  audioPath: string;
  audioDurationMs: number | null;
  mediaStatus: string;
  cachedFileUri: string | null;
  bytesTotal: number;
}

export interface GrokTtsStreamHandle {
  result: Promise<GrokTtsStreamResult>;
  cancel: () => void;
}

export interface GrokTtsStreamOptions {
  storyId: string;
  cacheLocally?: boolean;
  xaiVoiceId?: string | null;
  onProgress?: (info: GrokTtsStreamProgress) => void;
}

interface ServerMessage {
  type: 'ready' | 'audio.done' | 'archived' | 'error';
  story_id?: string;
  voice_id?: string;
  language?: string;
  output_format?: { codec: string; sample_rate: number; bit_rate: number };
  grok_markup_source?: 'story_text_tts' | 'story_text';
  tts_input_chars?: number;
  bytes_total?: number;
  trace_id?: string | null;
  audio_path?: string;
  audio_duration_ms?: number | null;
  media_status?: string;
  already_archived?: boolean;
  code?: string;
  message?: string;
}

const ACTIVE_STREAMS = new Map<string, GrokTtsStreamHandle>();
const STREAM_PROGRESS = new Map<
  string,
  { listeners: Set<(p: GrokTtsStreamProgress) => void>; latest: GrokTtsStreamProgress | null }
>();

function cacheUriFor(storyId: string): string {
  return `${FileSystem.cacheDirectory ?? ''}grok-stream-${storyId}.mp3`;
}

function mergeChunks(chunks: Uint8Array[]): Uint8Array {
  let total = 0;
  for (const c of chunks) total += c.byteLength;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + CHUNK)));
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const g = globalThis as any;
  return typeof g.btoa === 'function' ? g.btoa(binary) : Buffer.from(binary, 'binary').toString('base64');
}

function isSuccessfulArchiveClose(code: number, reason: string): boolean {
  return code === 1000 && reason.includes('archived');
}

function emitStreamProgress(storyId: string, patch: GrokTtsStreamProgress, onProgress?: (p: GrokTtsStreamProgress) => void): void {
  let entry = STREAM_PROGRESS.get(storyId);
  if (!entry) {
    entry = { listeners: new Set(), latest: null };
    STREAM_PROGRESS.set(storyId, entry);
  }
  const merged: GrokTtsStreamProgress = { ...(entry.latest ?? {}), ...patch };
  // Do not re-fire preview playback on every byte progress tick.
  if (!('canPlay' in patch) && 'bytesReceived' in patch) {
    delete merged.canPlay;
  }
  entry.latest = merged;
  onProgress?.(merged);
  for (const listener of entry.listeners) {
    listener(merged);
  }
}

function clearStreamProgress(storyId: string): void {
  STREAM_PROGRESS.delete(storyId);
}

/** Subscribe to in-flight stream progress (e.g. reader attaching to generating-screen stream). */
export function subscribeGrokTtsStreamProgress(
  storyId: string,
  listener: (info: GrokTtsStreamProgress) => void,
): () => void {
  let entry = STREAM_PROGRESS.get(storyId);
  if (!entry) {
    entry = { listeners: new Set(), latest: null };
    STREAM_PROGRESS.set(storyId, entry);
  }
  entry.listeners.add(listener);
  if (entry.latest) listener(entry.latest);
  return () => {
    const current = STREAM_PROGRESS.get(storyId);
    if (!current) return;
    current.listeners.delete(listener);
    if (current.listeners.size === 0 && !ACTIVE_STREAMS.has(storyId)) {
      STREAM_PROGRESS.delete(storyId);
    }
  };
}

export function startGrokTtsStream(opts: GrokTtsStreamOptions): GrokTtsStreamHandle {
  const cacheLocally = opts.cacheLocally ?? true;
  const storyId = opts.storyId;
  markPhaseStart(storyId, 'stream_preview');
  markPhaseStart(storyId, 'stream_full');
  markPhaseStart(storyId, 'full_audio');
  let cancelled = false;
  let ws: WebSocket | null = null;
  let firstChunkAt: number | undefined;
  let bytesReceived = 0;
  let flushInFlight = false;
  let partialCachePath: string | null = null;
  let previewThresholdBytes: number | null = null;
  let playStartThresholdBytes: number = GROK_STREAM_PLAY_START_MAX_SECONDS * GROK_STREAM_BYTES_PER_SECOND;
  let ttsInputChars: number | undefined;
  /** After preview file is written we never rewrite it (avoids expo-av reload glitches). */
  let previewSnapshotCommitted = false;
  let streamAudioDone = false;
  let fullCacheWriteInFlight = false;
  let progressiveFullCacheNotified = false;

  const chunks: Uint8Array[] = [];
  let settled = false;

  const notify = (patch: GrokTtsStreamProgress) => {
    emitStreamProgress(storyId, patch, opts.onProgress);
  };

  const writeCacheSnapshot = (markCanPlay: boolean) => {
    if (!cacheLocally || chunks.length === 0 || flushInFlight) return;
    flushInFlight = true;
    partialCachePath = cacheUriFor(storyId);
    const merged = mergeChunks(chunks);
    const path = partialCachePath;
    void FileSystem.writeAsStringAsync(path, bytesToBase64(merged), { encoding: 'base64' })
      .then(() => {
        if (markCanPlay) {
          markPhaseEnd(storyId, 'stream_preview', { bytesReceived });
          // #region agent log
          if (__DEV__) console.log('[DBG-73127b]', JSON.stringify({runId:'post-fix',hypothesisId:'H3',location:'grokStream:canPlay',storyId,bytesReceived,playStartThresholdBytes}));
          // #endregion
        }
        notify({
          bytesReceived,
          firstChunkAt,
          cachedFileUri: path,
          ttsInputChars,
          previewEligible: previewThresholdBytes != null,
          previewBufferSeconds: grokStreamPreviewSeconds(ttsInputChars) ?? undefined,
          playStartBufferSeconds: grokStreamPlayStartSeconds(ttsInputChars),
          ...(markCanPlay ? { canPlay: true } : {}),
        });
      })
      .catch(() => {})
      .finally(() => {
        flushInFlight = false;
      });
  };

  /** One-time preview snapshot; play starts after the capped play-start threshold. */
  const maybeCommitPreviewSnapshot = () => {
    if (previewSnapshotCommitted || previewThresholdBytes == null) return;
    if (bytesReceived < playStartThresholdBytes) return;
    previewSnapshotCommitted = true;
    writeCacheSnapshot(true);
  };

  /** Flush growing WS buffer once mid-stream (reader reloads playback a single time). */
  const maybeProgressiveFullCache = () => {
    if (!previewSnapshotCommitted || progressiveFullCacheNotified || settled) return;
    if (previewThresholdBytes == null) return;
    if (bytesReceived < Math.floor(previewThresholdBytes * 1.15)) return;
    progressiveFullCacheNotified = true;
    void writeFullCacheSnapshot().then((path) => {
      if (!path || settled) return;
      notifyFullStreamCached(path, bytesReceived);
    });
  };

  const estimateDurationMs = (totalBytes: number): number =>
    Math.round((totalBytes / GROK_STREAM_BYTES_PER_SECOND) * 1000);

  /** Write the complete streamed MP3 to disk (overwrites preview snapshot). */
  const writeFullCacheSnapshot = (): Promise<string | null> => {
    if (!cacheLocally || chunks.length === 0 || fullCacheWriteInFlight) {
      return Promise.resolve(partialCachePath);
    }
    fullCacheWriteInFlight = true;
    const path = cacheUriFor(storyId);
    const merged = mergeChunks(chunks);
    return FileSystem.writeAsStringAsync(path, bytesToBase64(merged), { encoding: 'base64' })
      .then(() => {
        partialCachePath = path;
        return path;
      })
      .catch(() => null)
      .finally(() => {
        fullCacheWriteInFlight = false;
      });
  };

  const notifyFullStreamCached = (path: string, totalBytes: number) => {
    markPhaseEnd(storyId, 'stream_full', { bytesTotal: totalBytes });
    notify({
      bytesReceived: totalBytes,
      cachedFileUri: path,
      ttsInputChars,
      previewEligible: previewThresholdBytes != null,
      previewBufferSeconds: grokStreamPreviewSeconds(ttsInputChars) ?? undefined,
      fullStreamCached: true,
    });
  };

  const result = new Promise<GrokTtsStreamResult>(async (resolve, reject) => {
    let connectTimeout: ReturnType<typeof setTimeout> | undefined;
    const clearConnectTimeout = () => {
      if (connectTimeout != null) {
        clearTimeout(connectTimeout);
        connectTimeout = undefined;
      }
    };

    const safeResolve = (value: GrokTtsStreamResult) => {
      if (settled) return;
      settled = true;
      clearConnectTimeout();
      resolve(value);
    };
    const safeReject = (err: { code: string; message: string }) => {
      if (settled) return;
      settled = true;
      clearConnectTimeout();
      reject(err);
    };

    const tryFinalizeStreamLocally = async (
      closeCode: number,
      closeReason: string,
    ): Promise<boolean> => {
      const threshold = previewThresholdBytes ?? 480_000;
      const looksComplete =
        streamAudioDone || bytesReceived > Math.floor(threshold * 1.25);
      if (!looksComplete) return false;
      const path = await writeFullCacheSnapshot();
      if (!path) return false;
      notifyFullStreamCached(path, bytesReceived);
      safeResolve({
        audioPath: '',
        audioDurationMs: estimateDurationMs(bytesReceived),
        mediaStatus: 'processing',
        cachedFileUri: path,
        bytesTotal: bytesReceived,
      });
      return true;
    };

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) {
        safeReject({ code: 'no_session', message: 'No active Supabase session.' });
        return;
      }

      const wsUrl =
        `${environment.supabase.url.replace(/^http/, 'ws').replace(/\/+$/, '')}` +
        `/functions/v1/stream-tts-low?token=${encodeURIComponent(token)}` +
        `&apikey=${encodeURIComponent(environment.supabase.anonKey)}`;

      ws = new WebSocket(wsUrl);
      ws.binaryType = 'arraybuffer';

      connectTimeout = setTimeout(() => {
        if (settled || cancelled || ttsInputChars != null || bytesReceived > 0) return;
        // #region agent log
        if (__DEV__) console.log('[DBG-73127b]', JSON.stringify({runId:'post-fix',hypothesisId:'H9',location:'grokStream:connectTimeout',storyId}));
        // #endregion
        safeReject({ code: 'ws_connect_timeout', message: 'WebSocket TTS did not become ready in time.' });
        try { ws?.close(1000, 'connect_timeout'); } catch { /* noop */ }
      }, 25_000);

      ws.onopen = () => {
        if (cancelled || !ws) return;
        // #region agent log
        if (__DEV__) console.log('[DBG-73127b]', JSON.stringify({runId:'post-fix',hypothesisId:'H9',location:'grokStream:open',storyId}));
        // #endregion
        ws.send(JSON.stringify({
          type: 'start',
          story_id: storyId,
          ...(opts.xaiVoiceId ? { xai_voice_id: opts.xaiVoiceId } : {}),
        }));
      };

      ws.onmessage = (ev) => {
        if (cancelled || settled) return;

        if (typeof ev.data !== 'string') {
          clearConnectTimeout();
          if (!firstChunkAt) firstChunkAt = Date.now();
          const buf = ev.data instanceof ArrayBuffer ? ev.data : null;
          if (!buf) return;
          chunks.push(new Uint8Array(buf));
          bytesReceived += buf.byteLength;
          notify({
            bytesReceived,
            firstChunkAt,
            previewEligible: previewThresholdBytes != null,
            playStartBufferSeconds: grokStreamPlayStartSeconds(ttsInputChars),
          });
          maybeCommitPreviewSnapshot();
          maybeProgressiveFullCache();
          return;
        }

        let msg: ServerMessage;
        try {
          msg = JSON.parse(ev.data) as ServerMessage;
        } catch {
          return;
        }
        switch (msg.type) {
          case 'ready': {
            clearConnectTimeout();
            ttsInputChars = msg.tts_input_chars;
            previewThresholdBytes = grokStreamPreviewThresholdBytes(ttsInputChars);
            playStartThresholdBytes = grokStreamPlayStartThresholdBytes(ttsInputChars);
            notify({
              bytesReceived,
              ready: true,
              ttsInputChars: msg.tts_input_chars,
              previewEligible: previewThresholdBytes != null,
              previewBufferSeconds: grokStreamPreviewSeconds(ttsInputChars) ?? undefined,
              playStartBufferSeconds: grokStreamPlayStartSeconds(ttsInputChars),
            });
            // #region agent log
            if (__DEV__) console.log('[DBG-73127b]', JSON.stringify({runId:'post-fix',hypothesisId:'H3',location:'grokStream:ready',storyId,ttsInputChars,playStartThresholdBytes,previewThresholdBytes}));
            // #endregion
            return;
          }
          case 'audio.done': {
            streamAudioDone = true;
            const doneBytes = msg.bytes_total ?? bytesReceived;
            void writeFullCacheSnapshot().then((path) => {
              if (!path || cancelled || settled) return;
              notifyFullStreamCached(path, doneBytes);
            });
            return;
          }
          case 'archived': {
            const localCachePath =
              cacheLocally && chunks.length > 0 ? cacheUriFor(storyId) : partialCachePath;
            const merged =
              localCachePath && chunks.length > 0 ? mergeChunks(chunks) : null;
            const finalizeArchive = async () => {
              if (localCachePath && merged && merged.byteLength > 0) {
                await FileSystem.writeAsStringAsync(localCachePath, bytesToBase64(merged), {
                  encoding: 'base64',
                }).catch(() => {});
                notify({
                  bytesReceived,
                  cachedFileUri: localCachePath,
                  ttsInputChars,
                  previewEligible: previewThresholdBytes != null,
                });
              }
              markPhaseEnd(storyId, 'stream_full', {
                bytesTotal: msg.bytes_total ?? bytesReceived,
              });
              const archivedBytes = msg.bytes_total ?? bytesReceived;
              safeResolve({
                audioPath: msg.audio_path ?? '',
                audioDurationMs: msg.audio_duration_ms ?? null,
                mediaStatus: msg.media_status ?? 'partial',
                cachedFileUri: localCachePath,
                bytesTotal: msg.bytes_total ?? bytesReceived,
              });
              try { ws?.close(1000, 'archived_ack'); } catch { /* noop */ }
            };
            void finalizeArchive();
            return;
          }
          case 'error':
            safeReject({ code: msg.code ?? 'stream_error', message: msg.message ?? 'Streaming TTS error.' });
            try { ws?.close(1011, msg.code ?? 'error'); } catch { /* noop */ }
            return;
          default:
            return;
        }
      };

      ws.onerror = () => {
        clearConnectTimeout();
        // #region agent log
        if (__DEV__) console.log('[DBG-73127b]', JSON.stringify({runId:'post-fix',hypothesisId:'H9',location:'grokStream:error',storyId}));
        // #endregion
        safeReject({ code: 'ws_transport_error', message: 'WebSocket transport error.' });
      };
      ws.onclose = (ev) => {
        if (cancelled || settled) return;
        const reason = typeof ev.reason === 'string' ? ev.reason : '';
        if (isSuccessfulArchiveClose(ev.code, reason)) return;
        void tryFinalizeStreamLocally(ev.code, reason).then((finalized) => {
          if (cancelled || settled || finalized) return;
          safeReject({
            code: 'ws_closed_early',
            message: `WebSocket closed before archived (code=${ev.code}).`,
          });
        });
      };
    } catch (err) {
      safeReject({
        code: 'stream_open_failed',
        message: err instanceof Error ? err.message : 'Failed to open WebSocket.',
      });
    }
  });

  return {
    result,
    cancel: () => {
      cancelled = true;
      try { ws?.send(JSON.stringify({ type: 'cancel' })); } catch { /* noop */ }
      try { ws?.close(1000, 'cancelled'); } catch { /* noop */ }
    },
  };
}

export function getActiveGrokTtsStream(storyId: string): GrokTtsStreamHandle | undefined {
  return ACTIVE_STREAMS.get(storyId);
}

/** Stop WS TTS for a story (e.g. when leaving StoryReader). */
export function cancelActiveGrokTtsStream(storyId: string): void {
  ACTIVE_STREAMS.get(storyId)?.cancel();
}

export function ensureGrokTtsStream(opts: GrokTtsStreamOptions): GrokTtsStreamHandle {
  const existing = ACTIVE_STREAMS.get(opts.storyId);
  if (existing) return existing;

  const handle = startGrokTtsStream(opts);
  ACTIVE_STREAMS.set(opts.storyId, handle);
  handle.result.finally(() => {
    if (ACTIVE_STREAMS.get(opts.storyId) === handle) {
      ACTIVE_STREAMS.delete(opts.storyId);
    }
    clearStreamProgress(opts.storyId);
  });
  return handle;
}

export async function invokeGenerateAudioLowFallback(storyId: string): Promise<{ ok: boolean; error?: string }> {
  markPhaseStart(storyId, 'full_audio');
  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData.session?.access_token;
  if (!token) return { ok: false, error: 'no_session' };

  const url = `${environment.supabase.url.replace(/\/+$/, '')}/functions/v1/generate-audio-low`;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        apikey: environment.supabase.anonKey,
      },
      body: JSON.stringify({ story_id: storyId, audio_chunk_index: 0 }),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      return { ok: false, error: `${res.status}: ${text.slice(0, 200)}` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}
