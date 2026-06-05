#!/usr/bin/env node
/**
 * Premade narrator catalog for the story TTS pipeline.
 *
 * Mirrors src/constants/voiceCatalog.ts (the UI Account narrator picker):
 * 3 female + 3 male premade ElevenLabs voices per language. Keep in sync.
 */

/** @typedef {{ voiceId: string, premadeName: string, displayName: string, gender: 'male'|'female' }} PremadeNarrator */

/** @type {Record<string, PremadeNarrator[]>} */
export const PREMADE_NARRATORS = {
  tr: [
    { voiceId: 'hpp4J3VqNfWAUOO0d1Us', premadeName: 'Bella', displayName: 'Maya', gender: 'female' },
    { voiceId: 'iP95p4xoKVk53GoZ742B', premadeName: 'Chris', displayName: 'Sinan', gender: 'male' },
    { voiceId: 'pFZP5JQG7iQjIQuC4Bku', premadeName: 'Lily', displayName: 'Ada', gender: 'female' },
    { voiceId: 'cgSgspJ2msm6clMCkdW9', premadeName: 'Jessica', displayName: 'Defne', gender: 'female' },
    { voiceId: 'onwK4e9ZLuTAKqWW03F9', premadeName: 'Daniel', displayName: 'Uras', gender: 'male' },
    { voiceId: 'bIHbv24MWmeRgasZH58o', premadeName: 'Will', displayName: 'Ogeday', gender: 'male' },
  ],
  en: [
    { voiceId: 'hpp4J3VqNfWAUOO0d1Us', premadeName: 'Bella', displayName: 'Grace', gender: 'female' },
    { voiceId: 'pqHfZKP75CvOlQylNhV4', premadeName: 'Bill', displayName: 'Ben', gender: 'male' },
    { voiceId: 'pFZP5JQG7iQjIQuC4Bku', premadeName: 'Lily', displayName: 'Daphne', gender: 'female' },
    { voiceId: 'EXAVITQu4vr4xnSDxMaL', premadeName: 'Sarah', displayName: 'Hannah', gender: 'female' },
    { voiceId: 'N2lVS1w4EtoT3dr4eOWO', premadeName: 'Callum', displayName: 'Colin', gender: 'male' },
    { voiceId: 'SOYHLrjzK2X1ezoPC6cr', premadeName: 'Harry', displayName: 'Harold', gender: 'male' },
  ],
  de: [
    { voiceId: 'pFZP5JQG7iQjIQuC4Bku', premadeName: 'Lily', displayName: 'Lilli', gender: 'female' },
    { voiceId: 'TX3LPaxmHKxFdv7VOQHJ', premadeName: 'Liam', displayName: 'Lukas', gender: 'male' },
    { voiceId: 'EXAVITQu4vr4xnSDxMaL', premadeName: 'Sarah', displayName: 'Sara', gender: 'female' },
    { voiceId: 'Xb7hH8MSUJpSbSDYk0k2', premadeName: 'Alice', displayName: 'Elise', gender: 'female' },
    { voiceId: 'onwK4e9ZLuTAKqWW03F9', premadeName: 'Daniel', displayName: 'Elias', gender: 'male' },
    { voiceId: 'JBFqnCBsd6RMkjVDRZzb', premadeName: 'George', displayName: 'Georg', gender: 'male' },
  ],
  es: [
    { voiceId: 'hpp4J3VqNfWAUOO0d1Us', premadeName: 'Bella', displayName: 'Belén', gender: 'female' },
    { voiceId: 'iP95p4xoKVk53GoZ742B', premadeName: 'Chris', displayName: 'Cristian', gender: 'male' },
    { voiceId: 'XrExE9yKIg1WjnnlVkGX', premadeName: 'Matilda', displayName: 'Matilde', gender: 'female' },
    { voiceId: 'pFZP5JQG7iQjIQuC4Bku', premadeName: 'Lily', displayName: 'Lía', gender: 'female' },
    { voiceId: 'N2lVS1w4EtoT3dr4eOWO', premadeName: 'Callum', displayName: 'Gael', gender: 'male' },
    { voiceId: 'bIHbv24MWmeRgasZH58o', premadeName: 'Will', displayName: 'Guillermo', gender: 'male' },
  ],
};

/** Returns the premade narrator list for a language (defaults to tr). */
export function getPremadeNarrators(lang) {
  return PREMADE_NARRATORS[(lang || 'tr').toLowerCase()] ?? PREMADE_NARRATORS.tr;
}

/**
 * Resolves a premade narrator by voice_id or display/premade name.
 * Falls back to the first voice in the language (the UI default).
 *
 * @param {string} lang
 * @param {{ voiceId?: string, displayName?: string }} [opts]
 * @returns {PremadeNarrator}
 */
export function resolvePremadeVoice(lang, opts = {}) {
  const list = getPremadeNarrators(lang);
  if (opts.voiceId) {
    const byId = list.find((v) => v.voiceId === opts.voiceId);
    if (byId) return byId;
    // Unknown id: still honour it (e.g. a custom voice), synthesise a minimal entry.
    return { voiceId: opts.voiceId, premadeName: opts.voiceId, displayName: opts.voiceId, gender: 'female' };
  }
  if (opts.displayName) {
    const needle = opts.displayName.trim().toLowerCase();
    const byName = list.find(
      (v) => v.displayName.toLowerCase() === needle || v.premadeName.toLowerCase() === needle,
    );
    if (byName) return byName;
  }
  return list[0];
}
