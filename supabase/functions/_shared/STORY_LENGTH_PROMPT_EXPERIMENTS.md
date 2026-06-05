# Story length prompt experiments

Low-tier story generation (`generate-story-low`, `generate-story-clone`) uses shared length blocks from `story-length-prompt.ts`.

## Variants (`STORY_LENGTH_PROMPT_VARIANT`)

| Value | Description |
|---|---|
| `legacy` | Old wording: "approximately 350-450 words" (soft target). |
| `strict_min` | **Default.** Minimum word count in `story_text`; tags in `story_text_tts` do not count; do not finish early. |
| `strict_min_scaffold` | `strict_min` + paragraph/scene structure (e.g. short → 4-5 paragraphs). |

Aliases: `approx` → legacy, `strict` → strict_min, `scaffold` → strict_min_scaffold.

## Targets (unchanged)

| length | min | max |
|---|---:|---:|
| short | 350 | 450 |
| medium | 750 | 850 |
| long | 1150 | 1250 |

## How to A/B test

1. Supabase Dashboard → Edge Functions → Secrets (or CLI):
   ```bash
   supabase secrets set STORY_LENGTH_PROMPT_VARIANT=strict_min --project-ref uaoceliprdmaenpamfzl
   ```
2. Redeploy only if you changed **code**; secret-only changes apply on next cold start (no redeploy required for variant switch).
3. Generate 3–5 `short` stories in the app.
4. Measure words:
   ```sql
   SELECT
     created_at,
     generation_prompts->'llm'->'length_prompt' AS length_prompt,
     cardinality(regexp_split_to_array(trim(regexp_replace(story_text, '\s+', ' ', 'g')), ' ')) AS words
   FROM stories
   ORDER BY created_at DESC
   LIMIT 10;
   ```
5. Compare `words` to `length_prompt.min_words`. Try `strict_min_scaffold` if still under min.

## Local Deno tests

```bash
cd supabase/functions/_shared && deno test story-length-prompt.test.ts --no-config
```
