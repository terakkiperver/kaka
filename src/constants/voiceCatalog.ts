import type { StoryContentLanguage } from '../types';

export type VoiceGender = 'male' | 'female';

export interface VoiceOption {
  order: number;
  elevenVoiceId: string;
  premadeName: string;
  displayName: string;
  gender: VoiceGender;
  previewAsset: number;
}

/* eslint-disable @typescript-eslint/no-var-requires */

export const VOICE_CATALOG: Record<StoryContentLanguage, VoiceOption[]> = {
  tr: [
    {
      order: 1,
      elevenVoiceId: 'hpp4J3VqNfWAUOO0d1Us',
      premadeName: 'Bella',
      displayName: 'Maya',
      gender: 'female',
      previewAsset: require('../../assets/voice_previews/tr/Bella.mp3'),
    },
    {
      order: 2,
      elevenVoiceId: 'iP95p4xoKVk53GoZ742B',
      premadeName: 'Chris',
      displayName: 'Sinan',
      gender: 'male',
      previewAsset: require('../../assets/voice_previews/tr/Chris.mp3'),
    },
    {
      order: 3,
      elevenVoiceId: 'pFZP5JQG7iQjIQuC4Bku',
      premadeName: 'Lily',
      displayName: 'Ada',
      gender: 'female',
      previewAsset: require('../../assets/voice_previews/tr/Lily.mp3'),
    },
    {
      order: 4,
      elevenVoiceId: 'cgSgspJ2msm6clMCkdW9',
      premadeName: 'Jessica',
      displayName: 'Defne',
      gender: 'female',
      previewAsset: require('../../assets/voice_previews/tr/Jessica.mp3'),
    },
    {
      order: 5,
      elevenVoiceId: 'onwK4e9ZLuTAKqWW03F9',
      premadeName: 'Daniel',
      displayName: 'Uras',
      gender: 'male',
      previewAsset: require('../../assets/voice_previews/tr/Daniel.mp3'),
    },
    {
      order: 6,
      elevenVoiceId: 'bIHbv24MWmeRgasZH58o',
      premadeName: 'Will',
      displayName: 'Ogeday',
      gender: 'male',
      previewAsset: require('../../assets/voice_previews/tr/Will.mp3'),
    },
  ],
  en: [
    {
      order: 1,
      elevenVoiceId: 'hpp4J3VqNfWAUOO0d1Us',
      premadeName: 'Bella',
      displayName: 'Grace',
      gender: 'female',
      previewAsset: require('../../assets/voice_previews/en/Bella_en.mp3'),
    },
    {
      order: 2,
      elevenVoiceId: 'pqHfZKP75CvOlQylNhV4',
      premadeName: 'Bill',
      displayName: 'Ben',
      gender: 'male',
      previewAsset: require('../../assets/voice_previews/en/Bill_en.mp3'),
    },
    {
      order: 3,
      elevenVoiceId: 'pFZP5JQG7iQjIQuC4Bku',
      premadeName: 'Lily',
      displayName: 'Daphne',
      gender: 'female',
      previewAsset: require('../../assets/voice_previews/en/Lily_en.mp3'),
    },
    {
      order: 4,
      elevenVoiceId: 'EXAVITQu4vr4xnSDxMaL',
      premadeName: 'Sarah',
      displayName: 'Hannah',
      gender: 'female',
      previewAsset: require('../../assets/voice_previews/en/Sarah_en.mp3'),
    },
    {
      order: 5,
      elevenVoiceId: 'N2lVS1w4EtoT3dr4eOWO',
      premadeName: 'Callum',
      displayName: 'Colin',
      gender: 'male',
      previewAsset: require('../../assets/voice_previews/en/Callum_en.mp3'),
    },
    {
      order: 6,
      elevenVoiceId: 'SOYHLrjzK2X1ezoPC6cr',
      premadeName: 'Harry',
      displayName: 'Harold',
      gender: 'male',
      previewAsset: require('../../assets/voice_previews/en/Harry_en.mp3'),
    },
  ],
  de: [
    {
      order: 1,
      elevenVoiceId: 'pFZP5JQG7iQjIQuC4Bku',
      premadeName: 'Lily',
      displayName: 'Lilli',
      gender: 'female',
      previewAsset: require('../../assets/voice_previews/de/Lily_de.mp3'),
    },
    {
      order: 2,
      elevenVoiceId: 'TX3LPaxmHKxFdv7VOQHJ',
      premadeName: 'Liam',
      displayName: 'Lukas',
      gender: 'male',
      previewAsset: require('../../assets/voice_previews/de/Liam_de.mp3'),
    },
    {
      order: 3,
      elevenVoiceId: 'EXAVITQu4vr4xnSDxMaL',
      premadeName: 'Sarah',
      displayName: 'Sara',
      gender: 'female',
      previewAsset: require('../../assets/voice_previews/de/Sarah_de.mp3'),
    },
    {
      order: 4,
      elevenVoiceId: 'Xb7hH8MSUJpSbSDYk0k2',
      premadeName: 'Alice',
      displayName: 'Elise',
      gender: 'female',
      previewAsset: require('../../assets/voice_previews/de/Alice_de.mp3'),
    },
    {
      order: 5,
      elevenVoiceId: 'onwK4e9ZLuTAKqWW03F9',
      premadeName: 'Daniel',
      displayName: 'Elias',
      gender: 'male',
      previewAsset: require('../../assets/voice_previews/de/Daniel_de.mp3'),
    },
    {
      order: 6,
      elevenVoiceId: 'JBFqnCBsd6RMkjVDRZzb',
      premadeName: 'George',
      displayName: 'Georg',
      gender: 'male',
      previewAsset: require('../../assets/voice_previews/de/George_de.mp3'),
    },
  ],
  es: [
    {
      order: 1,
      elevenVoiceId: 'hpp4J3VqNfWAUOO0d1Us',
      premadeName: 'Bella',
      displayName: 'Belén',
      gender: 'female',
      previewAsset: require('../../assets/voice_previews/es/Bella_es.mp3'),
    },
    {
      order: 2,
      elevenVoiceId: 'iP95p4xoKVk53GoZ742B',
      premadeName: 'Chris',
      displayName: 'Cristian',
      gender: 'male',
      previewAsset: require('../../assets/voice_previews/es/Chris_es.mp3'),
    },
    {
      order: 3,
      elevenVoiceId: 'XrExE9yKIg1WjnnlVkGX',
      premadeName: 'Matilda',
      displayName: 'Matilde',
      gender: 'female',
      previewAsset: require('../../assets/voice_previews/es/Matilda_es.mp3'),
    },
    {
      order: 4,
      elevenVoiceId: 'pFZP5JQG7iQjIQuC4Bku',
      premadeName: 'Lily',
      displayName: 'Lía',
      gender: 'female',
      previewAsset: require('../../assets/voice_previews/es/Lily_es.mp3'),
    },
    {
      order: 5,
      elevenVoiceId: 'N2lVS1w4EtoT3dr4eOWO',
      premadeName: 'Callum',
      displayName: 'Gael',
      gender: 'male',
      previewAsset: require('../../assets/voice_previews/es/Callum_es.mp3'),
    },
    {
      order: 6,
      elevenVoiceId: 'bIHbv24MWmeRgasZH58o',
      premadeName: 'Will',
      displayName: 'Guillermo',
      gender: 'male',
      previewAsset: require('../../assets/voice_previews/es/Will_es.mp3'),
    },
  ],
};
