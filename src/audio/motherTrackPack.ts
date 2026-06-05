/**
 * Client-side mother stem pack selection (mirrors supabase `_shared/mother-track-pack.ts`).
 */

const BEDTIME_PACK_POOL = ['calm_v1', 'bedtime_v1', 'wonder_v1'] as const;
const ALL_PACKS = [
  'bedtime_v1',
  'calm_v1',
  'celebration_v1',
  'educate_v1',
  'funny_v1',
  'opening_v1',
  'tense_v1',
  'wonder_v1',
] as const;

function pickRandom<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]!;
}

export function pickMotherTrackPackForMainPurpose(mainPurpose: string | null | undefined): string {
  const purpose = (mainPurpose ?? '').trim();
  if (purpose === 'Supporting Bedtime Transition') {
    return pickRandom(BEDTIME_PACK_POOL);
  }
  return pickRandom(ALL_PACKS);
}

export function motherTrackFilenamesForPack(packId: string): { full_file: string; minimal_file: string } {
  return {
    full_file: `${packId}_full.mp3`,
    minimal_file: `${packId}_min.mp3`,
  };
}
