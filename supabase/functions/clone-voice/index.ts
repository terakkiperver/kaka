/**
 * clone-voice Edge Function — Fish Audio: create private TTS model from reference clip + S2-Pro preview.
 *
 * Auth: Supabase JWT (same as generate-story).
 *
 * Create + preview (JSON 200):
 *   POST { reference_audio_base64, transcript_text, preview_text, model_title? }
 *   → { fish_reference_id, preview_audio_base64 }
 *
 * Preview only (JSON 200):
 *   POST { fish_reference_id, text }
 *   → { fish_reference_id, preview_audio_base64 }
 */

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';
import { fishCreateVoiceModelFromBase64, fishTtsSynthesizeMp3 } from '../_shared/fish-audio-tts.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!;
const FISH_ALLOW_ASR_WITHOUT_TRANSCRIPT = (Deno.env.get('FISH_ALLOW_ASR_WITHOUT_TRANSCRIPT') ?? '')
  .trim()
  .toLowerCase() === 'true';

function encodeBase64(buf: ArrayBuffer): string {
  const u8 = new Uint8Array(buf);
  let binary = '';
  for (let i = 0; i < u8.length; i++) binary += String.fromCharCode(u8[i]!);
  return btoa(binary);
}

function resolveFishFailure(message: string): { code: string; userMessage: string } {
  const m = message.toLowerCase();
  if (
    m.includes('multiple speaker') ||
    m.includes('multiple voice') ||
    m.includes('more than one speaker') ||
    m.includes('single speaker')
  ) {
    return {
      code: 'fish_multiple_speakers_detected',
      userMessage:
        'Kayitta birden fazla konusmaci algilandi. Lutfen sessiz bir ortamda tek kisinin sesiyle yeniden kaydedin.',
    };
  }
  if (
    m.includes('audio too short') ||
    m.includes('low quality') ||
    m.includes('poor quality') ||
    m.includes('invalid audio')
  ) {
    return {
      code: 'fish_audio_quality_insufficient',
      userMessage:
        'Kayit kalitesi yetersiz gorunuyor. Daha sessiz bir ortamda, mikrofona yakin ve net bir kayit deneyin.',
    };
  }
  if (m.includes('rate limit') || m.includes('too many requests') || m.includes(' 429')) {
    return {
      code: 'fish_rate_limited',
      userMessage: 'Su an yogunluk var. Lutfen kisa bir sure sonra tekrar deneyin.',
    };
  }
  return {
    code: 'clone_voice_failed',
    userMessage: 'Ses klonu olusturulamadi. Lutfen tekrar deneyin.',
  };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return jsonError('missing_token', 'Authorization header required.', 401);
    }

    const supabaseUser = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const {
      data: { user },
      error: authError,
    } = await supabaseUser.auth.getUser();
    if (authError || !user) {
      return jsonError('unauthorized', 'Invalid or expired token.', 401);
    }

    const body = (await req.json()) as {
      text?: string;
      reference_audio_base64?: string;
      transcript_text?: string;
      preview_text?: string;
      fish_reference_id?: string;
      model_title?: string;
      prefer_fish_asr?: boolean;
    };

    const fishRefIn = typeof body.fish_reference_id === 'string' ? body.fish_reference_id.trim() : '';
    const previewOnlyText = typeof body.text === 'string' ? body.text.trim() : '';

    if (fishRefIn && previewOnlyText && !body.reference_audio_base64) {
      const mp3 = await fishTtsSynthesizeMp3(previewOnlyText, fishRefIn);
      return jsonOk({
        fish_reference_id: fishRefIn,
        preview_audio_base64: encodeBase64(mp3),
      });
    }

    const refAudio = body.reference_audio_base64;
    const transcript = typeof body.transcript_text === 'string' ? body.transcript_text.trim() : '';
    const preferFishAsr = Boolean(body.prefer_fish_asr);
    const allowAsrPath = preferFishAsr && FISH_ALLOW_ASR_WITHOUT_TRANSCRIPT;
    const previewText =
      typeof body.preview_text === 'string' && body.preview_text.trim() !== ''
        ? body.preview_text.trim()
        : typeof body.text === 'string'
          ? body.text.trim()
          : '';

    if (!transcript && !allowAsrPath) {
      return jsonError('bad_request', 'transcript_text is required when uploading reference audio.', 400);
    }
    if (!refAudio) {
      return jsonError('bad_request', 'reference_audio_base64 is required for voice model creation.', 400);
    }
    if (!previewText) {
      return jsonError('bad_request', 'preview_text or text is required for preview synthesis.', 400);
    }

    const title =
      typeof body.model_title === 'string' && body.model_title.trim() !== ''
        ? body.model_title.trim()
        : `Kaka clone ${user.id.slice(0, 8)}`;

    const fishId = await fishCreateVoiceModelFromBase64(refAudio, title, transcript || undefined);
    const mp3 = await fishTtsSynthesizeMp3(previewText, fishId);

    return jsonOk({
      fish_reference_id: fishId,
      preview_audio_base64: encodeBase64(mp3),
    });
  } catch (err) {
    console.error('clone-voice error:', err);
    const detail = err instanceof Error ? err.message : 'Unknown error';
    const resolved = resolveFishFailure(detail);
    return jsonError(
      resolved.code,
      resolved.userMessage,
      500,
    );
  }
});

function jsonOk(data: Record<string, string>): Response {
  return new Response(JSON.stringify(data), {
    status: 200,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function jsonError(code: string, message: string, status: number): Response {
  return new Response(JSON.stringify({ error: { code, message } }), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}
