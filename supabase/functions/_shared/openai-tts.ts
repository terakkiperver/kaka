// ── Shared types (read-aloud style for Grok chunking, story generation, etc.) ──

export type TtsReadAloudStyle = 'calm' | 'playful' | 'adventure';

// ── Token estimation & chunking ──────────────────────────────────────────

export function estimateTokens(text: string): number {
  return Math.floor(text.length / 3);
}

export function splitTextIntoChunks(text: string, maxTokens = 1800): string[] {
  if (estimateTokens(text) <= maxTokens) return [text];

  const sentencePattern = /([.!?]+(?:\s+|$))/;
  const parts = text.split(sentencePattern);

  const reconstructed: string[] = [];
  let i = 0;
  while (i < parts.length) {
    const sentenceText = parts[i] ?? '';
    if (i + 1 < parts.length) {
      const punctuation = parts[i + 1];
      reconstructed.push(sentenceText + punctuation);
      i += 2;
    } else {
      if (sentenceText.trim()) reconstructed.push(sentenceText);
      i += 1;
    }
  }

  const chunks: string[] = [];
  let currentChunk = '';

  for (const sentence of reconstructed) {
    if (!sentence.trim()) continue;

    if (currentChunk && estimateTokens(currentChunk + sentence) > maxTokens) {
      if (currentChunk.trim()) chunks.push(currentChunk.trim());
      currentChunk = sentence;
    } else {
      currentChunk += sentence;
    }
  }

  if (currentChunk.trim()) chunks.push(currentChunk.trim());

  return chunks;
}

/** OpenAI Speech API: optional playback speed multiplier (typically 0.25–4.0; omit for model default). */
export function resolveOpenAiTtsSpeed(raw: string | undefined): number | undefined {
  if (raw == null || raw === '') return undefined;
  const n = Number(raw);
  if (Number.isNaN(n)) return undefined;
  return Math.min(4, Math.max(0.25, n));
}

// ── Single TTS call via OpenAI REST API ──────────────────────────────────

export async function generateSpeechBuffer(
  text: string,
  voice = 'sage',
  model = 'gpt-4o-mini-tts',
  speed?: number,
): Promise<ArrayBuffer> {
  const apiKey = Deno.env.get('OPENAI_API_KEY');
  if (!apiKey) throw new Error('OPENAI_API_KEY not set');

  const body: Record<string, unknown> = {
    model,
    voice,
    input: text,
  };
  if (speed != null && speed >= 0.25 && speed <= 4.0) {
    body.speed = speed;
  }

  const res = await fetch('https://api.openai.com/v1/audio/speech', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errBody = await res.text();
    throw new Error(`OpenAI TTS error ${res.status}: ${errBody}`);
  }

  return res.arrayBuffer();
}

// ── Full story audio (handles chunking + concatenation in memory) ────────

export async function generateStoryAudio(storyText: string): Promise<ArrayBuffer> {
  const chunks = splitTextIntoChunks(storyText, 1800);

  if (chunks.length === 1) {
    return generateSpeechBuffer(chunks[0]);
  }

  const buffers: ArrayBuffer[] = [];
  for (const chunk of chunks) {
    const buf = await generateSpeechBuffer(chunk);
    buffers.push(buf);
  }

  let totalLen = 0;
  for (const b of buffers) totalLen += b.byteLength;

  const combined = new Uint8Array(totalLen);
  let offset = 0;
  for (const b of buffers) {
    combined.set(new Uint8Array(b), offset);
    offset += b.byteLength;
  }

  return combined.buffer;
}
