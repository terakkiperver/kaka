import type { StoryContentLanguage } from '../types';

/* eslint-disable @typescript-eslint/no-var-requires */

/**
 * Grok TTS built-in voices (xAI). Previews are proxy clips until dedicated xAI samples are bundled.
 */
export type GrokVoiceEntry = {
  xaiVoiceId: 'eve' | 'leo';
  order: number;
  displayNameKey: string;
  gender: 'male' | 'female';
  /** Metro require() asset id */
  previewAsset: number;
};

/** Proxy previews: energetic female / authoritative male (same across story languages). */
const PREVIEW_EVE = require('../../assets/voice_previews/tr/Bella.mp3');
const PREVIEW_LEO = require('../../assets/voice_previews/tr/Chris.mp3');

const GROK_PAIR: GrokVoiceEntry[] = [
  {
    xaiVoiceId: 'eve',
    order: 1,
    displayNameKey: 'account.grokVoiceEve',
    gender: 'female',
    previewAsset: PREVIEW_EVE,
  },
  {
    xaiVoiceId: 'leo',
    order: 2,
    displayNameKey: 'account.grokVoiceLeo',
    gender: 'male',
    previewAsset: PREVIEW_LEO,
  },
];

export const GROK_VOICE_CATALOG: Record<StoryContentLanguage, GrokVoiceEntry[]> = {
  tr: GROK_PAIR,
  en: GROK_PAIR,
  de: GROK_PAIR,
  es: GROK_PAIR,
};
