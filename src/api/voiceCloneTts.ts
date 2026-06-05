/**
 * Voice clone via Supabase Edge `clone-voice` → Fish Audio (model create + S2-Pro preview).
 */

import * as FileSystem from 'expo-file-system/legacy';
import { supabase, getSupabasePublicConfig } from '../config/supabase';

async function getFreshAccessToken(): Promise<string> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.access_token) {
    throw new Error('NOT_AUTHENTICATED');
  }
  return session.access_token;
}

async function postCloneVoice(body: Record<string, unknown>): Promise<{
  fish_reference_id: string;
  preview_audio_base64: string;
}> {
  const accessToken = await getFreshAccessToken();
  const { url, anonKey } = getSupabasePublicConfig();
  const base = url.replace(/\/+$/, '');
  const fnUrl = `${base}/functions/v1/clone-voice`;

  const res = await fetch(fnUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
      apikey: anonKey,
    },
    body: JSON.stringify(body),
  });

  const text = await res.text();
  let parsed: unknown;
  try {
    parsed = JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new Error(res.ok ? 'Invalid JSON from clone-voice' : `HTTP ${res.status}: ${text.slice(0, 200)}`);
  }

  if (!res.ok) {
    const err = parsed as { error?: { code?: string; message?: string } };
    const code = err?.error?.code?.trim();
    const msg = err?.error?.message ?? `HTTP ${res.status}`;
    if (code) {
      throw new Error(`code:${code}|${msg}`);
    }
    throw new Error(msg);
  }

  const ok = parsed as { fish_reference_id?: unknown; preview_audio_base64?: unknown };
  const fish_reference_id = typeof ok.fish_reference_id === 'string' ? ok.fish_reference_id.trim() : '';
  const preview_audio_base64 =
    typeof ok.preview_audio_base64 === 'string' ? ok.preview_audio_base64 : '';
  if (!fish_reference_id || !preview_audio_base64) {
    throw new Error('clone-voice: missing fish_reference_id or preview_audio_base64');
  }
  return { fish_reference_id, preview_audio_base64 };
}

export type CloneVoiceCreateParams = {
  referenceAudioBase64: string;
  /** Exact transcript of the reference recording (same language as spoken). */
  transcript_text?: string;
  /** Short line for first Fish TTS preview. */
  preview_text: string;
  model_title?: string;
  /** For experiments: if true, allow Fish to ASR the upload (requires backend enablement). */
  prefer_fish_asr?: boolean;
};

export async function cloneVoiceCreateAndPreview(
  params: CloneVoiceCreateParams,
): Promise<{ fish_reference_id: string; preview_audio_base64: string }> {
  return postCloneVoice({
    reference_audio_base64: params.referenceAudioBase64,
    ...(params.transcript_text ? { transcript_text: params.transcript_text } : {}),
    preview_text: params.preview_text,
    ...(params.prefer_fish_asr ? { prefer_fish_asr: true } : {}),
    ...(params.model_title ? { model_title: params.model_title } : {}),
  });
}

export async function cloneVoiceFishPreview(params: {
  fish_reference_id: string;
  text: string;
}): Promise<{ fish_reference_id: string; preview_audio_base64: string }> {
  return postCloneVoice({
    fish_reference_id: params.fish_reference_id,
    text: params.text,
  });
}

/**
 * Read a local file (recording URI) and return its contents as a base64 string.
 */
export async function fileToBase64(uri: string): Promise<string> {
  return FileSystem.readAsStringAsync(uri, { encoding: 'base64' });
}
