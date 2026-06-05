/** Google AI Gemini — story JSON generation (low tier + Fish clone). */

const DEFAULT_MODEL = 'gemini-2.5-pro';
/** Transient overload / rate limits (503 "high demand", 429, etc.) */
const RETRYABLE_HTTP = new Set([429, 500, 502, 503, 504]);
const DEFAULT_MAX_ATTEMPTS = 5;
const BASE_BACKOFF_MS = 900;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseRetryAfterMs(res: Response): number | null {
  const raw = res.headers.get('Retry-After');
  if (!raw) return null;
  const sec = Number.parseInt(raw.trim(), 10);
  if (!Number.isFinite(sec) || sec < 1) return null;
  return Math.min(sec * 1000, 60_000);
}

function resolveMaxAttempts(): number {
  const raw = Deno.env.get('GEMINI_MAX_RETRIES')?.trim();
  if (!raw) return DEFAULT_MAX_ATTEMPTS;
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n)) return DEFAULT_MAX_ATTEMPTS;
  return Math.max(1, Math.min(8, n));
}

export function getGeminiStoryModelId(): string {
  const fromEnv = Deno.env.get('GEMINI_STORY_MODEL')?.trim();
  return fromEnv && fromEnv.length > 0 ? fromEnv : DEFAULT_MODEL;
}

function extractTextFromGenerateContentPayload(data: Record<string, unknown>): string {
  const promptFeedback = data.promptFeedback as Record<string, unknown> | undefined;
  if (promptFeedback?.blockReason) {
    throw new Error(`Gemini prompt blocked: ${String(promptFeedback.blockReason)}`);
  }

  const candidates = data.candidates;
  if (!Array.isArray(candidates) || candidates.length === 0) {
    throw new Error('Gemini: empty candidates');
  }

  const c0 = candidates[0] as Record<string, unknown>;
  const finish = c0.finishReason;
  if (typeof finish === 'string' && finish !== 'STOP' && finish !== 'MAX_TOKENS' && finish !== 'FINISH_REASON_UNSPECIFIED') {
    throw new Error(`Gemini finishReason: ${finish}`);
  }

  const content = c0.content as Record<string, unknown> | undefined;
  const parts = content?.parts;
  if (!Array.isArray(parts)) {
    throw new Error('Gemini: missing content.parts');
  }

  const chunks: string[] = [];
  for (const p of parts) {
    if (p && typeof p === 'object' && typeof (p as Record<string, unknown>).text === 'string') {
      chunks.push((p as Record<string, unknown>).text as string);
    }
  }
  const out = chunks.join('');
  if (!out.trim()) throw new Error('Gemini: empty model text');
  return out;
}

/**
 * Single-turn generateContent; prefers JSON MIME type to match story prompts.
 */
export async function geminiGenerateStoryJson(userPrompt: string): Promise<string> {
  const apiKey = Deno.env.get('GEMINI_API_KEY');
  if (!apiKey) throw new Error('GEMINI_API_KEY not set');

  const model = getGeminiStoryModelId();
  const url =
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${
      encodeURIComponent(apiKey)
    }`;

  const payload = JSON.stringify({
    contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
    generationConfig: {
      maxOutputTokens: 8192,
      responseMimeType: 'application/json',
    },
  });

  const maxAttempts = resolveMaxAttempts();
  let lastStatus = 0;
  let lastBody = '';

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
    });

    const bodyText = await res.text();
    if (res.ok) {
      let data: Record<string, unknown>;
      try {
        data = JSON.parse(bodyText) as Record<string, unknown>;
      } catch {
        throw new Error(`Gemini: invalid JSON response: ${bodyText.slice(0, 500)}`);
      }
      return extractTextFromGenerateContentPayload(data);
    }

    lastStatus = res.status;
    lastBody = bodyText;
    const retryable = RETRYABLE_HTTP.has(res.status);
    if (!retryable || attempt >= maxAttempts) {
      throw new Error(`Gemini API error ${res.status}: ${bodyText.slice(0, 2000)}`);
    }

    const fromHeader = parseRetryAfterMs(res);
    const backoff = fromHeader ??
      Math.min(
        45_000,
        BASE_BACKOFF_MS * 2 ** (attempt - 1) + Math.floor(Math.random() * 500),
      );
    await sleep(backoff);
  }

  throw new Error(`Gemini API error ${lastStatus}: ${lastBody.slice(0, 2000)}`);
}
