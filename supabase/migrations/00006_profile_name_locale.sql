-- Profile name pronunciation locale.
-- Used to inform TTS pronunciation hints when the child's name belongs to a
-- language different from the story's narration language (e.g. a Turkish name
-- read aloud in an English story).
ALTER TABLE public.profiles
  ADD COLUMN name_locale TEXT
  CHECK (name_locale IN ('tr', 'en', 'de', 'es'));

COMMENT ON COLUMN public.profiles.name_locale IS
  'ISO-style locale of the child name pronunciation (tr|en|de|es). Optional; null means use the story content_language.';
