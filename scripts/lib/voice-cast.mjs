#!/usr/bin/env node
/**
 * Shared voice-casting helpers for the story TTS pipeline.
 *
 * Ports the runtime-relevant parts of:
 *   supabase/functions/_shared/voice-cast-defaults.gen.ts  (voice pools)
 *   supabase/functions/_shared/voice-role-map.ts           (resolveVoice + voice_settings)
 *
 * The cast pools are read from the .gen.ts file at runtime (the object literal is
 * pure JSON) so this stays in sync with the source without copying voice ids.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..', '..');
const CAST_DEFAULTS_TS = path.join(
  ROOT,
  'supabase',
  'functions',
  '_shared',
  'voice-cast-defaults.gen.ts',
);

/** Whitelisted technical roles (mirrors prompts.ts VOICE_ROLE_WHITELIST). */
export const VOICE_ROLE_WHITELIST = [
  'narrator',
  'child_hero',
  'child_peer',
  'caregiver',
  'guide_mentor',
  'magical_being',
  'animal_small',
  'animal_large',
  'comic_sidekick',
  'trickster',
  'tense_but_safe',
];

const VOICE_ROLE_SET = new Set(VOICE_ROLE_WHITELIST);

/** Hard fallback (Rachel) — matches voice-role-map.ts. */
export const FALLBACK_VOICE_ID = '21m00Tcm4TlvDq8ikWAM';

/**
 * Reads `voice-cast-defaults.gen.ts` and extracts the embedded JSON object.
 * The file shape is: `export const VOICE_CAST_DEFAULTS: ... = { ...json... } as const;`
 */
export function loadVoiceCastDefaults() {
  const src = fs.readFileSync(CAST_DEFAULTS_TS, 'utf8');
  const start = src.indexOf('{');
  const end = src.lastIndexOf('}');
  if (start < 0 || end < 0 || end <= start) {
    throw new Error(`Could not parse voice cast defaults from ${CAST_DEFAULTS_TS}`);
  }
  const jsonText = src.slice(start, end + 1);
  return JSON.parse(jsonText);
}

const GENDER_SHORT = { male: 'M', female: 'F', neutral: 'N' };

function envKey(parts) {
  return ['ELEVENLABS_VOICE', ...parts.filter(Boolean)].join('_').toUpperCase();
}

/** Reads ELEVENLABS_VOICE_* keys from process.env matching a prefix. */
function listVoicesForPrefix(prefix) {
  const out = [];
  for (const [key, value] of Object.entries(process.env)) {
    if (!key.startsWith(prefix) || !value) continue;
    if (key === prefix) {
      out.push({ variant: '', voiceId: value, key });
    } else if (key.startsWith(`${prefix}_`)) {
      out.push({ variant: key.slice(prefix.length + 1), voiceId: value, key });
    }
  }
  return out;
}

/** Tiny deterministic 32-bit hash (FNV-1a) for variant selection. */
function fnv1a(input) {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
  }
  return h >>> 0;
}

function pickVariant(pool, seedParts, used) {
  if (pool.length === 0) return null;
  if (pool.length === 1) return pool[0] ?? null;
  const seed = seedParts.filter(Boolean).join('|');
  const start = seed ? fnv1a(seed) % pool.length : 0;
  if (used && used.size > 0) {
    for (let i = 0; i < pool.length; i++) {
      const p = pool[(start + i) % pool.length];
      if (p && !used.has(p.voiceId)) return p;
    }
  }
  return pool[start] ?? null;
}

function defaultPoolFromCast(castDefaults, langU, role, gender) {
  const lang = langU.toLowerCase();
  const g = gender === 'male' ? 'male' : gender === 'female' ? 'female' : 'neutral';
  const byLang = castDefaults[lang];
  const byRole = byLang?.[role];
  const ids =
    byRole?.[g] ??
    (g !== 'neutral'
      ? undefined
      : [...(byRole?.['female'] ?? []), ...(byRole?.['male'] ?? [])]);
  if (!ids || ids.length === 0) return [];
  return ids.map((id, i) => ({
    variant: String(i),
    voiceId: id,
    key: `VOICE_CAST_DEFAULT_${langU}_${String(role).toUpperCase()}_${g.toUpperCase()}_${i}`,
  }));
}

/**
 * Resolves a voice_id deterministically from env overrides → cast pools → fallback.
 * Port of voice-role-map.ts resolveVoice (Deno.env → process.env).
 *
 * @param {object} args
 * @param {object} args.castDefaults result of loadVoiceCastDefaults()
 * @param {string} args.lang
 * @param {string} args.role
 * @param {'male'|'female'|'neutral'} [args.gender]
 * @param {string} [args.speaker]
 * @param {Set<string>} [args.usedVoiceIds]
 * @returns {{ voice_id: string, source_key: string }}
 */
export function resolveVoice(args) {
  const castDefaults = args.castDefaults;
  const langU = (args.lang || 'tr').toUpperCase();
  const role = VOICE_ROLE_SET.has(args.role) ? args.role : 'narrator';
  const roleU = role.toUpperCase();
  const genderU = args.gender ? GENDER_SHORT[args.gender] : null;
  const seed = [args.speaker ?? '', args.archetype ?? '', args.texture ?? '', args.affect ?? ''];
  const used = args.usedVoiceIds;

  const tryPool = (matches) => {
    if (matches.length === 0) return null;
    const picked = pickVariant(matches, seed, used);
    if (!picked) return null;
    return { voice_id: picked.voiceId, source_key: picked.key };
  };

  const tryPrefix = (prefix) => {
    const envMatches = listVoicesForPrefix(prefix);
    if (envMatches.length > 0) return tryPool(envMatches);
    return null;
  };

  const tryDefaultFor = (r, g) => tryPool(defaultPoolFromCast(castDefaults, langU, r, g ?? 'neutral'));

  // 1) Env overrides: (lang, role, gender) → (lang, role) → (lang, narrator)
  for (const prefix of [envKey([langU, roleU, genderU]), envKey([langU, roleU]), envKey([langU, 'NARRATOR'])]) {
    const hit = tryPrefix(prefix);
    if (hit) return hit;
  }

  // 2) Built-in cast pools
  if (args.gender) {
    const hit = tryDefaultFor(role, args.gender);
    if (hit) return hit;
  }
  const hitFemale = tryDefaultFor(role, 'female');
  if (hitFemale) return hitFemale;
  const hitMale = tryDefaultFor(role, 'male');
  if (hitMale) return hitMale;

  // 3) caregiver / guide_mentor → narrator-class alternates
  if (role === 'caregiver' || role === 'guide_mentor') {
    for (const g of [args.gender, 'female', 'male', 'neutral']) {
      if (!g) continue;
      const hit = tryDefaultFor('narrator', g);
      if (hit) return hit;
    }
  }

  // 4) narrator explicit pool
  if (role === 'narrator') {
    for (const g of [args.gender, 'female', 'male', 'neutral']) {
      if (!g) continue;
      const hit = tryDefaultFor('narrator', g);
      if (hit) return hit;
    }
  }

  const fallback = process.env.ELEVENLABS_DEFAULT_VOICE_ID || FALLBACK_VOICE_ID;
  return { voice_id: fallback, source_key: 'ELEVENLABS_DEFAULT_VOICE_ID' };
}

// ── voice_settings (port of voice-role-map.ts) ───────────────────────────

const STYLE_CAP = {
  calm: { stabilityMin: 0.55, stabilityMax: 0.85, styleMin: 0.0, styleMax: 0.3, speedMin: 0.92, speedMax: 1.0 },
  playful: { stabilityMin: 0.4, stabilityMax: 0.75, styleMin: 0.1, styleMax: 0.55, speedMin: 0.97, speedMax: 1.08 },
  adventure: { stabilityMin: 0.45, stabilityMax: 0.8, styleMin: 0.1, styleMax: 0.7, speedMin: 1.0, speedMax: 1.12 },
};

const TEXTURE_TO_STAB = { airy: 0.4, whispery: 0.45, warm: 0.65, bright: 0.55, gravelly_soft: 0.7 };
const ENERGY_TO_STYLE = { low: 0.1, mid: 0.3, high: 0.55 };
const TEMPO_TO_SPEED = { slow: 0.95, medium: 1.0, fast: 1.07 };
const AFFECT_STYLE_DELTA = { curious: 0.05, playful: 0.08, mischievous: 0.1, brave: 0.05, wise: -0.02, shy: -0.03, gentle: -0.02 };
const REGISTER_STYLE_DELTA = { formal: -0.03, neutral: 0, colloquial: 0.04 };

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function modifiersToVoiceSettings(args = {}) {
  const cap = STYLE_CAP[args.readAloudStyle ?? 'calm'] ?? STYLE_CAP.calm;
  const baseStab = TEXTURE_TO_STAB[(args.texture ?? '').toLowerCase()] ?? 0.6;
  const stability = clamp(baseStab, cap.stabilityMin, cap.stabilityMax);
  const baseStyle =
    (ENERGY_TO_STYLE[(args.energy ?? '').toLowerCase()] ?? 0.2) +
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

const NARRATOR_CLASS_ROLES = new Set(['narrator', 'caregiver', 'guide_mentor']);

export function applyNarratorClassVoiceSettingsPatch(base, { role, readAloudStyle }) {
  if (!NARRATOR_CLASS_ROLES.has(role)) return base;
  const cap = STYLE_CAP[readAloudStyle ?? 'calm'] ?? STYLE_CAP.calm;
  let stability = base.stability ?? 0.6;
  let style = base.style ?? 0.2;
  let speed = base.speed ?? 1.0;
  let similarity = base.similarity_boost ?? 0.75;

  if (role === 'narrator') {
    style = Math.min(cap.styleMax, style + 0.03);
  } else if (role === 'caregiver') {
    style = Math.max(cap.styleMin, style - 0.05);
    speed = Math.max(cap.speedMin, speed - 0.02);
    stability = Math.min(cap.stabilityMax, stability + 0.04);
  } else {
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

/** Composite helper: role + style → final voice_settings (with use_speaker_boost). */
export function voiceSettingsForRole(role, readAloudStyle) {
  const base = modifiersToVoiceSettings({ readAloudStyle });
  const patched = applyNarratorClassVoiceSettingsPatch(base, { role, readAloudStyle });
  return { ...patched, use_speaker_boost: true };
}
