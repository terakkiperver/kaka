import type { Story } from '../types';

/**
 * Grok (xAI) TTS masalları — anlatım MP3’ü genelde yatak müziğine göre düşük LUFS ile gelir.
 *
 * Ses **seçimi**: `AccountScreen` anlatıcı satırı + `grokVoiceStorageKey` / `GROK_VOICE_CATALOG`.
 * TTS **codec / örnekleme**: Supabase Edge `xai-tts.ts` → `XAI_TTS_SAMPLE_RATE`, `XAI_TTS_BIT_RATE` env.
 *
 * **Mix** (masal oynatıcı): `StoryReaderScreen` — anlatım `Audio.Sound` (varsayılan 1.0), müzik `MotherTrackEngine`.
 * expo-av anlatımı 1.0 üstüne yükseltemez; xAI TTS API’sinde volume alanı yok. Bu yüzden Grok + müzik
 * birlikteyken yatak hattına uygulanan çarpan ile denge ayarlanır (aşağıdaki sabit).
 */
/** Fish S2-Pro clone pipeline (`generate-story-clone` / `generate-audio-clone`). */
export function isStoryNarrationFishClone(
  story: Pick<Story, 'story_text_fish_tts'> | null | undefined,
): boolean {
  return Boolean(story?.story_text_fish_tts?.trim());
}

export function isStoryNarrationFromXaiGrok(
  story: Pick<Story, 'generation_prompts'> | null | undefined,
): boolean {
  const gp = story?.generation_prompts;
  if (!gp || typeof gp !== 'object') return false;
  const audio = (gp as { audio?: unknown }).audio;
  if (!audio || typeof audio !== 'object') return false;
  return (audio as { provider?: string }).provider === 'xai';
}

/**
 * Grok anlatımı varken mother-track `master_volume_linear` çarpanı (müzik stem’i aynı; sadece mix).
 * 1.0 = değişmez; düşürmek anlatımı göreli olarak güçlendirir. İnce ayar için tek yer burası.
 */
export const GROK_XAI_MOTHER_VOLUME_MULTIPLIER_WHEN_NARRATION = 0.72;
