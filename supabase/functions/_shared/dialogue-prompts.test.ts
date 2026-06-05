import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import {
  buildDialoguePromptSection,
  getDialogueFewShotExample,
} from './prompts.ts';

Deno.test('getDialogueFewShotExample en uses English tags not Turkish', () => {
  const ex = getDialogueFewShotExample('en');
  assertEquals(ex.includes('whispered'), true);
  assertEquals(ex.includes('fısıldadı'), false);
});

Deno.test('getDialogueFewShotExample de uses German tags', () => {
  const ex = getDialogueFewShotExample('de');
  assertEquals(ex.includes('flüsterte'), true);
  assertEquals(ex.includes('fısıldadı'), false);
});

Deno.test('getDialogueFewShotExample es uses Spanish tags', () => {
  const ex = getDialogueFewShotExample('es');
  assertEquals(ex.includes('susurró'), true);
});

Deno.test('getDialogueFewShotExample unknown falls back to tr', () => {
  const ex = getDialogueFewShotExample('xx');
  assertEquals(ex.includes('fısıldadı'), true);
  assertEquals(ex.includes('whispered'), false);
});

Deno.test('buildDialoguePromptSection low_tier includes enhanced block', () => {
  const section = buildDialoguePromptSection('medium', 'low_tier', 'tr');
  assertEquals(section.includes('Do NOT pass key emotional beats'), true);
  assertEquals(section.includes('fısıldadı'), true);
});

Deno.test('buildDialoguePromptSection premium_legacy uses English few-shot', () => {
  const section = buildDialoguePromptSection('medium', 'premium_legacy', 'tr');
  assertEquals(section.includes('Do NOT pass key emotional beats'), false);
  assertEquals(section.includes('she whispered'), true);
});
