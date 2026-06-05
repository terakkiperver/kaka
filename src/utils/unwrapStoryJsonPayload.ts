import type { Story } from '../types';

/** When the LLM response was stored as raw JSON, extract title + story_text for the reader. */
export function unwrapStoryJsonPayload(story: Story): Story {
  const raw = story.story_text?.trim() ?? '';
  if (!raw.startsWith('{')) return story;

  const tryParse = (text: string): Story | null => {
    try {
      const data = JSON.parse(text) as Record<string, unknown>;
      const st = typeof data.story_text === 'string' ? data.story_text.trim() : '';
      if (!st) return null;
      const title =
        typeof data.title === 'string' && data.title.trim()
          ? data.title.trim().slice(0, 200)
          : story.title && story.title !== '{' && story.title.length > 2
            ? story.title
            : st.split(/\n/)[0]?.slice(0, 120) || story.title;
      return { ...story, title, story_text: st };
    } catch {
      return null;
    }
  };

  const direct = tryParse(raw);
  if (direct) return direct;

  const fence = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  if (fence !== raw) {
    const fenced = tryParse(fence);
    if (fenced) return fenced;
  }

  return story;
}
