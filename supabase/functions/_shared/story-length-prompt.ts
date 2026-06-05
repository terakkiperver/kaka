/**
 * Story length targets + prompt variants for Gemini story generation experiments.
 *
 * Switch at runtime (no code change): Supabase secret / local env
 * `STORY_LENGTH_PROMPT_VARIANT` = legacy | strict_min | strict_min_scaffold
 */

export type StoryLengthKey = 'short' | 'medium' | 'long';

export type StoryLengthPromptVariant = 'legacy' | 'strict_min' | 'strict_min_scaffold';

export interface StoryLengthTarget {
  label: string;
  minWords: number;
  maxWords: number;
}

export const STORY_LENGTH_TARGETS: Record<StoryLengthKey, StoryLengthTarget> = {
  short: { label: 'short', minWords: 350, maxWords: 450 },
  medium: { label: 'medium', minWords: 750, maxWords: 850 },
  long: { label: 'long', minWords: 1150, maxWords: 1250 },
};

const VARIANT_ALIASES: Record<string, StoryLengthPromptVariant> = {
  legacy: 'legacy',
  approx: 'legacy',
  strict_min: 'strict_min',
  strict: 'strict_min',
  strict_min_scaffold: 'strict_min_scaffold',
  scaffold: 'strict_min_scaffold',
};

export function resolveStoryLengthKey(raw: string | null | undefined): StoryLengthKey {
  const k = (raw ?? 'medium').trim().toLowerCase();
  if (k === 'short' || k === 'medium' || k === 'long') return k;
  return 'medium';
}

export function getStoryLengthPromptVariant(): StoryLengthPromptVariant {
  const raw = (typeof Deno !== 'undefined' ? Deno.env.get('STORY_LENGTH_PROMPT_VARIANT') : undefined)
    ?.trim()
    .toLowerCase();
  if (!raw) return 'strict_min';
  return VARIANT_ALIASES[raw] ?? 'strict_min';
}

function targetFor(length: string): StoryLengthTarget {
  return STORY_LENGTH_TARGETS[resolveStoryLengthKey(length)];
}

function resolveVariant(override?: StoryLengthPromptVariant): StoryLengthPromptVariant {
  return override ?? getStoryLengthPromptVariant();
}

/** One line under Preferences — length band + variant hint. */
export function buildStoryLengthPreferenceLine(
  length: string,
  variantOverride?: StoryLengthPromptVariant,
): string {
  const t = targetFor(length);
  const variant = resolveVariant(variantOverride);
  if (variant === 'legacy') {
    return `- Desired length: ${t.label} (approximately ${t.minWords}-${t.maxWords} words)`;
  }
  return (
    `- Desired length: ${t.label} (target ${t.minWords}-${t.maxWords} words; ` +
    `minimum ${t.minWords} required in "story_text")`
  );
}

/** Requirements block appended after core story rules. */
export function buildStoryLengthRequirementsBlock(
  length: string,
  variantOverride?: StoryLengthPromptVariant,
): string {
  const t = targetFor(length);
  const variant = resolveVariant(variantOverride);

  if (variant === 'legacy') {
    return `Story length:
- Aim for approximately ${t.minWords}-${t.maxWords} words in "story_text".`;
  }

  const base = [
    'Story length (mandatory — highest priority after child safety):',
    `- "story_text" MUST contain at least ${t.minWords} words and SHOULD stay within ${t.minWords}-${t.maxWords}.`,
    '- Count words in "story_text" ONLY. Tags in "story_text_tts" (e.g. <slow>, <whisper>) do NOT count.',
    '- Do NOT finish early: if you are below the minimum, add more narration paragraphs and dialogue until you reach it.',
    '- Dialogue is required, but total word count takes priority over keeping the story short.',
  ];

  if (variant === 'strict_min_scaffold') {
    const scaffold =
      t.label === 'short'
        ? [
            '- Structure for short: 4-5 paragraphs separated by blank lines; each paragraph at least 3-4 full sentences.',
            '- Three beats: opening problem → middle attempt(s) → warm resolution.',
          ]
        : t.label === 'medium'
        ? [
            '- Structure for medium: 6-8 paragraphs; each paragraph at least 4 sentences; clear mid-story development.',
          ]
        : [
            '- Structure for long: 9-12 paragraphs; richer middle act with at least two small setbacks before resolution.',
          ];
    base.push(...scaffold);
  }

  return base.join('\n');
}

/** For generation_prompts audit. */
export function storyLengthPromptMeta(length: string): {
  variant: StoryLengthPromptVariant;
  length: StoryLengthKey;
  min_words: number;
  max_words: number;
} {
  const key = resolveStoryLengthKey(length);
  const t = STORY_LENGTH_TARGETS[key];
  return {
    variant: getStoryLengthPromptVariant(),
    length: key,
    min_words: t.minWords,
    max_words: t.maxWords,
  };
}
