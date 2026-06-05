import { assertEquals, assertMatch } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import {
  applyCalmGrokPacing,
  applyFinalSentenceDecreaseIntensityWrap,
  buildGrokTtsChunks,
  enrichGrokStoryTextTts,
  hasCalmGrokPacingApplied,
  isPerSentenceSlowMarkup,
  prepareGrokTtsForApi,
  resolveGrokOutputFormat,
  stripGrokInlinePauseTags,
  resolveXaiTextNormalization,
  resolveXaiTtsSpeed,
  XAI_TTS_DEFAULT_SPEED,
} from './xai-tts.ts';
import { diagnoseStoryTextTtsPair, validateStoryTextTtsPair } from './grok-tts-validate.ts';

Deno.test('applyCalmGrokPacing wraps whole story in single slow with pause before periods', () => {
  assertEquals(
    applyCalmGrokPacing('Birinci cümle. İkinci cümle!'),
    '<slow>Birinci cümle[pause]. İkinci cümle[long-pause]!</slow>',
  );
});

Deno.test('applyCalmGrokPacing upgrades legacy whole-story slow envelope', () => {
  assertEquals(
    applyCalmGrokPacing('<slow>Merhaba. Dünya.</slow>'),
    '<slow>Merhaba[pause]. Dünya[long-pause].</slow>',
  );
});

Deno.test('applyCalmGrokPacing normalizes legacy per-sentence slow to whole-story pacing', () => {
  assertEquals(
    applyCalmGrokPacing('<slow>Birinci.</slow> <slow>İkinci.</slow>'),
    '<slow>Birinci[pause]. İkinci[long-pause].</slow>',
  );
});

Deno.test('applyCalmGrokPacing is idempotent', () => {
  const once = applyCalmGrokPacing('A. B.');
  const twice = applyCalmGrokPacing(once);
  assertEquals(twice, once);
});

Deno.test('applyCalmGrokPacing uses long-pause at paragraph boundaries', () => {
  const out = applyCalmGrokPacing('Birinci paragraf.\n\nİkinci paragraf.');
  assertEquals(
    out,
    '<slow>Birinci paragraf[long-pause].\n\nİkinci paragraf[long-pause].</slow>',
  );
});

Deno.test('applyCalmGrokPacing strips legacy soft and re-applies pacing', () => {
  const out = applyCalmGrokPacing('<slow><soft>P1. P2.</soft></slow>');
  assertEquals(out.includes('<soft>'), false);
  assertEquals(out, '<slow>P1[pause]. P2[long-pause].</slow>');
});

Deno.test('hasCalmGrokPacingApplied detects whole-story slow plus pauses', () => {
  const paced = applyCalmGrokPacing('A. B.');
  assertEquals(hasCalmGrokPacingApplied(paced), true);
  assertEquals(hasCalmGrokPacingApplied('<slow>A. B.</slow>'), false);
});

Deno.test('buildGrokTtsChunks applies whole-story slow and pause tags', () => {
  const chunks = buildGrokTtsChunks('P1. P2.', 'calm', 5000);
  assertEquals(chunks.length, 1);
  assertEquals(chunks[0], '<slow>P1[pause]. P2[long-pause].</slow>');
});

Deno.test('buildGrokTtsChunks preserves LLM whisper inside slow envelope', () => {
  const input = 'P1. <whisper>P2.</whisper>';
  const chunks = buildGrokTtsChunks(input, 'playful', 5000);
  assertEquals(chunks.length, 1);
  assertMatch(chunks[0], /^<slow>P1\[pause\]\./);
  assertMatch(chunks[0], /<whisper>P2\[long-pause\]\.<\/whisper><\/slow>$/);
});

Deno.test('buildGrokTtsChunks handles paragraphs with long-pause', () => {
  const chunks = buildGrokTtsChunks('P1.\n\nP2.', 'calm', 5000);
  assertEquals(chunks.length, 1);
  assertEquals(chunks[0], '<slow>P1[long-pause].\n\nP2[long-pause].</slow>');
});

Deno.test('stripGrokInlinePauseTags removes pause markers only', () => {
  assertEquals(stripGrokInlinePauseTags('A [pause] B [long-pause] C'), 'A B C');
});

Deno.test('resolveXaiTextNormalization defaults to false', () => {
  assertEquals(resolveXaiTextNormalization(undefined), false);
  assertEquals(resolveXaiTextNormalization(''), false);
  assertEquals(resolveXaiTextNormalization('true'), true);
});

Deno.test('resolveXaiTtsSpeed defaults to 0.9 and clamps to xAI range', () => {
  assertEquals(XAI_TTS_DEFAULT_SPEED, 0.9);
  assertEquals(resolveXaiTtsSpeed(undefined), 0.9);
  assertEquals(resolveXaiTtsSpeed('0.85'), 0.85);
  assertEquals(resolveXaiTtsSpeed('0.5'), 0.7);
  assertEquals(resolveXaiTtsSpeed('2'), 1.5);
});

Deno.test('enrichGrokStoryTextTts applies whole-story slow and pause tags', () => {
  const plain = 'Merhaba. Dünya.';
  const raw = '<slow>Merhaba. Dünya.</slow>';
  const diag = diagnoseStoryTextTtsPair(plain, raw);
  assertEquals(diag.ok, true);
  const stored = enrichGrokStoryTextTts(diag.value!);
  assertEquals(stored, '<slow>Merhaba[pause]. Dünya[long-pause].</slow>');
});

Deno.test('isPerSentenceSlowMarkup still detects legacy multi-slow shape', () => {
  assertEquals(isPerSentenceSlowMarkup('<slow>A.</slow> <slow>B.</slow>'), true);
  assertEquals(isPerSentenceSlowMarkup('<slow>A[pause]. B[long-pause].</slow>'), false);
});

Deno.test('prepareGrokTtsForApi skips re-pacing when calm pacing already applied', () => {
  const stored = applyCalmGrokPacing('Merhaba. Dünya.');
  const once = prepareGrokTtsForApi(stored, { fromStoredStoryTts: true });
  const twice = prepareGrokTtsForApi(once, { fromStoredStoryTts: true });
  assertEquals(twice, once);
  assertEquals(once, '<slow>Merhaba[pause]. Dünya[long-pause].</slow>');
});

Deno.test('prepareGrokTtsForApi still paces plain text from story_text fallback', () => {
  assertEquals(
    prepareGrokTtsForApi('A. B.', { fromStoredStoryTts: false }),
    '<slow>A[pause]. B[long-pause].</slow>',
  );
});

Deno.test('prepareGrokTtsForApi re-paces legacy per-sentence stored markup', () => {
  assertEquals(
    prepareGrokTtsForApi('<slow>A.</slow> <slow>B.</slow>', { fromStoredStoryTts: true }),
    '<slow>A[pause]. B[long-pause].</slow>',
  );
});

Deno.test('resolveGrokOutputFormat defaults to 44100 Hz', () => {
  const fmt = resolveGrokOutputFormat();
  assertEquals(fmt.sample_rate, 44100);
  assertEquals(fmt.bit_rate, 128000);
});

Deno.test('validateStoryTextTtsPair accepts whisper without whole-story slow', () => {
  const plain = 'Merhaba dünya.';
  const tts = 'Merhaba <whisper>dünya.</whisper>';
  const validated = validateStoryTextTtsPair(plain, tts);
  assertEquals(validated, tts);
});

Deno.test('applyFinalSentenceDecreaseIntensityWrap still works on legacy per-sentence markup', () => {
  assertEquals(
    applyFinalSentenceDecreaseIntensityWrap('<slow>Birinci.</slow> <slow>İkinci.</slow>'),
    '<slow>Birinci.</slow> <slow><decrease-intensity>İkinci.</decrease-intensity></slow>',
  );
});
