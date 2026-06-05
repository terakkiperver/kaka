/**
 * Chooses `mother_track_pack` for `buildMusicCuePlan` from story `preferences.main_purpose`
 * (mirrors mobile `goals.main_goal`). Pack IDs must match bundled stems in `src/audio/motherTrackAssets.ts`.
 */

export const MAIN_GOAL_SUPPORTING_BEDTIME = 'Supporting Bedtime Transition';

/** Full set of shipped mother stems (basename without `_full` / `_minimal`). */
export const ALL_MOTHER_TRACK_PACK_IDS = [
  'bedtime_v1',
  'calm_v1',
  'celebration_v1',
  'educate_v1',
  'funny_v1',
  'opening_v1',
  'tense_v1',
  'wonder_v1',
] as const;

const BEDTIME_PACK_POOL: readonly (typeof ALL_MOTHER_TRACK_PACK_IDS)[number][] = [
  'calm_v1',
  'bedtime_v1',
  'wonder_v1',
];

function pickRandom(arr: readonly string[]): string {
  return arr[Math.floor(Math.random() * arr.length)]!;
}

export function pickMotherTrackPackForMainPurpose(mainPurpose: string | null | undefined): string {
  const purpose = (mainPurpose ?? '').trim();
  if (purpose === MAIN_GOAL_SUPPORTING_BEDTIME) {
    return pickRandom(BEDTIME_PACK_POOL);
  }
  return pickRandom(ALL_MOTHER_TRACK_PACK_IDS);
}
