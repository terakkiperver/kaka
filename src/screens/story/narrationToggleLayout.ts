/** Matches `scrollContent.paddingHorizontal` on StoryFormScreen / CustomizeStoryScreen. */
export const STORY_SCROLL_PADDING_X = 24;

/** Inline stretch narration toggle: former 66% row width minus 6px. */
export function narrationStretchToggleWidth(screenWidth: number): number {
  const inner = screenWidth - STORY_SCROLL_PADDING_X * 2;
  return Math.max(158, Math.floor(inner * 0.66 - 6));
}
