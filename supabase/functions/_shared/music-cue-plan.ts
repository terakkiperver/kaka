import type { TimelineEntry } from './audio-timeline.ts';
import { SCENE_MOOD_ENUM, type SceneMood } from './prompts.ts';

export type SceneIntensity = 'low' | 'high';
export type SceneDialogDensity = 'none' | 'low' | 'medium' | 'high';

export interface SceneMoodEntry {
  scene_id: number;
  mood: SceneMood;
  intensity: SceneIntensity;
  start_anchor_text: string;
  end_anchor_text: string;
  dialog_density: SceneDialogDensity;
}

/** Single mother pack identifier (only two stems shipped: full + minimal). */
export const DEFAULT_MOTHER_TRACK_PACK = 'calm_v1';

export interface MusicCueScene {
  scene_id: number;
  mood: SceneMood;
  intensity: SceneIntensity;
  start_ms: number;
  end_ms: number;
  dialog_density: SceneDialogDensity;
}

export interface MusicCuePlan {
  mother_track_pack: string;
  full_file: string;
  minimal_file: string;
  scenes: MusicCueScene[];
  intro: {
    music_lead_in_ms: number;
  };
  outro: {
    music_tail_ms: number;
    fade_out_ms: number;
  };
}

const FORBIDDEN_TRANSITIONS = new Set<string>([
  'lullaby>chase',
  'opening>sad',
  'chase>lullaby',
]);

function normalizeSpaces(s: string): string {
  return s.replace(/\s+/g, ' ').trim().toLowerCase();
}

function randomInt(min: number, max: number): number {
  const span = max - min + 1;
  return Math.floor(Math.random() * span) + min;
}

function indexForAnchor(timeline: TimelineEntry[], anchor: string, fallback: number): number {
  const normalized = normalizeSpaces(anchor);
  if (!normalized) return fallback;
  for (let i = 0; i < timeline.length; i++) {
    if (normalizeSpaces(timeline[i].text).includes(normalized)) return i;
  }
  return fallback;
}

function safeMoodTransition(prev: SceneMood, next: SceneMood): SceneMood {
  if (prev === 'sad' && next === 'playful') return 'calm';
  if (FORBIDDEN_TRANSITIONS.has(`${prev}>${next}`)) return 'calm';
  return next;
}

function normalizeSceneFlow(sceneMoods: SceneMoodEntry[]): SceneMoodEntry[] {
  if (!sceneMoods.length) {
    return [{
      scene_id: 1,
      mood: 'calm',
      intensity: 'low',
      start_anchor_text: '',
      end_anchor_text: '',
      dialog_density: 'low',
    }];
  }
  const out: SceneMoodEntry[] = [];
  let prevMood: SceneMood | null = null;
  for (let i = 0; i < sceneMoods.length; i++) {
    const item = sceneMoods[i];
    let mood = item.mood;
    if (prevMood) {
      mood = safeMoodTransition(prevMood, mood);
    }
    out.push({ ...item, mood, scene_id: i + 1 });
    prevMood = mood;
  }
  return out;
}

function ensureKnownMood(mood: string): SceneMood {
  return (SCENE_MOOD_ENUM as readonly string[]).includes(mood) ? (mood as SceneMood) : 'calm';
}

/** Filenames relative to mother pack CDN base (`EXPO_PUBLIC_STORY_MUSIC_BASE_URL`). */
export function motherPackFiles(packId: string): { full_file: string; minimal_file: string } {
  return {
    full_file: `${packId}_full.mp3`,
    minimal_file: `${packId}_minimal.mp3`,
  };
}

/**
 * Low / clone audio: one mother pack, fixed intro/outro timing, 1–3 scenes on the same stem pair
 * (opening → calm body → lullaby tail). Does not use LLM `scene_moods` or anchor text.
 */
export function buildLowCloneMusicCuePlan(args: {
  timeline: TimelineEntry[];
  motherTrackPack?: string;
  introLeadMs?: number;
  outroTailMs?: number;
  outroFadeMs?: number;
}): MusicCuePlan {
  const timeline = args.timeline ?? [];
  const totalDurationMs = timeline.length ? timeline[timeline.length - 1]!.endMs : 0;
  const introLead = args.introLeadMs ?? randomInt(3000, 4000);
  const outroTail = args.outroTailMs ?? randomInt(4000, 5000);
  const outroFade = args.outroFadeMs ?? 3000;

  const packId = args.motherTrackPack?.trim() || DEFAULT_MOTHER_TRACK_PACK;
  const { full_file, minimal_file } = motherPackFiles(packId);

  const scenes: MusicCueScene[] = [];
  if (totalDurationMs < 2) {
    scenes.push({
      scene_id: 1,
      mood: 'opening',
      intensity: 'low',
      start_ms: 0,
      end_ms: Math.max(1, totalDurationMs),
      dialog_density: 'low',
    });
  } else {
    const split1 = Math.min(totalDurationMs - 2, Math.max(1, Math.floor(totalDurationMs * 0.14)));
    const split2 = Math.min(totalDurationMs - 1, Math.max(split1 + 1, Math.floor(totalDurationMs * 0.84)));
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
    intro: { music_lead_in_ms: introLead },
    outro: { music_tail_ms: outroTail, fade_out_ms: outroFade },
  };
}

export function buildMusicCuePlan(args: {
  timeline: TimelineEntry[];
  sceneMoods: SceneMoodEntry[] | null | undefined;
  motherTrackPack?: string;
  introLeadMs?: number;
  outroTailMs?: number;
  outroFadeMs?: number;
  /**
   * When true: opening cue unchanged, closing cue unchanged, all middle time ranges use a single
   * `calm` mix (steady mother-loop feel). Intended for low-quality / xAI Grok TTS narration tier.
   */
  steadyMidBodyMusic?: boolean;
}): MusicCuePlan {
  const timeline = args.timeline ?? [];
  const totalDurationMs = timeline.length ? timeline[timeline.length - 1].endMs : 0;
  const introLead = args.introLeadMs ?? randomInt(3000, 4000);
  const outroTail = args.outroTailMs ?? randomInt(4000, 5000);
  const outroFade = args.outroFadeMs ?? 3000;

  const packId = args.motherTrackPack?.trim() || DEFAULT_MOTHER_TRACK_PACK;
  const { full_file, minimal_file } = motherPackFiles(packId);

  const normalized = normalizeSceneFlow(args.sceneMoods ?? []);
  const scenes: MusicCueScene[] = [];

  for (let i = 0; i < normalized.length; i++) {
    const current = normalized[i];
    const next = normalized[i + 1] ?? null;

    const fallbackStartIdx = Math.floor((i / normalized.length) * Math.max(1, timeline.length - 1));
    const fallbackEndIdx = next
      ? Math.floor(((i + 1) / normalized.length) * Math.max(1, timeline.length - 1))
      : Math.max(0, timeline.length - 1);

    const startIdx = indexForAnchor(timeline, current.start_anchor_text, fallbackStartIdx);
    const endIdx = next
      ? indexForAnchor(timeline, next.start_anchor_text, fallbackEndIdx)
      : indexForAnchor(timeline, current.end_anchor_text, fallbackEndIdx);

    const startMs = timeline[startIdx]?.startMs ?? Math.floor((i / normalized.length) * totalDurationMs);
    const rawEndMs = timeline[endIdx]?.startMs ?? timeline[endIdx]?.endMs ?? totalDurationMs;
    const endMs = i === normalized.length - 1 ? totalDurationMs : Math.max(startMs + 1, rawEndMs);

    scenes.push({
      scene_id: current.scene_id,
      mood: ensureKnownMood(current.mood),
      intensity: current.intensity,
      start_ms: startMs,
      end_ms: Math.max(startMs + 1, endMs),
      dialog_density: current.dialog_density,
    });
  }

  if (!scenes.length) {
    scenes.push({
      scene_id: 1,
      mood: 'calm',
      intensity: 'low',
      start_ms: 0,
      end_ms: Math.max(totalDurationMs, 1),
      dialog_density: 'low',
    });
  }

  scenes[0].mood = 'opening';

  const base: MusicCuePlan = {
    mother_track_pack: packId,
    full_file,
    minimal_file,
    scenes,
    intro: { music_lead_in_ms: introLead },
    outro: { music_tail_ms: outroTail, fade_out_ms: outroFade },
  };

  if (args.steadyMidBodyMusic) {
    return simplifyMusicCueSteadyMidBody(base);
  }
  return base;
}

/**
 * Low-tier TTS / single mother pack: after the opening cue, hold one steady `calm`
 * stem mix until the final cue — avoids chase/playful/etc. crossfades that sound like
 * distracting “ducking” mid-story. Preserves LLM pacing for closing segment + intro/outro times.
 */
function simplifyMusicCueSteadyMidBody(plan: MusicCuePlan): MusicCuePlan {
  const { scenes: raw } = plan;
  if (!raw.length) return plan;

  if (raw.length === 1) {
    const only = raw[0]!;
    return {
      ...plan,
      scenes: [{ ...only, scene_id: 1, mood: 'opening', intensity: only.intensity }],
    };
  }

  const first = { ...raw[0]!, mood: 'opening' as SceneMood, scene_id: 1 };

  if (raw.length === 2) {
    const tail = raw[1]!;
    return {
      ...plan,
      scenes: [
        first,
        {
          ...tail,
          scene_id: 2,
          mood: 'calm',
          intensity: 'low',
          dialog_density: 'low',
        },
      ],
    };
  }

  const lastOriginal = raw[raw.length - 1]!;
  const midStart = first.end_ms;
  const midEnd = lastOriginal.start_ms;
  const merged: MusicCueScene[] = [first];

  if (midEnd > midStart) {
    merged.push({
      scene_id: 2,
      mood: 'calm',
      intensity: 'low',
      start_ms: midStart,
      end_ms: midEnd,
      dialog_density: 'low',
    });
  }

  merged.push({ ...lastOriginal });

  const relabeled = merged.map((s, idx) => ({ ...s, scene_id: idx + 1 }));
  return { ...plan, scenes: relabeled };
}
