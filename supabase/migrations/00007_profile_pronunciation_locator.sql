-- ElevenLabs pronunciation dictionary locator cache.
--
-- Per-profile cache of {pronunciation_dictionary_id, version_id, name, locale}
-- so we don't regenerate IPA / re-create the dictionary on every story.
-- Shape:
--   {
--     "name": "Elif",
--     "locale": "tr",
--     "phoneme": "eˈlif",
--     "dictionary_id": "...",
--     "version_id": "...",
--     "updated_at": "2026-04-25T..."
--   }
ALTER TABLE public.profiles
  ADD COLUMN pronunciation_dictionary_locator JSONB;

COMMENT ON COLUMN public.profiles.pronunciation_dictionary_locator IS
  'Cached ElevenLabs pronunciation dictionary locator for child_name + name_locale.';
