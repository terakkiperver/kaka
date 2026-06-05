/**
 * @deprecated Replaced by edge TTS (ElevenLabs / xAI Grok) — kept for reference / rollback.
 *
 * Modal-hosted VoxCPM2 TTS helper.
 * Drop-in replacement for openai-tts.ts — same chunking logic, same
 * ArrayBuffer return type for edge TTS callers that need a swap.
 */

import { splitTextIntoChunks } from './openai-tts.ts';

// ── Config ───────────────────────────────────────────────────────────────

/** Full Modal web URL for plain TTS (each @fastapi_endpoint has its own *.modal.run host). */
function getModalPlainTtsUrl(): string {
  const direct = Deno.env.get('MODAL_TTS_URL');
  if (direct) return direct.replace(/\/+$/, '');
  const legacy = Deno.env.get('MODAL_TTS_ENDPOINT_URL');
  if (!legacy) throw new Error('MODAL_TTS_URL (or legacy MODAL_TTS_ENDPOINT_URL) not set');
  const b = legacy.replace(/\/+$/, '');
  if (b.includes('.modal.run')) return b;
  return `${b}/tts`;
}

function getModalCloneTtsUrl(): string {
  const u = Deno.env.get('MODAL_TTS_CLONE_URL');
  if (!u) throw new Error('MODAL_TTS_CLONE_URL not set');
  return u.replace(/\/+$/, '');
}

function getModalToken(): string {
  const token = Deno.env.get('MODAL_API_TOKEN');
  if (!token) throw new Error('MODAL_API_TOKEN not set');
  return token;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Smaller chunks than OpenAI TTS — long single-shot prompts can 500 on VoxCPM/Modal. */
const MODAL_TTS_MAX_TOKENS_PER_CHUNK = 800;

// ── Single TTS call via Modal VoxCPM2 ────────────────────────────────────

export async function generateSpeechViaModal(text: string): Promise<ArrayBuffer> {
  const url = getModalPlainTtsUrl();
  const token = getModalToken();

  let lastBody = '';
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ text, format: 'mp3' }),
    });

    const buf = await res.arrayBuffer();

    if (res.ok) {
      return buf;
    }

    lastBody = new TextDecoder().decode(buf.slice(0, 8000));
    if (res.status >= 500 && attempt < 2) {
      await sleep(2500 * (attempt + 1));
      continue;
    }

    throw new Error(`Modal TTS error ${res.status}: ${lastBody}`);
  }

  throw new Error(`Modal TTS error: ${lastBody}`);
}

// ── Full story audio (handles chunking + concatenation) ──────────────────

export async function generateStoryAudioViaModal(storyText: string): Promise<ArrayBuffer> {
  const chunks = splitTextIntoChunks(storyText, MODAL_TTS_MAX_TOKENS_PER_CHUNK);

  if (chunks.length === 1) {
    return generateSpeechViaModal(chunks[0]);
  }

  const buffers: ArrayBuffer[] = [];
  for (const chunk of chunks) {
    const buf = await generateSpeechViaModal(chunk);
    buffers.push(buf);
  }

  let totalLen = 0;
  for (const b of buffers) totalLen += b.byteLength;

  const combined = new Uint8Array(totalLen);
  let offset = 0;
  for (const b of buffers) {
    combined.set(new Uint8Array(b), offset);
    offset += b.byteLength;
  }

  return combined.buffer;
}

// ── Voice cloning via Modal VoxCPM2 ──────────────────────────────────────

export async function cloneVoiceViaModal(
  text: string,
  referenceAudioBase64: string,
): Promise<ArrayBuffer> {
  const url = getModalCloneTtsUrl();
  const token = getModalToken();

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      text,
      reference_audio_base64: referenceAudioBase64,
      format: 'mp3',
    }),
  });

  if (!res.ok) {
    const errBody = await res.text();
    throw new Error(`Modal TTS-clone error ${res.status}: ${errBody}`);
  }

  return res.arrayBuffer();
}
