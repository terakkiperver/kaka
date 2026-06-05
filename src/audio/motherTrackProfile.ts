/**
 * Mother-track playback: single pack (full + minimal stems only; no FX stem).
 * All values are deterministic from mood (+ calm dialogue carve-out).
 *
 * Simplification: `minimal_weight` is always 0 — only the **full** stem is audible.
 * Mood is expressed with **master_volume_linear** + **tempo_rate** only (no dual-stem
 * crossfade), which avoids ducking / “cutting” when scenes change.
 */
import type { StorySceneMood } from '../types';

/** 0..1 fraction of arrangement toward minimal layer (remainder is full stem). */
export interface MotherPlaybackSnapshot {
  tempo_rate: number;
  /** Master multiplier 0..1 applied after blend (maps from 0-100%). */
  master_volume_linear: number;
  /** 0..1 blend weight toward minimal stem. */
  minimal_weight: number;
}

/** Table derived from Single Mother Track plan (no FX). Minimal stem unused (weight 0). */
const ROWS: Partial<Record<StorySceneMood | 'calm_dialogue', MotherPlaybackSnapshot>> = {
  opening: { tempo_rate: 1.0, master_volume_linear: 0.7, minimal_weight: 0 },
  playful: { tempo_rate: 1.05, master_volume_linear: 0.6, minimal_weight: 0 },
  wonder: { tempo_rate: 0.95, master_volume_linear: 0.6, minimal_weight: 0 },
  tense_safe: { tempo_rate: 1.05, master_volume_linear: 0.5, minimal_weight: 0 },
  chase: { tempo_rate: 1.3, master_volume_linear: 0.65, minimal_weight: 0 },
  sad: { tempo_rate: 0.85, master_volume_linear: 0.55, minimal_weight: 0 },
  triumphant: { tempo_rate: 1.15, master_volume_linear: 0.7, minimal_weight: 0 },
  lullaby: { tempo_rate: 0.75, master_volume_linear: 0.4, minimal_weight: 0 },
  calm_dialogue: { tempo_rate: 1.0, master_volume_linear: 0.4, minimal_weight: 0 },
};

/** Calm narration (no dialogue line). */
const CALM_NARRATION: MotherPlaybackSnapshot = {
  tempo_rate: 1.0,
  master_volume_linear: 0.55,
  minimal_weight: 0,
};

/** Applied to every mood so background music stays under narration without retuning each row. */
const MASTER_VOLUME_GLOBAL_SCALE = 0.58;

function withGlobalMasterScale(snap: MotherPlaybackSnapshot): MotherPlaybackSnapshot {
  return {
    ...snap,
    master_volume_linear: Math.max(0, Math.min(1, snap.master_volume_linear * MASTER_VOLUME_GLOBAL_SCALE)),
  };
}

export function playbackSnapshotForMood(args: {
  mood: StorySceneMood;
  dialogueLineActive: boolean;
}): MotherPlaybackSnapshot {
  const { mood, dialogueLineActive } = args;
  let base: MotherPlaybackSnapshot;
  if (mood === 'calm' && dialogueLineActive) {
    base = { ...ROWS.calm_dialogue! };
  } else if (mood === 'calm') {
    base = { ...CALM_NARRATION };
  } else {
    base = ROWS[mood] ?? { tempo_rate: 1.0, master_volume_linear: 0.55, minimal_weight: 0 };
  }
  return withGlobalMasterScale(base);
}
