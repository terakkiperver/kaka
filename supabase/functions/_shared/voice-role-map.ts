/**
 * Voice role map for premium multi-voice synthesis (Phase 4).
 *
 * Resolves a (lang, role, gender, age) tuple — plus optional modifier
 * fingerprints — to an ElevenLabs `voice_id`. Translates modifier values
 * (energy / tempo / texture / affect / register) into ElevenLabs
 * `voice_settings` payloads, capped by the story-level `read_aloud_style`.
 *
 * Voice pool: first from environment variables
 *   ELEVENLABS_VOICE_<LANG>_<ROLE>_<GENDER?>_<VARIANT?>
 * then, if no env keys match, from embedded `voicestable` defaults in
 * `voice-cast-defaults.gen.ts` (regenerate with `python3 scripts/generate-voice-cast-defaults.py <path.xlsx>`).
 * `ELEVENLABS_VOICE_*` overrides defaults when set.
 *
 * Examples:
 *   ELEVENLABS_VOICE_TR_NARRATOR
 *   ELEVENLABS_VOICE_TR_NARRATOR_A
 *   ELEVENLABS_VOICE_EN_CHILD_HERO_F
 *   ELEVENLABS_VOICE_EN_CHILD_HERO_F_B
 *
 * Lookup order:
 *   env (lang, role, gender) → env (lang, role) → env (lang, NARRATOR)
 *   → built-in default pool for (lang, role, gender) → (female) → (male)
 *   → for caregiver|guide_mentor: same-language narrator default pool
 *   → for narrator: narrator default pool
 *   → ELEVENLABS_DEFAULT_VOICE_ID
 * Optional `usedVoiceIds` (segmented TTS) skips already-assigned `voice_id`s in a story.
 */

import { VOICE_ROLE_WHITELIST, type VoiceRole } from './prompts.ts';
import type { ReadAloudStyle } from './story-llm.ts';
import type { ElevenLabsVoiceSettings } from './elevenlabs-tts.ts';
import { VOICE_CAST_DEFAULTS } from './voice-cast-defaults.gen.ts';

const VOICE_ROLE_SET: ReadonlySet<string> = new Set(VOICE_ROLE_WHITELIST);

export interface ResolveVoiceArgs {
  lang: string;
  role: VoiceRole;
  gender?: 'male' | 'female' | 'neutral';
  age?: 'child' | 'adult';
  archetype?: string;
  texture?: string;
  affect?: string;
  /** Stable per-story seed (e.g. story_id) so the same speaker keeps the same voice within one story. */
  storyId?: string;
  /** Stable per-speaker seed; lets different speakers in the same story pick different variants. */
  speaker?: string;
  /**
   * When set, variant selection skips these `voice_id`s (e.g. so caregiver/guide use a different
   * narrator-class voice than the main narrator). If the pool is exhausted, the least-bad pick is used.
   */
  usedVoiceIds?: ReadonlySet<string>;
}

export interface VoiceResolution {
  voice_id: string;
  /** Which env key was actually used (for debug logging). */
  source_key: string;
}

const GENDER_SHORT: Record<string, string> = { male: 'M', female: 'F', neutral: 'N' };

function envKey(parts: Array<string | null | undefined>): string {
  return ['ELEVENLABS_VOICE', ...parts.filter((p): p is string => !!p)]
    .join('_')
    .toUpperCase();
}

/** Fetches all env keys matching a base prefix, returning [variantSuffix, voiceId] pairs. */
function listVoicesForPrefix(prefix: string): Array<{ variant: string; voiceId: string; key: string }> {
  const out: Array<{ variant: string; voiceId: string; key: string }> = [];
  // Deno.env.toObject() may be expensive but is the only way to enumerate.
  const all = Deno.env.toObject();
  for (const [key, value] of Object.entries(all)) {
    if (!key.startsWith(prefix)) continue;
    if (!value) continue;
    if (key === prefix) {
      out.push({ variant: '', voiceId: value, key });
    } else if (key.startsWith(`${prefix}_`)) {
      out.push({ variant: key.slice(prefix.length + 1), voiceId: value, key });
    }
  }
  return out;
}

/** Tiny deterministic 32-bit hash (FNV-1a) for variant selection. */
function fnv1a(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
  }
  return h >>> 0;
}

function pickVariant<T extends { voiceId: string }>(
  pool: T[],
  seedParts: Array<string | undefined | null>,
  used?: ReadonlySet<string>,
): T | null {
  if (pool.length === 0) return null;
  if (pool.length === 1) return pool[0] ?? null;
  const seed = seedParts.filter((p): p is string => !!p).join('|');
  const start = seed ? fnv1a(seed) % pool.length : 0;
  if (used && used.size > 0) {
    for (let i = 0; i < pool.length; i++) {
      const p = pool[(start + i) % pool.length];
      if (p && !used.has(p.voiceId)) return p;
    }
  }
  return pool[start] ?? null;
}

/** voice_id list from voicestable → virtual env-like entries for `pickVariant`. */
function defaultPoolFromCast(
  langU: string,
  role: VoiceRole,
  gender: 'male' | 'female' | 'neutral',
): Array<{ variant: string; voiceId: string; key: string }> {
  const lang = langU.toLowerCase();
  const g = gender === 'male' ? 'male' : gender === 'female' ? 'female' : 'neutral';
  const byLang = VOICE_CAST_DEFAULTS[lang] as
    | Record<string, Record<string, readonly string[]>>
    | undefined;
  const byRole = byLang?.[role] as Record<string, readonly string[]> | undefined;
  const ids = byRole?.[g] ?? (g !== 'neutral' ? undefined : [...(byRole?.['female'] ?? []), ...byRole?.['male'] ?? []]);
  if (!ids || ids.length === 0) return [];
  return ids.map((id, i) => ({
    variant: String(i),
    voiceId: id,
    key: `VOICE_CAST_DEFAULT_${langU}_${String(role).toUpperCase()}_${g.toUpperCase()}_${i}`,
  }));
}

/**
 * Resolves a voice_id deterministically. Falls back gracefully when env
 * variables for a specific role/gender are missing.
 */
export function resolveVoice(args: ResolveVoiceArgs): VoiceResolution {
  const langU = (args.lang || 'tr').toUpperCase();
  const role = VOICE_ROLE_SET.has(args.role) ? args.role : 'narrator';
  const roleU = role.toUpperCase();
  const genderU = args.gender ? GENDER_SHORT[args.gender] : null;

  const seed = [args.storyId ?? '', args.speaker ?? '', args.archetype ?? '', args.texture ?? '', args.affect ?? ''];

  const used = args.usedVoiceIds;

  const tryPool = (matches: Array<{ variant: string; voiceId: string; key: string }>): VoiceResolution | null => {
    if (matches.length === 0) return null;
    const picked = pickVariant(matches, seed, used);
    if (!picked) return null;
    return { voice_id: picked.voiceId, source_key: picked.key };
  };

  const tryPrefix = (prefix: string): VoiceResolution | null => {
    const envMatches = listVoicesForPrefix(prefix);
    if (envMatches.length > 0) return tryPool(envMatches);
    return null;
  };

  const tryDefaultFor = (r: VoiceRole, g: 'male' | 'female' | 'neutral' | null): VoiceResolution | null => {
    const pool = defaultPoolFromCast(langU, r, g ?? 'neutral');
    return tryPool(pool);
  };

  // 1) Env: (lang, role, gender) → (lang, role) → (lang, narrator)
  const envPrefixes = [
    envKey([langU, roleU, genderU]),
    envKey([langU, roleU]),
    envKey([langU, 'NARRATOR']),
  ];
  for (const prefix of envPrefixes) {
    const hit = tryPrefix(prefix);
    if (hit) return hit;
  }

  // 2) Built-in defaults from voicestable (no matching env)
  if (args.gender) {
    const hit = tryDefaultFor(role, args.gender);
    if (hit) return hit;
  }
  const hitFemale = tryDefaultFor(role, 'female');
  if (hitFemale) return hitFemale;
  const hitMale = tryDefaultFor(role, 'male');
  if (hitMale) return hitMale;

  // 3) caregiver / guide_mentor: use narrator-class alternates in same language
  if (role === 'caregiver' || role === 'guide_mentor') {
    for (const g of [args.gender, 'female' as const, 'male' as const, 'neutral' as const]) {
      if (!g) continue;
      const hit = tryDefaultFor('narrator', g);
      if (hit) return hit;
    }
  }

  // 4) narrator: explicit default pool only (step 2 may have missed if no gender)
  if (role === 'narrator') {
    for (const g of [args.gender, 'female' as const, 'male' as const, 'neutral' as const]) {
      if (!g) continue;
      const hit = tryDefaultFor('narrator', g);
      if (hit) return hit;
    }
  }

  const fallback = Deno.env.get('ELEVENLABS_DEFAULT_VOICE_ID') || '21m00Tcm4TlvDq8ikWAM';
  return { voice_id: fallback, source_key: 'ELEVENLABS_DEFAULT_VOICE_ID' };
}

// ── Modifier → voice_settings ────────────────────────────────────────────

interface StyleCap {
  stabilityMin: number;
  stabilityMax: number;
  styleMin: number;
  styleMax: number;
  speedMin: number;
  speedMax: number;
}

const STYLE_CAP: Record<ReadAloudStyle, StyleCap> = {
  calm:      { stabilityMin: 0.55, stabilityMax: 0.85, styleMin: 0.0,  styleMax: 0.30, speedMin: 0.92, speedMax: 1.00 },
  playful:   { stabilityMin: 0.40, stabilityMax: 0.75, styleMin: 0.10, styleMax: 0.55, speedMin: 0.97, speedMax: 1.08 },
  adventure: { stabilityMin: 0.45, stabilityMax: 0.80, styleMin: 0.10, styleMax: 0.70, speedMin: 1.00, speedMax: 1.12 },
};

const TEXTURE_TO_STAB: Record<string, number> = {
  airy: 0.40,
  whispery: 0.45,
  warm: 0.65,
  bright: 0.55,
  gravelly_soft: 0.70,
};

const ENERGY_TO_STYLE: Record<string, number> = {
  low: 0.10,
  mid: 0.30,
  high: 0.55,
};

const TEMPO_TO_SPEED: Record<string, number> = {
  slow: 0.95,
  medium: 1.00,
  fast: 1.07,
};

const AFFECT_STYLE_DELTA: Record<string, number> = {
  curious: 0.05,
  playful: 0.08,
  mischievous: 0.10,
  brave: 0.05,
  wise: -0.02,
  shy: -0.03,
  gentle: -0.02,
};

const REGISTER_STYLE_DELTA: Record<string, number> = {
  formal: -0.03,
  neutral: 0,
  colloquial: 0.04,
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export interface ModifierToSettingsArgs {
  energy?: 'low' | 'mid' | 'high' | string;
  tempo?: 'slow' | 'medium' | 'fast' | string;
  texture?: string;
  affect?: string;
  register?: string;
  readAloudStyle?: ReadAloudStyle | null;
}

/** Maps voice_plan modifiers to ElevenLabs `voice_settings`, clamped by `read_aloud_style`. */
export function modifiersToVoiceSettings(
  args: ModifierToSettingsArgs = {},
): ElevenLabsVoiceSettings {
  const cap = STYLE_CAP[args.readAloudStyle ?? 'calm'] ?? STYLE_CAP.calm;

  const baseStab = TEXTURE_TO_STAB[(args.texture ?? '').toLowerCase()] ?? 0.60;
  const stability = clamp(baseStab, cap.stabilityMin, cap.stabilityMax);

  const baseStyle =
    (ENERGY_TO_STYLE[(args.energy ?? '').toLowerCase()] ?? 0.20) +
    (AFFECT_STYLE_DELTA[(args.affect ?? '').toLowerCase()] ?? 0) +
    (REGISTER_STYLE_DELTA[(args.register ?? '').toLowerCase()] ?? 0);
  const style = clamp(baseStyle, cap.styleMin, cap.styleMax);

  const baseSpeed = TEMPO_TO_SPEED[(args.tempo ?? '').toLowerCase()] ?? 1.0;
  const speed = clamp(baseSpeed, cap.speedMin, cap.speedMax);

  return {
    stability: Number(stability.toFixed(3)),
    similarity_boost: 0.75,
    style: Number(style.toFixed(3)),
    speed: Number(speed.toFixed(3)),
  };
}

const NARRATOR_CLASS_ROLES = new Set<string>(['narrator', 'caregiver', 'guide_mentor']);

/**
 * Segmented (premium) TTS only: nudges `voice_settings` so main narrator vs caregiver vs guide_mentor
 * stay audibly distinct while remaining inside `read_aloud_style` bounds.
 */
export function applyNarratorClassVoiceSettingsPatch(
  base: ElevenLabsVoiceSettings,
  args: { role: VoiceRole; readAloudStyle: ReadAloudStyle | null },
): ElevenLabsVoiceSettings {
  const { role, readAloudStyle } = args;
  if (!NARRATOR_CLASS_ROLES.has(role)) {
    return base;
  }
  const cap = STYLE_CAP[readAloudStyle ?? 'calm'] ?? STYLE_CAP.calm;
  const stability0 = base.stability ?? 0.6;
  const style0 = base.style ?? 0.2;
  const speed0 = base.speed ?? 1.0;
  const sim0 = base.similarity_boost ?? 0.75;

  let stability = stability0;
  let style = style0;
  let speed = speed0;
  let similarity = sim0;

  if (role === 'narrator') {
    style = Math.min(cap.styleMax, style + 0.03);
  } else if (role === 'caregiver') {
    style = Math.max(cap.styleMin, style - 0.05);
    speed = Math.max(cap.speedMin, speed - 0.02);
    stability = Math.min(cap.stabilityMax, stability + 0.04);
  } else {
    // guide_mentor
    style = Math.max(cap.styleMin, style - 0.1);
    speed = Math.max(cap.speedMin, speed - 0.04);
    stability = Math.min(cap.stabilityMax, stability + 0.06);
    similarity = 0.72;
  }

  return {
    stability: Number(stability.toFixed(3)),
    style: Number(style.toFixed(3)),
    speed: Number(speed.toFixed(3)),
    similarity_boost: Number(similarity.toFixed(3)),
  };
}
