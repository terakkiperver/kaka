/**
 * Validates `story_text_tts` from the LLM: xAI Grok TTS whitelist tags only, and wording must
 * match plain `story_text` after stripping controls.
 * @see https://docs.x.ai/developers/model-capabilities/audio/text-to-speech
 */

/** Wrapping tags (opening/closing pairs). */
export const GROK_TTS_ALLOWED_WRAPPING_TAGS = [
  'slow',
  'soft',
  'decrease-intensity',
  'whisper',
  'emphasis',
  'loud',
] as const;

/** Inline speech tags at a point in the text. */
export const GROK_TTS_ALLOWED_INLINE_TAGS = [
  'pause',
  'long-pause',
  'laugh',
  'sigh',
] as const;

export type GrokTtsWrappingTag = (typeof GROK_TTS_ALLOWED_WRAPPING_TAGS)[number];
export type GrokTtsInlineTag = (typeof GROK_TTS_ALLOWED_INLINE_TAGS)[number];

const WRAPPING_SET = new Set<string>(GROK_TTS_ALLOWED_WRAPPING_TAGS);
const INLINE_SET = new Set<string>(GROK_TTS_ALLOWED_INLINE_TAGS);

const INLINE_TAG_RE = /\[([^\]]+)\]/g;
const XML_TAG_RE = /<\s*\/?\s*([a-z][a-z0-9_-]*)\s*>/gi;

/** Dialogue quote glyphs ignored when comparing story_text vs stripped story_text_tts. */
const DIALOGUE_QUOTE_CHARS_RE = /["""''«»„‚‹›‛‟`´]/g;

/**
 * Normalizes text for story_text vs story_text_tts wording checks.
 * Strips dialogue quotes so display text (with marks) can match TTS text (often without).
 */
export function normalizedForGrokPairCompare(text: string): string {
  return text
    .replace(DIALOGUE_QUOTE_CHARS_RE, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Strips all whitelisted Grok control tokens (nested wrapping supported via multi-pass).
 */
export function stripAllowedGrokControls(raw: string): string {
  let s = raw;

  for (const tag of GROK_TTS_ALLOWED_INLINE_TAGS) {
    s = s.replace(new RegExp(`\\[\\s*${escapeRegExp(tag)}\\s*\\]`, 'gi'), ' ');
  }

  for (let pass = 0; pass < 12; pass++) {
    let changed = false;
    for (const tag of GROK_TTS_ALLOWED_WRAPPING_TAGS) {
      const re = new RegExp(`<\\s*/?\\s*${escapeRegExp(tag)}\\s*>`, 'gi');
      const next = s.replace(re, '');
      if (next !== s) {
        s = next;
        changed = true;
      }
    }
    if (!changed) break;
  }

  return s.replace(/\s+/g, ' ').trim();
}

/**
 * Returns false if any `[...]` or `<...>` uses a tag name outside the whitelist.
 */
export function assertOnlyAllowedGrokMarkup(text: string): boolean {
  return firstDisallowedGrokTag(text) === null;
}

/** First non-whitelist tag name in `[...]` or `<...>`, for validation logs. */
export function firstDisallowedGrokTag(text: string): string | null {
  const t = (text || '').trim();
  if (!t) return null;

  for (const m of t.matchAll(INLINE_TAG_RE)) {
    const name = (m[1] ?? '').trim().toLowerCase();
    if (!INLINE_SET.has(name)) return name || '?';
  }

  for (const m of t.matchAll(XML_TAG_RE)) {
    const name = (m[1] ?? '').trim().toLowerCase();
    if (!WRAPPING_SET.has(name)) return name || '?';
  }

  return null;
}

export type StoryTextTtsFailReason =
  | 'ok'
  | 'empty_plain'
  | 'missing_raw_tts'
  | 'disallowed_markup'
  | 'wording_mismatch';

export interface StoryTextTtsValidationLog {
  ok: boolean;
  reason: StoryTextTtsFailReason;
  plain_chars?: number;
  raw_tts_chars?: number;
  disallowed_tag?: string;
  /** Truncated normalized plain text (wording_mismatch only). */
  preview_plain_norm?: string;
  /** Truncated normalized TTS after tag strip (wording_mismatch only). */
  preview_tts_norm?: string;
}

const VALIDATION_PREVIEW_CHARS = 120;

function previewNormalized(text: string): string {
  return normalizedForGrokPairCompare(text).slice(0, VALIDATION_PREVIEW_CHARS);
}

/**
 * Validates `story_text_tts` and returns a structured log (for Edge logs + `generation_prompts`).
 */
export function diagnoseStoryTextTtsPair(
  plainStory: string,
  rawTts: string | null | undefined,
): StoryTextTtsValidationLog & { value: string | null } {
  const plain = (plainStory || '').trim();
  if (!plain) {
    return { ok: false, reason: 'empty_plain', value: null };
  }

  const tts = (rawTts ?? '').trim();
  if (!tts) {
    return {
      ok: false,
      reason: 'missing_raw_tts',
      plain_chars: plain.length,
      raw_tts_chars: 0,
      value: null,
    };
  }

  const disallowed = firstDisallowedGrokTag(tts);
  if (disallowed) {
    return {
      ok: false,
      reason: 'disallowed_markup',
      plain_chars: plain.length,
      raw_tts_chars: tts.length,
      disallowed_tag: disallowed,
      value: null,
    };
  }

  const remainder = stripAllowedGrokControls(tts);
  const plainNorm = normalizedForGrokPairCompare(plain);
  const ttsNorm = normalizedForGrokPairCompare(remainder);
  if (ttsNorm !== plainNorm) {
    return {
      ok: false,
      reason: 'wording_mismatch',
      plain_chars: plain.length,
      raw_tts_chars: tts.length,
      preview_plain_norm: previewNormalized(plain),
      preview_tts_norm: previewNormalized(remainder),
      value: null,
    };
  }

  return {
    ok: true,
    reason: 'ok',
    plain_chars: plain.length,
    raw_tts_chars: tts.length,
    value: tts,
  };
}

/** Comma-separated tag names for LLM prompts (single source of truth). */
export function grokTtsAllowedTagsPromptSummary(): string {
  const wrap = GROK_TTS_ALLOWED_WRAPPING_TAGS.map((t) => `<${t}>…</${t}>`).join(', ');
  const inline = GROK_TTS_ALLOWED_INLINE_TAGS.map((t) => `[${t}]`).join(', ');
  return `wrapping: ${wrap}; inline: ${inline}`;
}

/**
 * Returns validated `story_text_tts` or null if missing, unknown tags, or wording mismatch vs plain story.
 */
export function validateStoryTextTtsPair(plainStory: string, rawTts: string | null | undefined): string | null {
  return diagnoseStoryTextTtsPair(plainStory, rawTts).value;
}
