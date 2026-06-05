import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import {
  assertOnlyAllowedGrokMarkup,
  diagnoseStoryTextTtsPair,
  firstDisallowedGrokTag,
  stripAllowedGrokControls,
  validateStoryTextTtsPair,
} from './grok-tts-validate.ts';

Deno.test('assertOnlyAllowedGrokMarkup accepts expressive tags', () => {
  const t = '<slow>Merhaba <whisper>utandım</whisper> [pause] <emphasis>evet</emphasis>.</slow>';
  assertEquals(assertOnlyAllowedGrokMarkup(t), true);
});

Deno.test('assertOnlyAllowedGrokMarkup rejects unknown xml tag', () => {
  assertEquals(assertOnlyAllowedGrokMarkup('<foo>bar</foo>'), false);
});

Deno.test('assertOnlyAllowedGrokMarkup rejects unknown inline tag', () => {
  assertEquals(assertOnlyAllowedGrokMarkup('Hi [scream] there.'), false);
});

Deno.test('firstDisallowedGrokTag returns tag name', () => {
  assertEquals(firstDisallowedGrokTag('Hi [whispered] there.'), 'whispered');
  assertEquals(firstDisallowedGrokTag('<slow>ok</slow>'), null);
});

Deno.test('diagnoseStoryTextTtsPair reports missing_raw_tts', () => {
  const d = diagnoseStoryTextTtsPair('Merhaba.', null);
  assertEquals(d.ok, false);
  assertEquals(d.reason, 'missing_raw_tts');
  assertEquals(d.value, null);
});

Deno.test('diagnoseStoryTextTtsPair reports disallowed_markup', () => {
  const d = diagnoseStoryTextTtsPair('Merhaba.', '<slow>Hi [soft] there.</slow>');
  assertEquals(d.reason, 'disallowed_markup');
  assertEquals(d.disallowed_tag, 'soft');
});

Deno.test('diagnoseStoryTextTtsPair reports wording_mismatch', () => {
  const d = diagnoseStoryTextTtsPair('Merhaba dünya.', '<slow>Merhaba ay.</slow>');
  assertEquals(d.reason, 'wording_mismatch');
  assertEquals(d.preview_plain_norm, 'merhaba dünya.');
});

Deno.test('validateStoryTextTtsPair accepts whisper and emphasis', () => {
  const plain = 'Utandım. Evet dedim. Ne güzel!';
  const tts =
    '<slow>Utandım. <whisper>Evet dedim.</whisper> [pause] <emphasis>Ne güzel!</emphasis></slow>';
  assertEquals(validateStoryTextTtsPair(plain, tts), tts);
});

Deno.test('validateStoryTextTtsPair rejects wording mismatch', () => {
  const plain = 'Merhaba dünya.';
  const tts = '<slow>Merhaba ay.</slow>';
  assertEquals(validateStoryTextTtsPair(plain, tts), null);
});

Deno.test('validateStoryTextTtsPair accepts when tts omits dialogue quotes', () => {
  const plain = 'Ece durdu. "Orada kim var?" diye fısıldadı.';
  const tts =
    '<slow>Ece durdu. Orada kim var? diye fısıldadı.</slow>';
  assertEquals(validateStoryTextTtsPair(plain, tts), tts);
});

Deno.test('validateStoryTextTtsPair accepts guillemet quotes on plain only', () => {
  const plain = '«Merhaba,» dedi Çıt.';
  const tts = '<slow>Merhaba, dedi Çıt.</slow>';
  assertEquals(validateStoryTextTtsPair(plain, tts), tts);
});

Deno.test('stripAllowedGrokControls removes nested wrapping', () => {
  const t = '<slow><soft>P1</soft> [pause] <whisper>P2</whisper></slow>';
  assertEquals(stripAllowedGrokControls(t), 'P1 P2');
});
