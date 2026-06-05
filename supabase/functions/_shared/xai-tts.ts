/**
 * xAI Grok Text-to-Speech (POST https://api.x.ai/v1/tts)
 * @see https://docs.x.ai/developers/model-capabilities/audio/text-to-speech
 */

import type { TtsReadAloudStyle } from './openai-tts.ts';

const PARAGRAPH_SPLIT_RE = /\n\s*\n/;

const XAI_TTS_URL = 'https://api.x.ai/v1/tts';

/** Default chunk target; xAI unary limit is 15_000 chars per request. */
export const XAI_TTS_DEFAULT_MAX_CHUNK_CHARS = 5000;

/** Upper bound for a single TTS request (xAI docs). Set `XAI_TTS_MAX_CHUNK_CHARS` to this for console-like one-shot tests. */
export const XAI_TTS_SINGLE_REQUEST_MAX_CHARS = 14_500;

/** xAI TTS speech speed multiplier (API range 0.7–1.5; 1.0 = normal). */
export const XAI_TTS_DEFAULT_SPEED = 0.9;

const BUILTIN_VOICES = new Set(['eve', 'ara', 'rex', 'sal', 'leo']);

/** BCP-47 codes supported by xAI TTS docs; use `auto` when unknown. */
/** xAI lists BCP-47 codes; use `auto` when the main language is not listed. */
const CONTENT_LANG_TO_XAI: Record<string, string> = {
  en: 'en',
  de: 'de',
  es: 'es-ES',
  tr: 'tr',
};

export interface GrokTtsOutputFormat {
  codec: 'mp3';
  sample_rate: number;
  bit_rate: number;
}

export interface GenerateGrokSpeechOptions {
  voiceId: string;
  language: string;
  outputFormat: GrokTtsOutputFormat;
  textNormalization: boolean;
  /** Speech speed multiplier; xAI accepts 0.7–1.5. */
  speed: number;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function resolveXaiVoiceId(raw: string | undefined): string {
  const v = (raw ?? '').trim().toLowerCase();
  if (v && BUILTIN_VOICES.has(v)) return v;
  return 'eve';
}

export function resolveXaiLanguage(contentLanguage: string | null | undefined): string {
  const key = (contentLanguage ?? 'tr').trim().toLowerCase();
  return CONTENT_LANG_TO_XAI[key] ?? 'auto';
}

/** Default false: normalization can read faster; set XAI_TTS_TEXT_NORMALIZATION=true to re-enable. */
export function resolveXaiTextNormalization(raw: string | undefined): boolean {
  if (raw == null || raw === '') return false;
  const lower = raw.trim().toLowerCase();
  if (lower === 'true' || lower === '1' || lower === 'yes') return true;
  return false;
}

/** xAI TTS `speed` (0.7–1.5); defaults to {@link XAI_TTS_DEFAULT_SPEED}. */
export function resolveXaiTtsSpeed(raw: string | undefined): number {
  if (raw == null || raw === '') return XAI_TTS_DEFAULT_SPEED;
  const n = Number(raw);
  if (!Number.isFinite(n)) return XAI_TTS_DEFAULT_SPEED;
  return Math.min(1.5, Math.max(0.7, n));
}

export function resolveGrokOutputFormat(): GrokTtsOutputFormat {
  // Default 44.1 kHz to match xAI console playground (mp3 128 kbps).
  const sr = Number(Deno.env.get('XAI_TTS_SAMPLE_RATE') ?? '44100');
  const br = Number(Deno.env.get('XAI_TTS_BIT_RATE') ?? '128000');
  const sample_rate = Number.isFinite(sr) ? sr : 44100;
  const bit_rate = Number.isFinite(br) ? br : 128000;
  return { codec: 'mp3', sample_rate, bit_rate };
}

/** xAI-documented wrapping tag for slower delivery (no `<soft>` — not in official TTS tag list). */
const OUTER_SLOW_ENVELOPE_RE = /^<slow>\s*([\s\S]*)\s*<\/slow>$/i;
const LEGACY_SOFT_TAGS = /<\/?soft>/gi;

function hasOuterSlowEnvelope(text: string): boolean {
  const trimmed = text.trim();
  if (!OUTER_SLOW_ENVELOPE_RE.test(trimmed)) return false;
  // Multiple `<slow>` blocks = per-sentence pacing, not one story-wide envelope.
  const openCount = (trimmed.match(/<slow>/gi) ?? []).length;
  return openCount === 1;
}

function stripLegacySoftTags(text: string): string {
  return text.replace(LEGACY_SOFT_TAGS, '');
}

function stripOuterSlowEnvelope(text: string): string {
  const trimmed = text.trim();
  const m = trimmed.match(OUTER_SLOW_ENVELOPE_RE);
  const inner = m ? m[1].trim() : trimmed;
  return stripLegacySoftTags(inner).trim();
}

const INLINE_PAUSE_TAGS_RE = /\[\s*(?:pause|long-pause)\s*\]\s*/gi;
const SENTENCE_SLOW_WRAP_RE = /^<slow>\s*([\s\S]*)\s*<\/slow>$/i;
const DECREASE_INTENSITY_TAGS_RE = /<\s*\/?\s*decrease-intensity\s*>/gi;
const PAUSE_BEFORE_PUNCT_RE = /\[(?:pause|long-pause)\]\s*(?=[.!?…])/gi;

const SENTENCE_BOUNDARY_RE = /([.!?…]+(?:\s+|$))/u;

/** Removes `[pause]` / `[long-pause]` before re-applying server pacing. */
export function stripGrokInlinePauseTags(text: string): string {
  if (!text) return text;
  return text.replace(INLINE_PAUSE_TAGS_RE, '');
}

/**
 * @deprecated Use {@link stripGrokInlinePauseTags}. Kept for callers that normalized pause tags.
 */
export function normalizeGrokTtsPauses(text: string): string {
  return stripGrokInlinePauseTags(text);
}

/** @deprecated Pause tags are no longer injected server-side. */
export const MAX_LONG_PAUSE_PER_STORY = 4;

function splitIntoSentences(text: string): string[] {
  const parts = text.split(SENTENCE_BOUNDARY_RE);
  const sentences: string[] = [];
  let i = 0;
  while (i < parts.length) {
    const sentenceText = parts[i] ?? '';
    if (i + 1 < parts.length) {
      sentences.push(sentenceText + parts[i + 1]);
      i += 2;
    } else {
      if (sentenceText.trim()) sentences.push(sentenceText);
      i += 1;
    }
  }
  return sentences;
}

function flattenMarkupForPacing(text: string): string {
  let s = text.trim();
  if (!s) return s;
  s = stripGrokInlinePauseTags(s);
  s = s.replace(DECREASE_INTENSITY_TAGS_RE, '');
  while (hasOuterSlowEnvelope(s)) {
    s = stripOuterSlowEnvelope(s);
  }
  s = s.replace(/<\s*\/?\s*slow\s*>/gi, '');
  s = stripLegacySoftTags(s);
  const paragraphs = s.split(PARAGRAPH_SPLIT_RE);
  return paragraphs
    .map((block) => block.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n\n');
}

function insertPauseBeforeTerminalPunct(sentence: string, tag: 'pause' | 'long-pause'): string {
  const marker = tag === 'long-pause' ? '[long-pause]' : '[pause]';
  if (!sentence.trim()) return sentence;
  const stripped = sentence.replace(PAUSE_BEFORE_PUNCT_RE, '');
  const matches = [...stripped.matchAll(/([.!?…]+)(["''»]?)/gu)];
  const last = matches.at(-1);
  if (!last || last.index === undefined) return stripped;
  const insertAt = last.index;
  const punct = last[1] + (last[2] ?? '');
  const after = stripped.slice(insertAt + last[0].length);
  return `${stripped.slice(0, insertAt)}${marker}${punct}${after}`;
}

function applyPauseTagsToParagraph(paragraph: string): string {
  const trimmed = paragraph.trim();
  if (!trimmed) return trimmed;
  const sentences = splitIntoSentences(trimmed);
  if (sentences.length === 0) {
    return insertPauseBeforeTerminalPunct(trimmed, 'long-pause');
  }
  return sentences
    .map((sentence, index) => {
      const isLastInParagraph = index === sentences.length - 1;
      return insertPauseBeforeTerminalPunct(
        sentence,
        isLastInParagraph ? 'long-pause' : 'pause',
      );
    })
    .join('');
}

/**
 * Calm pacing: one `<slow>…</slow>` around the full story; `[pause]` before each sentence-ending
 * period; `[long-pause]` before the final sentence-ending period of each paragraph. Idempotent.
 */
export function applyCalmGrokPacing(text: string): string {
  const flat = flattenMarkupForPacing(text);
  if (!flat) return flat;
  const paragraphs = flat.split(PARAGRAPH_SPLIT_RE);
  const body = paragraphs.map((block) => applyPauseTagsToParagraph(block)).join('\n\n');
  return `<slow>${body}</slow>`;
}

/** True when text already has whole-story slow + pause markers (post-processed shape). */
export function hasCalmGrokPacingApplied(text: string): boolean {
  const trimmed = text.trim();
  if (!hasOuterSlowEnvelope(trimmed)) return false;
  const inner = stripOuterSlowEnvelope(trimmed);
  return PAUSE_BEFORE_PUNCT_RE.test(inner);
}

const SOFT_SENTENCE_WRAP_RE = /^<soft>\s*([\s\S]*)\s*<\/soft>$/i;
const DECREASE_INTENSITY_WRAP_RE =
  /^<decrease-intensity>\s*([\s\S]*)\s*<\/decrease-intensity>$/i;

function unwrapLegacySoftSentence(sentence: string): string {
  const m = sentence.trim().match(SOFT_SENTENCE_WRAP_RE);
  return m ? m[1] : sentence;
}

function isDecreaseIntensityWrappedSentence(sentence: string): boolean {
  return DECREASE_INTENSITY_WRAP_RE.test(sentence.trim());
}

function wrapSentenceInDecreaseIntensity(sentence: string): string {
  if (!sentence.trim()) return sentence;
  if (isDecreaseIntensityWrappedSentence(sentence)) return sentence;

  const m = /^(\s*)([\s\S]*)$/.exec(sentence);
  if (!m) return sentence;
  const lead = m[1];
  const body = stripGrokInlinePauseTags(m[2]);

  const slowM = body.trim().match(SENTENCE_SLOW_WRAP_RE);
  if (slowM) {
    const spoken = unwrapLegacySoftSentence(slowM[1]);
    if (isDecreaseIntensityWrappedSentence(spoken)) return sentence;
    return `${lead}<slow><decrease-intensity>${spoken}</decrease-intensity></slow>`;
  }

  const inner = unwrapLegacySoftSentence(body);
  return `${lead}<decrease-intensity>${inner}</decrease-intensity>`;
}

function applyFinalSentenceDecreaseIntensityWrapToSegment(segment: string): string {
  const sentences = splitIntoSentences(segment);
  if (sentences.length === 0) return wrapSentenceInDecreaseIntensity(segment);
  const lastIdx = sentences.length - 1;
  sentences[lastIdx] = wrapSentenceInDecreaseIntensity(sentences[lastIdx]);
  return sentences.join('');
}

/**
 * Wraps the final sentence in `<decrease-intensity>…</decrease-intensity>` for a gentle fade-out ending.
 * Idempotent when already wrapped; upgrades legacy `<soft>` on the last sentence.
 */
function applyDecreaseIntensityToLastSlowBlock(text: string): string {
  const openTag = '<slow>';
  const closeTag = '</slow>';
  const openIdx = text.lastIndexOf(openTag);
  if (openIdx < 0) return text;

  const closeIdx = text.indexOf(closeTag, openIdx);
  if (closeIdx < 0) return text;

  const innerContent = text.slice(openIdx + openTag.length, closeIdx);
  if (/<decrease-intensity>/i.test(innerContent)) return text;

  const spoken = unwrapLegacySoftSentence(innerContent);
  const replacement = `<slow><decrease-intensity>${spoken}</decrease-intensity></slow>`;
  return text.slice(0, openIdx) + replacement + text.slice(closeIdx + closeTag.length);
}

export function applyFinalSentenceDecreaseIntensityWrap(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return trimmed;

  const inner = hasOuterSlowEnvelope(trimmed)
    ? stripOuterSlowEnvelope(trimmed)
    : trimmed;
  const cleaned = stripGrokInlinePauseTags(inner);

  if (/<slow>/i.test(cleaned)) {
    return applyDecreaseIntensityToLastSlowBlock(cleaned);
  }
  return applyFinalSentenceDecreaseIntensityWrapToSegment(cleaned);
}

/** True when text already has per-sentence `<slow>` blocks (e.g. saved `story_text_tts`). */
export function isPerSentenceSlowMarkup(text: string): boolean {
  const trimmed = text.trim();
  if (!/<slow>/i.test(trimmed)) return false;
  if (hasOuterSlowEnvelope(trimmed)) return false;
  return (trimmed.match(/<slow>/gi) ?? []).length >= 2;
}

/**
 * Prepare text for the xAI TTS API. When `fromStoredStoryTts` and markup is already
 * per-sentence `<slow>`, skip re-running {@link applyCalmGrokPacing} so DB/console text
 * is not re-segmented (matches playground paste behavior).
 */
export function prepareGrokTtsForApi(
  text: string,
  opts?: { fromStoredStoryTts?: boolean },
): string {
  const cleaned = text.trim();
  if (!cleaned) return cleaned;

  if (opts?.fromStoredStoryTts && hasCalmGrokPacingApplied(cleaned)) {
    return cleaned;
  }
  return applyCalmGrokPacing(cleaned);
}

/** Server-side Grok markup enrichment for stored `story_text_tts` and TTS chunks. */
export function enrichGrokStoryTextTts(text: string, _plainStory?: string): string {
  return applyCalmGrokPacing(text);
}

/** Low-tier Grok TTS always uses calm pacing tags regardless of LLM `read_aloud_style` label. */
export function isCalmReadAloudStyle(_style: TtsReadAloudStyle | null | undefined): boolean {
  return true;
}

/**
 * Deterministic Grok speech tags for low-tier TTS (not stored in `story_text`).
 * All read_aloud_style values use the same calm pacing envelope for narration speed.
 */
export function applyGrokReadAloudStyle(text: string, _style?: TtsReadAloudStyle | null | undefined): string {
  const trimmed = text.trim();
  if (!trimmed) return trimmed;
  return applyCalmGrokPacing(trimmed);
}

/**
 * Sentence-aware chunking by Unicode character count (not UTF-16 code units edge cases are rare for story text).
 */
export function splitTextIntoCharacterChunks(text: string, maxChars: number): string[] {
  const max = Math.max(512, Math.min(maxChars, 14_500));
  const t = text.trim();
  if (!t) return [];
  if (t.length <= max) return [t];

  const sentencePattern = /([.!?…]+(?:\s+|$))/u;
  const parts = t.split(sentencePattern);
  const sentences: string[] = [];
  let i = 0;
  while (i < parts.length) {
    const sentenceText = parts[i] ?? '';
    if (i + 1 < parts.length) {
      const punct = parts[i + 1];
      sentences.push(sentenceText + punct);
      i += 2;
    } else {
      if (sentenceText.trim()) sentences.push(sentenceText);
      i += 1;
    }
  }

  const chunks: string[] = [];
  let current = '';

  const flush = () => {
    const c = current.trim();
    if (c) chunks.push(c);
    current = '';
  };

  for (const sentence of sentences) {
    if (!sentence.trim()) continue;

    const candidate = current ? `${current}${sentence}` : sentence;
    if (candidate.length <= max) {
      current = candidate;
      continue;
    }

    if (current.trim()) flush();

    if (sentence.length <= max) {
      current = sentence;
      continue;
    }

    // Hard-split very long spans (no sentence break)
    let offset = 0;
    while (offset < sentence.length) {
      const slice = sentence.slice(offset, offset + max);
      chunks.push(slice.trim());
      offset += max;
    }
    current = '';
  }

  if (current.trim()) flush();

  return chunks.length ? chunks : [t];
}

export interface BuildGrokTtsChunksOptions {
  /**
   * When true, `storyText` is validated LLM `story_text_tts` — do not wrap with
   * `applyGrokReadAloudStyle` (avoids double `<slow>/<soft>` envelopes).
   */
  skipServerEnvelope?: boolean;
}

/**
 * Build TTS chunks after whole-story `<slow>` + pause pacing for every read_aloud_style.
 */
export function buildGrokTtsChunks(
  storyText: string,
  _readAloudStyle?: TtsReadAloudStyle | null | undefined,
  maxChars = XAI_TTS_DEFAULT_MAX_CHUNK_CHARS,
  opts?: BuildGrokTtsChunksOptions,
): string[] {
  const raw = storyText.trim();
  if (!raw) return [];

  const finalized = prepareGrokTtsForApi(raw, {
    fromStoredStoryTts: opts?.skipServerEnvelope === true,
  });
  return splitTextIntoCharacterChunks(finalized, maxChars);
}

export async function generateGrokSpeechBuffer(
  text: string,
  options: GenerateGrokSpeechOptions,
): Promise<ArrayBuffer> {
  const apiKey = Deno.env.get('XAI_API_KEY');
  if (!apiKey?.trim()) throw new Error('XAI_API_KEY not set');

  const maxRetries = 3;
  let lastErr = '';

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    const res = await fetch(XAI_TTS_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey.trim()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text,
        voice_id: options.voiceId,
        language: options.language,
        text_normalization: options.textNormalization,
        output_format: options.outputFormat,
        speed: options.speed,
      }),
    });

    if (res.ok) {
      return res.arrayBuffer();
    }

    lastErr = await res.text();
    if ([429, 500, 503].includes(res.status) && attempt < maxRetries - 1) {
      await sleep(2 ** attempt * 1000);
      continue;
    }
    throw new Error(`xAI TTS error ${res.status}: ${lastErr}`);
  }

  throw new Error(`xAI TTS error after retries: ${lastErr}`);
}
