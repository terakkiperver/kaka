-- Fish Audio S2-Pro narration string (parallel to display `story_text`; separate from Grok `story_text_tts`).
ALTER TABLE public.stories
  ADD COLUMN IF NOT EXISTS story_text_fish_tts TEXT;

COMMENT ON COLUMN public.stories.story_text_fish_tts IS 'Fish S2-Pro TTS input with optional [natural language] tags; used with cloned low-quality narration. Display text remains in story_text.';
