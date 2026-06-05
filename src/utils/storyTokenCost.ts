/**
 * Veni token costs for story generation (shown in UI + pre-check vs balance).
 * Authoritative debit: Supabase Edge `generate-story-*` (`spend_tokens`).
 *
 * Must match `_shared/veni-token-cost.ts`:
 *
 * |                    | short | medium | long |
 * |--------------------|-------|--------|------|
 * | Narration off      | 2     | 3      | 4    |
 * | Grok (low tier)    | 3     | 5      | 8    |
 * | Fish clone         | 6     | 10     | 15   |
 * | ElevenLabs (premium, ~2× Fish) | 12 | 20 | 30 |
 */

const NO_NARRATION: readonly [number, number, number] = [2, 3, 4];
const GROK_NARRATION: readonly [number, number, number] = [3, 5, 8];
/** Premium (`generate-story-high` + ElevenLabs); ~2× Fish. */
const ELEVENLABS_NARRATION: readonly [number, number, number] = [12, 20, 30];
const FISH_NARRATION: readonly [number, number, number] = [6, 10, 15];

function lengthIndex(length: 'short' | 'medium' | 'long'): 0 | 1 | 2 {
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

export function getStoryGenerationTokenCost(
  length: 'short' | 'medium' | 'long',
  includeNarration: boolean,
  /** `high` ⇒ ElevenLabs path; billed separately from Grok. */
  quality: 'low' | 'high' = 'low',
  useClonedNarrationVoice = false,
): number {
  const i = lengthIndex(length);

  if (!includeNarration) return NO_NARRATION[i];

  if (useClonedNarrationVoice) return FISH_NARRATION[i];

  return quality === 'high' ? ELEVENLABS_NARRATION[i] : GROK_NARRATION[i];
}
