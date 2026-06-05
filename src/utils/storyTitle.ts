import type { TFunction } from 'i18next';
import type { Story } from '../types';

/**
 * Prefer API `title`; else first sentence / line of `story_text` for older records.
 */
export function getStoryDisplayTitle(
  story: Story,
  t: TFunction,
  options?: { maxLen?: number; emptyKey?: string }
): string {
  const maxLen = options?.maxLen ?? 72;
  const emptyKey = options?.emptyKey ?? 'storyLibrary.cardTitleFallback';
  const raw = story.title?.trim();
  if (raw) {
    return raw.slice(0, maxLen);
  }
  const fromBody = story.story_text.split(/[.!?]/)[0]?.trim().slice(0, maxLen);
  return fromBody || t(emptyKey);
}
