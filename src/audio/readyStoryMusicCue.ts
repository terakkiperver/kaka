import type { MusicCuePlan } from '../types';
import { motherTrackFilenamesForPack, pickMotherTrackPackForMainPurpose } from './motherTrackPack';

/** Default background-music cue plan for bundled ready stories (no API timeline). */
export function buildReadyStoryMusicCuePlan(
  durationMs: number,
  mainPurpose?: string | null,
): MusicCuePlan {
  const totalDurationMs = Math.max(1, Math.floor(durationMs));
  const packId = pickMotherTrackPackForMainPurpose(mainPurpose);
  const { full_file, minimal_file } = motherTrackFilenamesForPack(packId);

  const scenes: MusicCuePlan['scenes'] = [];
  if (totalDurationMs < 2) {
    scenes.push({
      scene_id: 1,
      mood: 'opening',
      intensity: 'low',
      start_ms: 0,
      end_ms: totalDurationMs,
      dialog_density: 'low',
    });
  } else {
    const split1 = Math.min(totalDurationMs - 2, Math.max(1, Math.floor(totalDurationMs * 0.14)));
    const split2 = Math.min(
      totalDurationMs - 1,
      Math.max(split1 + 1, Math.floor(totalDurationMs * 0.84)),
    );
    scenes.push(
      {
        scene_id: 1,
        mood: 'opening',
        intensity: 'low',
        start_ms: 0,
        end_ms: split1,
        dialog_density: 'low',
      },
      {
        scene_id: 2,
        mood: 'calm',
        intensity: 'low',
        start_ms: split1,
        end_ms: split2,
        dialog_density: 'low',
      },
      {
        scene_id: 3,
        mood: 'lullaby',
        intensity: 'low',
        start_ms: split2,
        end_ms: totalDurationMs,
        dialog_density: 'low',
      },
    );
  }

  return {
    mother_track_pack: packId,
    full_file,
    minimal_file,
    scenes,
    intro: { music_lead_in_ms: 3500 },
    outro: { music_tail_ms: 4500, fade_out_ms: 3000 },
  };
}
