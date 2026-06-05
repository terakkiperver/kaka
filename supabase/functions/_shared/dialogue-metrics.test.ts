import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { computeDialogueMetrics } from './dialogue-metrics.ts';

const TR_SAMPLE = `\
Mıska'nın kulakları çöktü. «Ben… hiçbir yerde bulamıyorum,» diye fısıldadı.

Çıt omzuna dokundu. «Birlikte buluruz,» dedi.

Gece yavaşça çöktü. Yıldızlar parladı.`;

Deno.test('computeDialogueMetrics counts quoted paragraphs', () => {
  const m = computeDialogueMetrics(TR_SAMPLE, 'tr');
  assertEquals(m.dialogue_line_count, 2);
  assertEquals(m.dialogue_char_ratio > 0.1, true);
  assertEquals(m.content_language, 'tr');
});

Deno.test('computeDialogueMetrics empty story', () => {
  const m = computeDialogueMetrics('   ', 'en');
  assertEquals(m.dialogue_line_count, 0);
  assertEquals(m.dialogue_char_ratio, 0);
});

Deno.test('computeDialogueMetrics English double quotes', () => {
  const m = computeDialogueMetrics('"Hello," she said.\n\n"No," he replied.', 'en');
  assertEquals(m.dialogue_line_count >= 1, true);
  assertEquals(m.dialogue_char_ratio > 0, true);
});
