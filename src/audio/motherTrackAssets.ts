import type { AVPlaybackSource } from 'expo-av';

const BUNDLED_TRACKS: Record<string, AVPlaybackSource> = {
  'bedtime_v1_full.mp3': require('../../assets/sounds/background/bedtime_v1_full.mp3'),
  'bedtime_v1_min.mp3': require('../../assets/sounds/background/bedtime_v1_min.mp3'),
  'calm_v1_full.mp3': require('../../assets/sounds/background/calm_v1_full.mp3'),
  'calm_v1_min.mp3': require('../../assets/sounds/background/calm_v1_min.mp3'),
  'celebration_v1_full.mp3': require('../../assets/sounds/background/celebration_v1_full.mp3'),
  'celebration_v1_min.mp3': require('../../assets/sounds/background/celebration_v1_min.mp3'),
  'educate_v1_full.mp3': require('../../assets/sounds/background/educate_v1_full.mp3'),
  'educate_v1_min.mp3': require('../../assets/sounds/background/educate_v1_min.mp3'),
  'funny_v1_full.mp3': require('../../assets/sounds/background/funny_v1_full.mp3'),
  'funny_v1_min.mp3': require('../../assets/sounds/background/funny_v1_min.mp3'),
  'opening_v1_full.mp3': require('../../assets/sounds/background/opening_v1_full.mp3'),
  'opening_v1_min.mp3': require('../../assets/sounds/background/opening_v1_min.mp3'),
  'tense_v1_full.mp3': require('../../assets/sounds/background/tense_v1_full.mp3'),
  'tense_v1_min.mp3': require('../../assets/sounds/background/tense_v1_min.mp3'),
  'wonder_v1_full.mp3': require('../../assets/sounds/background/wonder_v1_full.mp3'),
  'wonder_v1_min.mp3': require('../../assets/sounds/background/wonder_v1_min.mp3'),
};

function altNames(fileName: string): string[] {
  if (fileName.includes('_minimal.')) return [fileName, fileName.replace('_minimal.', '_min.')];
  if (fileName.includes('_min.')) return [fileName, fileName.replace('_min.', '_minimal.')];
  return [fileName];
}

export function resolveBundledTrack(fileName?: string | null): AVPlaybackSource | null {
  const key = fileName?.trim();
  if (!key) return null;
  for (const candidate of altNames(key)) {
    const source = BUNDLED_TRACKS[candidate];
    if (source) return source;
  }
  return null;
}
