/**
 * Run: deno test -A supabase/functions/_shared/voice_role_map_narrator_patch_test.ts
 */
import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import {
  applyNarratorClassVoiceSettingsPatch,
  modifiersToVoiceSettings,
} from './voice-role-map.ts';

Deno.test('applyNarratorClassVoiceSettingsPatch leaves child_hero unchanged', () => {
  const base = modifiersToVoiceSettings({ readAloudStyle: 'calm' });
  const out = applyNarratorClassVoiceSettingsPatch(base, { role: 'child_hero', readAloudStyle: 'calm' });
  assertEquals(out, base);
});

Deno.test('narrator vs guide_mentor differ for calm (style/speed/stability bounds)', () => {
  const base = modifiersToVoiceSettings({ readAloudStyle: 'calm' });
  const n = applyNarratorClassVoiceSettingsPatch(base, { role: 'narrator', readAloudStyle: 'calm' });
  const g = applyNarratorClassVoiceSettingsPatch(base, { role: 'guide_mentor', readAloudStyle: 'calm' });
  assertEquals(n.style! > g.style!, true);
  assertEquals(n.speed! > g.speed!, true);
  assertEquals(g.stability! >= n.stability!, true);
  assertEquals(g.similarity_boost, 0.72);
});

Deno.test('adventure caps still respected for guide_mentor', () => {
  const base = modifiersToVoiceSettings({ readAloudStyle: 'adventure' });
  const g = applyNarratorClassVoiceSettingsPatch(base, { role: 'guide_mentor', readAloudStyle: 'adventure' });
  assertEquals(g.speed! >= 1.0, true);
  assertEquals(g.speed! <= 1.12, true);
});
