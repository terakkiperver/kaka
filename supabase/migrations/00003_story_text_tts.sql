-- TTS narration text (Fish emotion tags, etc.) persisted alongside display story_text.
ALTER TABLE public.stories
  ADD COLUMN story_text_tts TEXT;

COMMENT ON COLUMN public.stories.story_text_tts IS 'Narration input for TTS (e.g. Fish tags); display text remains in story_text.';
