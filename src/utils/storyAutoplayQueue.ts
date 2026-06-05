import type { Story } from '../types';
import { isBundledReadyStory } from '../data/readyStoryAssets';

export const STORY_AUTOPLAY_MAX_TOTAL = 5;

/** Created stories can autoplay only when narration is finalized and visible. */
export function isPlayableCreatedStory(story: Story): boolean {
  if (story.story_id.startsWith('mock-story-')) return false;
  if (story.story_id.startsWith('ready-')) return false;
  if (story.audio_skipped) return false;
  const lang = (story as Story & { content_language?: string }).content_language;
  if (lang === 'es') return false;
  return Boolean(story.audio_url) || story.media_status === 'ready';
}

/** Ready stories can autoplay only when their narration is bundled in the app. */
export function isPlayableReadyStory(story: Story): boolean {
  return isBundledReadyStory(story.story_id);
}

/**
 * Build the autoplay queue (story ids) that follows the currently playing story.
 *
 * Priority:
 *   1. Created favorites
 *   2. Ready favorites (bundled only)
 *   3. Remaining created stories
 *   4. Remaining ready stories (bundled only)
 *
 * The current story is excluded and never duplicated. `maxTotal` counts the
 * current story, so the queue holds at most `maxTotal - 1` ids.
 */
export function buildStoryAutoplayQueue(opts: {
  currentStoryId: string;
  createdStories: Story[];
  readyStories: Story[];
  isCreatedFavorite: (id: string) => boolean;
  isReadyFavorite: (id: string) => boolean;
  maxTotal?: number;
}): string[] {
  const {
    currentStoryId,
    createdStories,
    readyStories,
    isCreatedFavorite,
    isReadyFavorite,
    maxTotal = STORY_AUTOPLAY_MAX_TOTAL,
  } = opts;

  const slots = Math.max(0, maxTotal - 1);
  if (slots === 0) return [];

  const playableCreated = createdStories.filter(isPlayableCreatedStory);
  const playableReady = readyStories.filter(isPlayableReadyStory);

  const phases: Story[][] = [
    playableCreated.filter((s) => isCreatedFavorite(s.story_id)),
    playableReady.filter((s) => isReadyFavorite(s.story_id)),
    playableCreated.filter((s) => !isCreatedFavorite(s.story_id)),
    playableReady.filter((s) => !isReadyFavorite(s.story_id)),
  ];

  const queue: string[] = [];
  const seen = new Set<string>([currentStoryId]);

  for (const phase of phases) {
    for (const story of phase) {
      if (queue.length >= slots) return queue;
      if (seen.has(story.story_id)) continue;
      seen.add(story.story_id);
      queue.push(story.story_id);
    }
  }

  return queue;
}
