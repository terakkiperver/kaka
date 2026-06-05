-- Auditable JSON of all generation prompts (LLM, image, TTS) per story row.

ALTER TABLE public.stories
  ADD COLUMN IF NOT EXISTS generation_prompts JSONB NOT NULL DEFAULT '{}'::jsonb;

COMMENT ON COLUMN public.stories.generation_prompts IS
  'Prompt audit log: llm (model, kind, user_message), image (fal prompt, OpenAI scene input), audio (provider, chunks, voice, instructions).';

-- Atomic top-level merge for concurrent image + audio edge updates (serialized per row).
CREATE OR REPLACE FUNCTION public.merge_story_generation_prompts(
  p_story_id uuid,
  p_patch jsonb
) RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.stories
  SET
    generation_prompts = COALESCE(generation_prompts, '{}'::jsonb) || COALESCE(p_patch, '{}'::jsonb),
    updated_at = now()
  WHERE id = p_story_id;
$$;

REVOKE ALL ON FUNCTION public.merge_story_generation_prompts(uuid, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.merge_story_generation_prompts(uuid, jsonb) TO service_role;
