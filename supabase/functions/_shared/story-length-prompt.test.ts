import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import {
  buildStoryLengthPreferenceLine,
  buildStoryLengthRequirementsBlock,
  getStoryLengthPromptVariant,
  resolveStoryLengthKey,
  STORY_LENGTH_TARGETS,
} from './story-length-prompt.ts';

Deno.test('resolveStoryLengthKey defaults unknown to medium', () => {
  assertEquals(resolveStoryLengthKey(undefined), 'medium');
  assertEquals(resolveStoryLengthKey('short'), 'short');
});

Deno.test('strict_min preference line mentions minimum', () => {
  const line = buildStoryLengthPreferenceLine('short', 'strict_min');
  assertEquals(line.includes('minimum 350'), true);
  assertEquals(line.includes('approximately'), false);
});

Deno.test('legacy variant uses approximately wording', () => {
  const block = buildStoryLengthRequirementsBlock('short', 'legacy');
  assertEquals(block.includes('approximately'), true);
  assertEquals(block.includes('MUST'), false);
});

Deno.test('strict_min_scaffold adds paragraph structure for short', () => {
  const block = buildStoryLengthRequirementsBlock('short', 'strict_min_scaffold');
  assertEquals(block.includes('4-5 paragraphs'), true);
  assertEquals(block.includes(`at least ${STORY_LENGTH_TARGETS.short.minWords} words`), true);
});

Deno.test('getStoryLengthPromptVariant defaults to strict_min when env unset', () => {
  assertEquals(getStoryLengthPromptVariant(), 'strict_min');
});
