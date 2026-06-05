// Sentence split regex ported from Python _SENTENCE_SPLIT_RE
const SENTENCE_SPLIT_RE = new RegExp(
  "(?<=[.!?…\"\"'\\)\\]\\}])\\s+" + // after punctuation + whitespace
  "|(?<=\\.{3})\\s+" +              // after ellipsis
  "|\\n{2,}",                       // paragraph breaks
);

export function scoreSentence(sentence: string): number {
  const words = sentence.split(/\s+/).filter(Boolean);
  const wordCount = words.length;

  const commas = (sentence.match(/[,;]/g) || []).length;
  const stops = (sentence.match(/[.!?]/g) || []).length;
  const ellipses = (sentence.match(/\u2026/g) || []).length + (sentence.match(/\.{3}/g) || []).length;
  const dashes = (sentence.match(/[\u2014\u2013:]/g) || []).length;
  const hasDialog =
    sentence.includes('"') ||
    sentence.includes('\u201c') ||
    sentence.includes('\u201d') ||
    sentence.includes('\u00ab') ||
    sentence.includes('\u00bb')
      ? 1
      : 0;

  const score =
    wordCount * 1.0 +
    commas * 0.15 +
    stops * 0.25 +
    ellipses * 0.5 +
    dashes * 0.1 +
    hasDialog * 0.3;

  return Math.max(score, 0.3);
}

export interface TimelineEntry {
  text: string;
  startMs: number;
  endMs: number;
  index: number;
}

export function buildSentenceTimeline(
  storyText: string,
  totalDurationMs: number,
  minSentenceMs = 350,
): TimelineEntry[] {
  const raw = storyText.trim().split(SENTENCE_SPLIT_RE);
  const sentences = raw.map((s) => s.trim()).filter(Boolean);

  if (!sentences.length) return [];

  const scores = sentences.map(scoreSentence);
  const totalScore = scores.reduce((a, b) => a + b, 0);

  if (totalScore === 0) {
    const equalMs = Math.floor(totalDurationMs / sentences.length);
    const timeline: TimelineEntry[] = [];
    let cursor = 0;
    for (let i = 0; i < sentences.length; i++) {
      const end = cursor + equalMs;
      timeline.push({ text: sentences[i], startMs: cursor, endMs: end, index: i });
      cursor = end;
    }
    if (timeline.length) timeline[timeline.length - 1].endMs = totalDurationMs;
    return timeline;
  }

  const timeline: TimelineEntry[] = [];
  let cursor = 0;
  let remainingMs = totalDurationMs;

  for (let i = 0; i < sentences.length; i++) {
    const isLast = i === sentences.length - 1;
    let dur: number;

    if (isLast) {
      dur = remainingMs;
    } else {
      dur = Math.round(totalDurationMs * (scores[i] / totalScore));
      dur = Math.max(dur, minSentenceMs);
    }

    const end = cursor + dur;
    timeline.push({ text: sentences[i], startMs: cursor, endMs: end, index: i });
    cursor = end;
    remainingMs -= dur;
  }

  if (timeline.length && timeline[timeline.length - 1].endMs !== totalDurationMs) {
    timeline[timeline.length - 1].endMs = totalDurationMs;
  }

  return timeline;
}
