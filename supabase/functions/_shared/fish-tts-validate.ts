/**
 * Validates Fish S2-Pro-style `story_text_fish_tts`: wording must match plain `story_text`
 * after stripping `[...]` natural-language tags. No S1 `(tag)` whitelist.
 */

const BRACKET_TAG = /\[[^\]]*\]/g;

function normalizedForCompare(text: string): string {
  return text.replace(/\s+/g, ' ').trim().toLowerCase();
}

/** Removes S2-style `[ ... ]` segments (non-nested; repeated until stable). */
function stripFishBracketTags(raw: string): string {
  let s = raw;
  let prev = '';
  while (s !== prev) {
    prev = s;
    s = s.replace(BRACKET_TAG, ' ');
  }
  return s.replace(/\s+/g, ' ').trim();
}

/**
 * Structural checks: no stray `]` without `[`, no empty `[]`, limit runaway tag density.
 */
function hasBrokenBracketStructure(tts: string): boolean {
  if (!tts.includes('[') && !tts.includes(']')) return false;
  let depth = 0;
  for (const ch of tts) {
    if (ch === '[') {
      depth += 1;
      if (depth > 1) return true;
    } else if (ch === ']') {
      depth -= 1;
      if (depth < 0) return true;
    }
  }
  if (depth !== 0) return true;
  if (/\[\s*\]/.test(tts)) return true;
  const tags = tts.match(BRACKET_TAG) ?? [];
  const strippedLen = stripFishBracketTags(tts).length || 1;
  if (tags.length > 0 && tags.length > strippedLen / 8) return true;
  return false;
}

/**
 * Returns validated `story_text_fish_tts` or null if missing, broken structure, or wording mismatch.
 */
export function validateFishStoryTextPair(plainStory: string, rawFishTts: string | null | undefined): string | null {
  const plain = (plainStory || '').trim();
  if (!plain) return null;

  const tts = (rawFishTts ?? '').trim();
  if (!tts) return null;

  if (hasBrokenBracketStructure(tts)) return null;

  const remainder = stripFishBracketTags(tts);
  if (normalizedForCompare(remainder) !== normalizedForCompare(plain)) {
    return null;
  }

  return tts;
}
