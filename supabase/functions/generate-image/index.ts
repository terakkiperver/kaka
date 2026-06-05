import { corsHeaders } from '../_shared/cors.ts';
import { supabaseAdmin } from '../_shared/supabase-admin.ts';
import type { StoryPreferences } from '../_shared/types.ts';
import { generateStoryImage } from '../_shared/fal-image.ts';
import { mergeStoryGenerationPrompts } from '../_shared/generation-prompt-merge.ts';
import { recomputeMediaStatus } from '../_shared/media-status.ts';
import { isDebugEnabled, debugLog } from '../_shared/debug-prompts.ts';

const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

interface ImageBody {
  story_id: string;
  story_text: string;
  user_id: string;
  preferences: StoryPreferences;
  include_narration: boolean;
  image_style?: string | null;
  debug_prompts?: boolean;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization') ?? '';
    if (!authHeader.includes(SERVICE_ROLE_KEY)) {
      return jsonError('forbidden', 'Service role key required.', 403);
    }

    const body = (await req.json()) as ImageBody;
    const { story_id: storyId, story_text: storyText, user_id: userId, preferences, include_narration: includeNarration } = body;

    if (!storyId || !storyText || !userId) {
      return jsonError('bad_request', 'story_id, story_text, and user_id are required.', 400);
    }

    const debug = isDebugEnabled(body.debug_prompts);
    let imagePrompt: string | null = null;

    let hasImage = false;
    let imagePromptLog: Record<string, unknown> | null = null;
    try {
      const { imageUrl, imagePrompt: prompt, image_prompt_log } = await generateStoryImage(
        storyText,
        preferences,
        body.image_style,
      );
      imagePrompt = prompt;
      imagePromptLog = image_prompt_log;

      debugLog('generate-image', { story_id: storyId, image_prompt: imagePrompt });

      const imageResp = await fetch(imageUrl);
      if (!imageResp.ok) throw new Error(`Image download failed: ${imageResp.status}`);
      const imageBytes = new Uint8Array(await imageResp.arrayBuffer());

      const imagePath = `${userId}/${storyId}.webp`;
      const { error: imgUpErr } = await supabaseAdmin.storage
        .from('story-images')
        .upload(imagePath, imageBytes, { contentType: 'image/webp', upsert: true });
      if (imgUpErr) throw imgUpErr;

      await supabaseAdmin.from('stories').update({ cover_image_path: imagePath }).eq('id', storyId);
      hasImage = true;
    } catch (err) {
      console.error('Image generation/upload failed:', err);
    }

    await mergeStoryGenerationPrompts(supabaseAdmin, storyId, {
      image: {
        ok: hasImage,
        ...(imagePromptLog ?? {}),
        ...(imagePrompt ? { fal_prompt_final: imagePrompt } : {}),
      },
    });

    const mediaStatus = await recomputeMediaStatus({ storyId, includeNarration });

    const result: Record<string, unknown> = {
      ok: hasImage,
      story_id: storyId,
      media_status: mediaStatus,
    };
    if (debug && imagePrompt) {
      result.debug = { prompts: { image_prompt: imagePrompt } };
    }

    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    console.error('generate-image error:', err);
    return jsonError('image_generation_failed', err instanceof Error ? err.message : 'Unknown error', 500);
  }
});

function jsonError(code: string, message: string, status: number): Response {
  return new Response(
    JSON.stringify({ error: { code, message } }),
    { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
  );
}
