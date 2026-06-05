import type { StoryLength } from './types.ts';

/** `generate-story-*` narration stack for Veni debit (distinct from ElevenLabs / Grok cost rows). */
export type NarrationVeniProvider = 'grok' | 'elevenlabs' | 'fish';

/**
 * Veni token costs for story generation.
 * Must stay in sync with `src/utils/storyTokenCost.ts`.
 *
 * Cols: short | medium | long
 * - No narration: 2 | 3 | 4
 * - Grok: 3 | 5 | 8
 * - Fish clone: 6 | 10 | 15
 * - ElevenLabs: 12 | 20 | 30 (= 2 × Fish)
 */
const NO_NARRATION: readonly [number, number, number] = [2, 3, 4];
/** xAI Grok (`generate-story-low`). */
const GROK_NARRATION: readonly [number, number, number] = [3, 5, 8];
/** ElevenLabs (`generate-story-high`): most expensive narration tier (~2× Fish). */
const ELEVENLABS_NARRATION: readonly [number, number, number] = [12, 20, 30];
/** Fish S2-Pro clone (`generate-story-clone`). */
const FISH_NARRATION: readonly [number, number, number] = [6, 10, 15];

function lengthIndex(length: StoryLength): 0 | 1 | 2 {
  switch (length) {
    case 'short':
      return 0;
    case 'medium':
      return 1;
    case 'long':
      return 2;
    default:
      return 1;
  }
}

function normalizeLength(raw: StoryLength | string | null | undefined): StoryLength {
  if (raw === 'short' || raw === 'medium' || raw === 'long') return raw;
  return 'medium';
}

/**
 * Resolved cost deducted by `generate-story-*` Edge (via `spend_tokens`).
 */
export function resolveVeniStoryGenerationCost(opts: {
  length: StoryLength | string | null | undefined;
  includeNarration: boolean;
  /** Required when narration is enabled. */
  narrationProvider?: NarrationVeniProvider;
}): number {
  const len = normalizeLength(opts.length ?? undefined);
  const i = lengthIndex(len);

  if (!opts.includeNarration) return NO_NARRATION[i];

  switch (opts.narrationProvider) {
    case 'fish':
      return FISH_NARRATION[i];
    case 'elevenlabs':
      return ELEVENLABS_NARRATION[i];
    case 'grok':
    default:
      return GROK_NARRATION[i];
  }
}
