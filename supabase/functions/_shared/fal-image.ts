import type { StoryPreferences } from './types.ts';
import { imageStyleClause, generateSafeImagePromptText } from './prompts.ts';

// ── Fal.ai image generation ──────────────────────────────────────────────

function extractImageUrl(payload: Record<string, unknown>): string | null {
  const images = payload.images;
  if (!Array.isArray(images) || images.length === 0) return null;
  const first = images[0] as { url?: string };
  return typeof first?.url === 'string' && first.url.length > 0 ? first.url : null;
}

/**
 * fal queue.fal.run returns { request_id, status_url, response_url } — not final output.
 * Poll status until COMPLETED, then fetch the result JSON (images[0].url).
 */
export async function generateImageFal(prompt: string): Promise<string> {
  const falKey = Deno.env.get('FAL_KEY');
  if (!falKey) throw new Error('FAL_KEY not set');

  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Key ${falKey}`,
  };

  const submitRes = await fetch('https://queue.fal.run/fal-ai/flux/schnell', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      prompt,
      image_size: 'landscape_16_9',
      num_inference_steps: 4,
      num_images: 1,
    }),
  });

  if (!submitRes.ok) {
    const body = await submitRes.text();
    throw new Error(`fal-ai error ${submitRes.status}: ${body}`);
  }

  const submit = (await submitRes.json()) as Record<string, unknown>;

  const directUrl = extractImageUrl(submit);
  if (directUrl) return directUrl;

  const requestId = typeof submit.request_id === 'string' ? submit.request_id : null;
  const statusUrl =
    typeof submit.status_url === 'string'
      ? submit.status_url
      : requestId
        ? `https://queue.fal.run/fal-ai/flux/schnell/requests/${requestId}/status`
        : null;

  if (!statusUrl || !requestId) {
    throw new Error('fal-ai queue: missing request_id or status_url');
  }

  const deadline = Date.now() + 120_000;
  let lastResponseUrl: string | null =
    typeof submit.response_url === 'string' ? submit.response_url : null;
  let queueCompleted = false;

  while (Date.now() < deadline) {
    const stRes = await fetch(statusUrl, { headers: { Authorization: `Key ${falKey}` } });
    if (!stRes.ok) {
      const t = await stRes.text();
      throw new Error(`fal-ai status ${stRes.status}: ${t}`);
    }
    const st = (await stRes.json()) as {
      status?: string;
      response_url?: string;
      error?: string;
    };

    if (typeof st.response_url === 'string') lastResponseUrl = st.response_url;

    if (st.status === 'COMPLETED') {
      if (st.error) throw new Error(`fal-ai: ${st.error}`);
      queueCompleted = true;
      break;
    }
    if (st.error) throw new Error(`fal-ai: ${st.error}`);

    await new Promise((r) => setTimeout(r, 800));
  }

  if (!queueCompleted) {
    throw new Error('fal-ai queue timed out waiting for COMPLETED');
  }

  const authOnly = { Authorization: `Key ${falKey}` };
  const resultUrls = [
    lastResponseUrl,
    `https://queue.fal.run/fal-ai/flux/schnell/requests/${requestId}/response`,
    `https://queue.fal.run/fal-ai/flux/schnell/requests/${requestId}`,
  ].filter((u): u is string => typeof u === 'string' && u.length > 0);

  const tried = new Set<string>();
  for (const resultUrl of resultUrls) {
    if (tried.has(resultUrl)) continue;
    tried.add(resultUrl);
    const resultRes = await fetch(resultUrl, { headers: authOnly });
    if (!resultRes.ok) continue;
    const result = (await resultRes.json()) as Record<string, unknown>;
    const url = extractImageUrl(result);
    if (url) return url;
  }

  throw new Error('fal-ai returned no images after queue completion');
}

// ── GPT-4.1-mini scene description ───────────────────────────────────────

/**
 * Extract assistant text from OpenAI /v1/responses payload.
 * Handles both the convenience `output_text` field (SDKs) and the canonical
 * `output[].content[].text` shape from REST.
 */
function extractResponsesText(data: unknown): string {
  if (!data || typeof data !== 'object') return '';
  const d = data as Record<string, unknown>;
  if (typeof d.output_text === 'string' && d.output_text.trim().length > 0) {
    return d.output_text.trim();
  }
  const output = d.output;
  if (Array.isArray(output)) {
    const chunks: string[] = [];
    for (const item of output) {
      if (!item || typeof item !== 'object') continue;
      const content = (item as Record<string, unknown>).content;
      if (!Array.isArray(content)) continue;
      for (const c of content) {
        if (!c || typeof c !== 'object') continue;
        const cc = c as Record<string, unknown>;
        if (
          (cc.type === 'output_text' || cc.type === 'text') &&
          typeof cc.text === 'string'
        ) {
          chunks.push(cc.text);
        }
      }
    }
    return chunks.join('').trim();
  }
  return '';
}

/** Strip ```json … ``` / ``` … ``` fences if the model wrapped its JSON. */
function stripJsonFences(s: string): string {
  const trimmed = s.trim();
  const fence = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fence ? fence[1].trim() : trimmed;
}


export interface SafeImagePromptResult {
  /** Final string sent to Fal Flux (may be truncated by caller). */
  fal_prompt: string;
  openai_model: string;
  /** Instruction + untrusted story excerpt sent to OpenAI for scene JSON. */
  openai_input: string;
  /** Raw model output_text (JSON with scene_description) when parsing succeeded. */
  openai_output_text: string | null;
  /** True when OpenAI failed or scene was empty and a generic scene was used. */
  used_fallback_scene: boolean;
}

export async function generateSafeImagePrompt(
  story: string,
  prefs: StoryPreferences,
  imageStyle: string | null | undefined,
): Promise<SafeImagePromptResult> {
  const openaiKey = Deno.env.get('OPENAI_API_KEY');
  if (!openaiKey) throw new Error('OPENAI_API_KEY not set');

  const promptForGpt = generateSafeImagePromptText(story, prefs, imageStyle);

  try {
    const res = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${openaiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-4.1-mini',
        input: promptForGpt,
      }),
    });

    if (!res.ok) {
      const body = await res.text();
      throw new Error(`OpenAI error ${res.status}: ${body}`);
    }

    const data = await res.json();
    const text = extractResponsesText(data);
    if (!text) {
      console.error('[fal-image] OpenAI responses: no text extracted. Raw:', JSON.stringify(data).slice(0, 1200));
      throw new Error('No output text returned from model');
    }

    const parsed = JSON.parse(stripJsonFences(text));
    const scene = (parsed.scene_description || '').trim();
    if (!scene) throw new Error('Missing scene_description');

    const styleClause = imageStyleClause(imageStyle);
    const fal_prompt =
      'A colorful, child-friendly storybook illustration. ' +
      `${scene} ` +
      `${styleClause} ` +
      'IMPORTANT: No text, no words, no letters, no writing anywhere in the image.';
    return {
      fal_prompt,
      openai_model: 'gpt-4.1-mini',
      openai_input: promptForGpt,
      openai_output_text: text,
      used_fallback_scene: false,
    };
  } catch (_e) {
    console.error('[fal-image] generateSafeImagePrompt fallback:', _e instanceof Error ? _e.message : _e);
    const styleClause = imageStyleClause(imageStyle);
    const fal_prompt =
      'A colorful, child-friendly storybook illustration of a happy child and a friendly animal in a cozy, warm setting. ' +
      `${styleClause} ` +
      'IMPORTANT: No text, no words, no letters, no writing anywhere in the image.';
    return {
      fal_prompt,
      openai_model: 'gpt-4.1-mini',
      openai_input: promptForGpt,
      openai_output_text: null,
      used_fallback_scene: true,
    };
  }
}

// ── End-to-end story image generation ────────────────────────────────────

export async function generateStoryImage(
  story: string,
  prefs: StoryPreferences,
  imageStyle?: string | null,
): Promise<{
  imageUrl: string;
  imagePrompt: string;
  image_prompt_log: Record<string, unknown>;
}> {
  const effectiveStyle = imageStyle ?? prefs.image_style;
  const openaiInputFallback = generateSafeImagePromptText(story, prefs, effectiveStyle);

  let imagePrompt: string;
  let image_prompt_log: Record<string, unknown>;

  try {
    const built = await generateSafeImagePrompt(story, prefs, effectiveStyle);
    imagePrompt = built.fal_prompt;
    image_prompt_log = {
      openai_model: built.openai_model,
      openai_input: built.openai_input,
      openai_output_text: built.openai_output_text,
      used_fallback_scene: built.used_fallback_scene,
      image_style: effectiveStyle,
      fal_image_model: 'fal-ai/flux/schnell',
    };
  } catch {
    const styleClause = imageStyleClause(effectiveStyle);
    imagePrompt =
      'A colorful, child-friendly storybook illustration of a happy child and a friendly animal. ' +
      `${styleClause} ` +
      'IMPORTANT: No text, no words, no letters, no writing anywhere in the image.';
    image_prompt_log = {
      openai_model: null,
      openai_input: openaiInputFallback,
      openai_output_text: null,
      used_fallback_scene: true,
      image_style: effectiveStyle,
      fal_image_model: 'fal-ai/flux/schnell',
      error: 'openai_unavailable_or_safe_prompt_failed',
    };
  }

  if (imagePrompt.length > 1000) {
    imagePrompt = imagePrompt.slice(0, 1000);
  }

  const imageUrl = await generateImageFal(imagePrompt);
  image_prompt_log = {
    ...image_prompt_log,
    fal_prompt_final: imagePrompt,
  };
  return { imageUrl, imagePrompt, image_prompt_log };
}
