/**
 * Deterministic dialogue density metrics for generated story_text (observability / A-B).
 */

export interface DialogueMetrics {
  dialogue_line_count: number;
  /** Ratio of quoted speech characters to total story length (0..1, 2 decimals). */
  dialogue_char_ratio: number;
  /** Normalized content language used for few-shot selection. */
  content_language: string;
}

const QUOTE_PAIRS: Array<{ open: string; close: string }> = [
  { open: '«', close: '»' },
  { open: '„', close: '"' },
  { open: '„', close: '“' },
  { open: '"', close: '"' },
  { open: '\u201c', close: '\u201d' },
  { open: '\u2018', close: '\u2019' },
];

function extractQuotedCharCount(text: string): number {
  let total = 0;
  let i = 0;
  const s = text;

  while (i < s.length) {
    let matched = false;
    for (const { open, close } of QUOTE_PAIRS) {
      if (!s.startsWith(open, i)) continue;
      const start = i + open.length;
      const end = s.indexOf(close, start);
      if (end === -1) continue;
      total += end - start;
      i = end + close.length;
      matched = true;
      break;
    }
    if (!matched) i += 1;
  }

  return total;
}

function unitHasDirectSpeech(unit: string): boolean {
  const t = unit.trim();
  if (!t) return false;
  if (extractQuotedCharCount(t) > 0) return true;
  return /[«»""\u201c\u201d]/.test(t);
}

function splitStoryUnits(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];

  const paragraphs = trimmed.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  if (paragraphs.length > 1) return paragraphs;

  const lines = trimmed.split(/\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length > 1) return lines;

  return [trimmed];
}

/**
 * Computes dialogue_line_count and dialogue_char_ratio from plain story_text.
 */
export function computeDialogueMetrics(
  storyText: string,
  contentLanguage = 'tr',
): DialogueMetrics {
  const text = (storyText || '').trim();
  const lang = (contentLanguage || 'tr').trim().toLowerCase() || 'tr';

  if (!text) {
    return {
      dialogue_line_count: 0,
      dialogue_char_ratio: 0,
      content_language: lang,
    };
  }

  const units = splitStoryUnits(text);
  const dialogue_line_count = units.filter(unitHasDirectSpeech).length;
  const quotedChars = extractQuotedCharCount(text);
  const ratio = text.length > 0 ? quotedChars / text.length : 0;

  return {
    dialogue_line_count,
    dialogue_char_ratio: Math.round(ratio * 100) / 100,
    content_language: lang,
  };
}
