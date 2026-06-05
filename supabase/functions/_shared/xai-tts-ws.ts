/**
 * xAI Grok Text-to-Speech bidirectional WebSocket client (Deno-side).
 *
 * Opens a connection to `wss://api.x.ai/v1/tts`, streams text in via `text.delta`/`text.done`,
 * and emits decoded MP3 audio chunks plus lifecycle events. Used by `stream-tts-low` to
 * relay audio frames to the app and archive the final MP3 in Supabase Storage.
 *
 * xAI requires `Authorization: Bearer $XAI_API_KEY` as a real HTTP header on the upgrade
 * request — the standard browser `WebSocket` constructor cannot set arbitrary headers, so
 * we use the npm `ws` package which exposes `headers` on the Node-style constructor.
 *
 * @see https://docs.x.ai/developers/model-capabilities/audio/text-to-speech
 */

import { WebSocket as NodeWebSocket } from 'npm:ws@8.18.0';

import type { GrokTtsOutputFormat } from './xai-tts.ts';

const XAI_WS_TTS_URL = 'wss://api.x.ai/v1/tts';

/** xAI WebSocket query params; bit_rate only applies when codec=mp3. */
export interface GrokTtsWsConnectParams {
  voiceId: string;
  language: string;
  outputFormat: GrokTtsOutputFormat;
  speed: number;
  textNormalization: boolean;
  /** xAI streaming latency knob: 0 best quality, 2 lowest TTFA. */
  optimizeStreamingLatency?: 0 | 1 | 2;
}

export interface GrokTtsWsEvents {
  /** Connection opened and ready to receive text. */
  onReady?: () => void;
  /** Decoded MP3 audio chunk (binary). */
  onAudioChunk: (bytes: Uint8Array) => void;
  /** Server signaled end of utterance; `traceId` may be undefined. */
  onAudioDone?: (info: { traceId?: string }) => void;
  /** Transport or protocol error; the WS is closed by the time this fires. */
  onError: (err: { code: string; message: string }) => void;
}

export interface GrokTtsWsSession {
  /** Send a chunk of text to be synthesized (≤15_000 chars per call). */
  sendText: (text: string) => void;
  /** Signal end-of-text; wait for `audio.done`. */
  endText: () => void;
  /** Cancel current utterance (xAI `text.clear`). */
  cancel: () => void;
  /** Close the WebSocket. */
  close: (code?: number, reason?: string) => void;
  /** True once `audio.done` was received. */
  isDone: () => boolean;
}

function buildWsUrl(p: GrokTtsWsConnectParams): string {
  const sp = new URLSearchParams({
    voice: p.voiceId,
    language: p.language,
    codec: p.outputFormat.codec,
    sample_rate: String(p.outputFormat.sample_rate),
    bit_rate: String(p.outputFormat.bit_rate),
    speed: String(p.speed),
    text_normalization: p.textNormalization ? 'true' : 'false',
    optimize_streaming_latency: String(p.optimizeStreamingLatency ?? 0),
  });
  return `${XAI_WS_TTS_URL}?${sp.toString()}`;
}

function decodeBase64(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

/** Deno Edge has no Node `Buffer`; normalize npm/ws message payloads to UTF-8 text. */
function wsMessageToUtf8(data: unknown): string {
  if (typeof data === 'string') return data;
  if (data instanceof ArrayBuffer) {
    return new TextDecoder().decode(new Uint8Array(data));
  }
  if (ArrayBuffer.isView(data)) {
    const view = data as ArrayBufferView;
    return new TextDecoder().decode(
      new Uint8Array(view.buffer, view.byteOffset, view.byteLength),
    );
  }
  if (Array.isArray(data)) {
    const parts: Uint8Array[] = data.map((chunk) => {
      if (typeof chunk === 'string') return new TextEncoder().encode(chunk);
      if (chunk instanceof ArrayBuffer) return new Uint8Array(chunk);
      if (ArrayBuffer.isView(chunk)) {
        const v = chunk as ArrayBufferView;
        return new Uint8Array(v.buffer, v.byteOffset, v.byteLength);
      }
      throw new Error('Unsupported WebSocket message fragment type');
    });
    const total = parts.reduce((n, p) => n + p.byteLength, 0);
    const merged = new Uint8Array(total);
    let offset = 0;
    for (const p of parts) {
      merged.set(p, offset);
      offset += p.byteLength;
    }
    return new TextDecoder().decode(merged);
  }
  throw new Error(`Unsupported WebSocket message type: ${typeof data}`);
}

function wsCloseReasonToString(reason: unknown): string {
  if (reason == null) return 'none';
  if (typeof reason === 'string') return reason;
  if (reason instanceof ArrayBuffer) {
    return new TextDecoder().decode(new Uint8Array(reason));
  }
  if (ArrayBuffer.isView(reason)) {
    const view = reason as ArrayBufferView;
    return new TextDecoder().decode(
      new Uint8Array(view.buffer, view.byteOffset, view.byteLength),
    );
  }
  return String(reason);
}

/**
 * Open the xAI streaming TTS WebSocket. Resolves once the socket transitions to OPEN.
 *
 * `events.onAudioChunk` fires for every `audio.delta`; the caller owns buffering and forwarding.
 * Both `onAudioDone` and `onError` are terminal — only one of them is called per session.
 */
export function openGrokTtsWebSocket(
  params: GrokTtsWsConnectParams,
  events: GrokTtsWsEvents,
): Promise<GrokTtsWsSession> {
  const apiKey = Deno.env.get('XAI_API_KEY');
  if (!apiKey?.trim()) {
    return Promise.reject(new Error('XAI_API_KEY not set'));
  }

  return new Promise((resolve, reject) => {
    let settled = false;
    let done = false;
    const url = buildWsUrl(params);

    let ws: NodeWebSocket;
    try {
      ws = new NodeWebSocket(url, {
        headers: { Authorization: `Bearer ${apiKey.trim()}` },
      });
    } catch (e) {
      reject(e);
      return;
    }

    const session: GrokTtsWsSession = {
      sendText(text: string) {
        if (ws.readyState !== NodeWebSocket.OPEN) return;
        ws.send(JSON.stringify({ type: 'text.delta', delta: text }));
      },
      endText() {
        if (ws.readyState !== NodeWebSocket.OPEN) return;
        ws.send(JSON.stringify({ type: 'text.done' }));
      },
      cancel() {
        if (ws.readyState !== NodeWebSocket.OPEN) return;
        try {
          ws.send(JSON.stringify({ type: 'text.clear' }));
        } catch { /* socket may already be closing */ }
      },
      close(code?: number, reason?: string) {
        try { ws.close(code ?? 1000, reason); } catch { /* noop */ }
      },
      isDone() { return done; },
    };

    ws.on('open', () => {
      if (settled) return;
      settled = true;
      events.onReady?.();
      resolve(session);
    });

    ws.on('message', (data: unknown) => {
      try {
        const raw = wsMessageToUtf8(data);
        const msg = JSON.parse(raw) as {
          type: string;
          delta?: string;
          trace_id?: string;
          message?: string;
          error?: { code?: string; message?: string };
        };
        switch (msg.type) {
          case 'audio.delta': {
            if (typeof msg.delta === 'string' && msg.delta) {
              events.onAudioChunk(decodeBase64(msg.delta));
            }
            return;
          }
          case 'audio.done': {
            done = true;
            events.onAudioDone?.({ traceId: msg.trace_id });
            return;
          }
          case 'error': {
            const code = msg.error?.code ?? 'xai_ws_error';
            const message = msg.error?.message ?? msg.message ?? 'xAI streaming TTS error';
            events.onError({ code, message });
            try { ws.close(1011, code); } catch { /* noop */ }
            return;
          }
          default:
            return;
        }
      } catch (err) {
        events.onError({
          code: 'xai_ws_parse_error',
          message: err instanceof Error ? err.message : String(err),
        });
      }
    });

    ws.on('error', (err: Error) => {
      if (!settled) {
        settled = true;
        reject(err instanceof Error ? err : new Error('xAI TTS WebSocket failed to open'));
        return;
      }
      if (!done) {
        events.onError({
          code: 'xai_ws_transport_error',
          message: err?.message ?? 'WebSocket transport error',
        });
      }
    });

    ws.on('close', (code: number, reason: unknown) => {
      if (!settled) {
        settled = true;
        reject(new Error(`xAI TTS WebSocket closed before open (code=${code})`));
        return;
      }
      if (!done) {
        events.onError({
          code: 'xai_ws_closed_early',
          message: `WebSocket closed before audio.done (code=${code}, reason=${wsCloseReasonToString(reason)})`,
        });
      }
    });
  });
}

/**
 * Stream the full text in a single utterance and resolve with the concatenated MP3 bytes.
 *
 * Convenience used by `stream-tts-low`: relays each `audio.delta` via `onAudioChunk` (for
 * forwarding to the app WebSocket) and returns the merged MP3 buffer for Storage archival.
 */
export async function streamGrokTtsToBuffer(
  text: string,
  params: GrokTtsWsConnectParams,
  onAudioChunk: (bytes: Uint8Array) => void,
  options?: { onError?: (err: { code: string; message: string }) => void; deadlineMs?: number },
): Promise<Uint8Array> {
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  let errored: { code: string; message: string } | null = null;

  await new Promise<void>((resolve, reject) => {
    let resolved = false;
    const finish = () => { if (!resolved) { resolved = true; resolve(); } };
    const fail = (err: Error) => { if (!resolved) { resolved = true; reject(err); } };

    const deadlineId = options?.deadlineMs
      ? setTimeout(() => fail(new Error('xai_ws_deadline')), options.deadlineMs)
      : null;

    openGrokTtsWebSocket(params, {
      onAudioChunk: (bytes) => {
        chunks.push(bytes);
        totalBytes += bytes.byteLength;
        onAudioChunk(bytes);
      },
      onAudioDone: () => {
        if (deadlineId) clearTimeout(deadlineId);
        finish();
      },
      onError: (err) => {
        errored = err;
        options?.onError?.(err);
        if (deadlineId) clearTimeout(deadlineId);
        fail(new Error(`${err.code}: ${err.message}`));
      },
    })
      .then((session) => {
        // xAI single-utterance limit per delta is 15_000 chars; the caller may have already
        // ensured this, but split defensively to stay under the documented frame size.
        const MAX_DELTA = 15_000;
        for (let i = 0; i < text.length; i += MAX_DELTA) {
          session.sendText(text.slice(i, i + MAX_DELTA));
        }
        session.endText();
      })
      .catch((err) => fail(err instanceof Error ? err : new Error(String(err))));
  });

  if (errored) {
    throw new Error(`${(errored as { code: string }).code}: ${(errored as { message: string }).message}`);
  }

  const merged = new Uint8Array(totalBytes);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.byteLength;
  }
  return merged;
}
