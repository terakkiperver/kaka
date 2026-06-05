import type { StoryPreferences } from './types.ts';
import {
  buildPrompt,
  buildCustomizationPrompt,
  buildFishClonePrompt,
  buildFishCloneCustomizationPrompt,
  VOICE_ROLE_WHITELIST,
  VOICE_MODIFIER_ENUMS,
  SCENE_MOOD_ENUM,
  SCENE_INTENSITY_ENUM,
  type SceneMood,
  type SceneIntensity,
  type VoiceRole,
  type StoryVariant,
  type StoryPromptOptions,
} from './prompts.ts';
import { getBlueprintById } from './blueprints.ts';
import {
  diagnoseStoryTextTtsPair,
  type StoryTextTtsValidationLog,
} from './grok-tts-validate.ts';
import { enrichGrokStoryTextTts } from './xai-tts.ts';
import { validateFishStoryTextPair } from './fish-tts-validate.ts';
import { geminiGenerateStoryJson, getGeminiStoryModelId } from './gemini-story.ts';
import { computeDialogueMetrics, type DialogueMetrics } from './dialogue-metrics.ts';
import { storyLengthPromptMeta } from './story-length-prompt.ts';
import { contentLanguage } from './prompts.ts';

// ── Types ────────────────────────────────────────────────────────────────

export interface StoryLlmPromptLog {
  model: string;
  kind: 'from_scratch' | 'customization';
  /** When kind is customization */
  tale_id?: string;
  /** Full single user message sent to the story LLM. */
  user_message: string;
  /** Length prompt experiment metadata (`STORY_LENGTH_PROMPT_VARIANT`). */
  length_prompt?: {
    variant: string;
    length: string;
    min_words: number;
    max_words: number;
  };
}

export type ReadAloudStyle = 'calm' | 'playful' | 'adventure';

export const READ_ALOUD_STYLES: ReadAloudStyle[] = ['calm', 'playful', 'adventure'];

export const DEFAULT_READ_ALOUD_STYLE: ReadAloudStyle = 'calm';

export function normalizeReadAloudStyle(value: unknown): ReadAloudStyle {
  if (typeof value === 'string') {
    const lower = value.trim().toLowerCase();
    if ((READ_ALOUD_STYLES as string[]).includes(lower)) {
      return lower as ReadAloudStyle;
    }
  }
  return DEFAULT_READ_ALOUD_STYLE;
}

export interface NarrationScriptLine {
  speaker: string;
  text: string;
}

export interface VoicePlanEntry {
  speaker: string;
  role: VoiceRole;
  archetype: string;
  gender: 'male' | 'female' | 'neutral';
  age: 'child' | 'adult';
  energy: 'low' | 'mid' | 'high';
  tempo: 'slow' | 'medium' | 'fast';
  texture: 'airy' | 'warm' | 'bright' | 'gravelly_soft' | 'whispery';
  affect: 'curious' | 'playful' | 'wise' | 'shy' | 'brave' | 'gentle' | 'mischievous';
  register: 'formal' | 'neutral' | 'colloquial';
  tone: string;
}

export interface StoryGenerationResult {
  title: string;
  story_text: string;
  /** Low-tier Grok TTS markup string; null when high tier or validation failed. */
  story_text_tts: string | null;
  /** Fish S2-Pro narration string (clone low pipeline); null when not used. */
  story_text_fish_tts: string | null;
  read_aloud_style: ReadAloudStyle;
  scene_moods: SceneMoodEntry[];
  /** Premium-only; null on low/standard or when validation fails. */
  narration_script: NarrationScriptLine[] | null;
  /** Premium-only; null on low/standard or when validation fails. */
  voice_plan: VoicePlanEntry[] | null;
  /** Low-tier / Fish clone observability; null on premium (high). */
  dialogue_metrics: DialogueMetrics | null;
  llm: StoryLlmPromptLog;
  /** Low-tier Grok `story_text_tts` validation audit; null when not applicable. */
  tts_validation: StoryTextTtsValidationLog | null;
}

function resolveLowStoryTextTts(
  plainStory: string,
  rawTts: string | null | undefined,
  includeNarration: boolean,
): { story_text_tts: string | null; tts_validation: StoryTextTtsValidationLog | null } {
  if (!includeNarration) {
    return { story_text_tts: null, tts_validation: null };
  }

  const diag = diagnoseStoryTextTtsPair(plainStory, rawTts);
  const log: StoryTextTtsValidationLog = {
    ok: diag.ok,
    reason: diag.reason,
    ...(diag.plain_chars != null ? { plain_chars: diag.plain_chars } : {}),
    ...(diag.raw_tts_chars != null ? { raw_tts_chars: diag.raw_tts_chars } : {}),
    ...(diag.disallowed_tag ? { disallowed_tag: diag.disallowed_tag } : {}),
    ...(diag.preview_plain_norm ? { preview_plain_norm: diag.preview_plain_norm } : {}),
    ...(diag.preview_tts_norm ? { preview_tts_norm: diag.preview_tts_norm } : {}),
  };

  if (!diag.ok) {
    console.warn(JSON.stringify({ tag: 'story_text_tts_validation', ...log }));
    return { story_text_tts: null, tts_validation: log };
  }

  const enriched = enrichGrokStoryTextTts(diag.value!);
  return { story_text_tts: enriched, tts_validation: log };
}

function lowTierDialogueMetrics(
  prefs: StoryPreferences,
  storyText: string,
): DialogueMetrics {
  return computeDialogueMetrics(storyText, contentLanguage(prefs));
}

// ── Premium voice plan validation helpers ────────────────────────────────

const VOICE_PLAN_DEFAULTS = {
  gender: 'neutral' as const,
  age: 'adult' as const,
  energy: 'mid' as const,
  tempo: 'medium' as const,
  texture: 'warm' as const,
  affect: 'gentle' as const,
  register: 'neutral' as const,
  tone: '',
  archetype: '',
};

function pickEnum<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  if (typeof value === 'string') {
    const lower = value.trim().toLowerCase();
    if ((allowed as readonly string[]).includes(lower)) {
      return lower as T;
    }
  }
  return fallback;
}

function normalizeRole(value: unknown): VoiceRole {
  return pickEnum(value, VOICE_ROLE_WHITELIST, 'narrator');
}

function normalizeNarrationScript(value: unknown): NarrationScriptLine[] | null {
  if (!Array.isArray(value)) return null;
  const out: NarrationScriptLine[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== 'object') return null;
    const obj = raw as Record<string, unknown>;
    const speaker = typeof obj.speaker === 'string' ? obj.speaker.trim() : '';
    const text = typeof obj.text === 'string' ? obj.text.trim() : '';
    if (!speaker || !text) return null;
    out.push({ speaker, text });
  }
  return out.length > 0 ? out : null;
}

function normalizeVoicePlan(value: unknown): VoicePlanEntry[] | null {
  if (!Array.isArray(value)) return null;
  const out: VoicePlanEntry[] = [];
  const seenSpeakers = new Set<string>();
  for (const raw of value) {
    if (!raw || typeof raw !== 'object') return null;
    const obj = raw as Record<string, unknown>;
    const speaker = typeof obj.speaker === 'string' ? obj.speaker.trim() : '';
    if (!speaker) return null;
    if (seenSpeakers.has(speaker)) continue;
    seenSpeakers.add(speaker);
    out.push({
      speaker,
      role: normalizeRole(obj.role),
      archetype: typeof obj.archetype === 'string' ? obj.archetype.trim() : VOICE_PLAN_DEFAULTS.archetype,
      gender: pickEnum(obj.gender, VOICE_MODIFIER_ENUMS.gender, VOICE_PLAN_DEFAULTS.gender),
      age: pickEnum(obj.age, VOICE_MODIFIER_ENUMS.age, VOICE_PLAN_DEFAULTS.age),
      energy: pickEnum(obj.energy, VOICE_MODIFIER_ENUMS.energy, VOICE_PLAN_DEFAULTS.energy),
      tempo: pickEnum(obj.tempo, VOICE_MODIFIER_ENUMS.tempo, VOICE_PLAN_DEFAULTS.tempo),
      texture: pickEnum(obj.texture, VOICE_MODIFIER_ENUMS.texture, VOICE_PLAN_DEFAULTS.texture),
      affect: pickEnum(obj.affect, VOICE_MODIFIER_ENUMS.affect, VOICE_PLAN_DEFAULTS.affect),
      register: pickEnum(obj.register, VOICE_MODIFIER_ENUMS.register, VOICE_PLAN_DEFAULTS.register),
      tone: typeof obj.tone === 'string' ? obj.tone.trim() : VOICE_PLAN_DEFAULTS.tone,
    });
  }
  return out.length > 0 ? out : null;
}

/**
 * Validates the narration_script + voice_plan pair against story_text.
 * Returns null for both if anything looks broken so callers fall back to
 * single-voice synthesis (Phase 4 design).
 */
export function validatePremiumNarrationPair(
  storyText: string,
  rawScript: unknown,
  rawPlan: unknown,
): { script: NarrationScriptLine[] | null; plan: VoicePlanEntry[] | null } {
  const script = normalizeNarrationScript(rawScript);
  const plan = normalizeVoicePlan(rawPlan);
  if (!script || !plan) return { script: null, plan: null };

  const planSpeakers = new Set(plan.map((p) => p.speaker));
  for (const line of script) {
    if (!planSpeakers.has(line.speaker)) {
      return { script: null, plan: null };
    }
  }

  const stripped = (s: string) => s.replace(/\s+/g, ' ').trim();
  const reconstructed = stripped(script.map((l) => l.text).join(' '));
  const target = stripped(storyText);
  if (!reconstructed || !target || reconstructed !== target) {
    return { script: null, plan: null };
  }

  return { script, plan };
}

// ── JSON parsing helpers ─────────────────────────────────────────────────

export function stripMarkdownJsonFence(raw: string): string {
  let text = raw.trim();
  if (!text.startsWith('```')) return text;
  const lines = text.split('\n');
  if (lines.length > 0 && lines[0].startsWith('```')) {
    lines.splice(0, 1);
  }
  if (lines.length > 0 && lines[lines.length - 1].trim() === '```') {
    lines.pop();
  }
  return lines.join('\n').trim();
}

export interface ParsedStoryGeneration {
  title: string;
  story_text: string;
  /** Raw LLM `story_text_tts` (low tier); validated in generateStory when variant is low. */
  raw_story_text_tts: string | null;
  read_aloud_style: ReadAloudStyle;
  raw_scene_moods: unknown;
  /** Raw, unvalidated narration_script payload (premium only). */
  raw_narration_script: unknown;
  /** Raw, unvalidated voice_plan payload (premium only). */
  raw_voice_plan: unknown;
}

/** Recover title/body when the model returned JSON but strict parse failed (truncated fence, etc.). */
function tryParseEmbeddedStoryJson(text: string): ParsedStoryGeneration | null {
  const trimmed = text.trim();
  if (!trimmed.startsWith('{')) return null;
  try {
    const data = JSON.parse(trimmed) as Record<string, unknown>;
    const st = typeof data.story_text === 'string' ? data.story_text.trim() : '';
    if (!st) return null;
    const title = typeof data.title === 'string' ? data.title.trim() : '';
    const style = normalizeReadAloudStyle(data.read_aloud_style);
    const rawTtsField = data.story_text_tts;
    const raw_story_text_tts =
      typeof rawTtsField === 'string' && rawTtsField.trim() !== '' ? rawTtsField.trim() : null;
    return {
      title: title ? title.slice(0, 200) : deriveTitleFallback(st),
      story_text: st,
      raw_story_text_tts,
      read_aloud_style: style,
      raw_scene_moods: data.scene_moods,
      raw_narration_script: data.narration_script,
      raw_voice_plan: data.voice_plan,
    };
  } catch {
    return null;
  }
}

export function parseStoryGenerationJson(raw: string): ParsedStoryGeneration {
  const text = stripMarkdownJsonFence(raw);
  try {
    const data = JSON.parse(text);
    if (data && typeof data === 'object') {
      const title = (data.title || '').trim();
      const st = (data.story_text || '').trim();
      const style = normalizeReadAloudStyle(data.read_aloud_style);
      const rawTtsField = (data as Record<string, unknown>).story_text_tts;
      const raw_story_text_tts =
        typeof rawTtsField === 'string' && rawTtsField.trim() !== '' ? rawTtsField.trim() : null;
      if (st) {
        return {
          title: title ? title.slice(0, 200) : deriveTitleFallback(st),
          story_text: st,
          raw_story_text_tts,
          read_aloud_style: style,
          raw_scene_moods: (data as Record<string, unknown>).scene_moods,
          raw_narration_script: (data as Record<string, unknown>).narration_script,
          raw_voice_plan: (data as Record<string, unknown>).voice_plan,
        };
      }
    }
  } catch {
    // fall through
  }
  const embedded = tryParseEmbeddedStoryJson(text);
  if (embedded) return embedded;
  const st = raw.trim();
  if (!st) throw new Error('Empty story generation response');
  return {
    title: deriveTitleFallback(st),
    story_text: st,
    raw_story_text_tts: null,
    read_aloud_style: DEFAULT_READ_ALOUD_STYLE,
    raw_scene_moods: undefined,
    raw_narration_script: undefined,
    raw_voice_plan: undefined,
  };
}

export interface ParsedFishStoryGeneration {
  title: string;
  story_text: string;
  raw_story_text_fish_tts: string | null;
  read_aloud_style: ReadAloudStyle;
  raw_scene_moods: unknown;
}

export function parseStoryFishCloneJson(raw: string): ParsedFishStoryGeneration {
  const text = stripMarkdownJsonFence(raw);
  try {
    const data = JSON.parse(text);
    if (data && typeof data === 'object') {
      const title = (data.title || '').trim();
      const st = (data.story_text || '').trim();
      const style = normalizeReadAloudStyle(data.read_aloud_style);
      const rawFish = (data as Record<string, unknown>).story_text_fish_tts;
      const raw_story_text_fish_tts =
        typeof rawFish === 'string' && rawFish.trim() !== '' ? rawFish.trim() : null;
      if (st) {
        return {
          title: title ? title.slice(0, 200) : deriveTitleFallback(st),
          story_text: st,
          raw_story_text_fish_tts,
          read_aloud_style: style,
          raw_scene_moods: (data as Record<string, unknown>).scene_moods,
        };
      }
    }
  } catch {
    // fall through
  }
  const st = raw.trim();
  if (!st) throw new Error('Empty story generation response');
  return {
    title: deriveTitleFallback(st),
    story_text: st,
    raw_story_text_fish_tts: null,
    read_aloud_style: DEFAULT_READ_ALOUD_STYLE,
    raw_scene_moods: undefined,
  };
}

export type SceneDialogDensity = 'none' | 'low' | 'medium' | 'high';
const SCENE_DIALOG_DENSITY = ['none', 'low', 'medium', 'high'] as const;

export interface SceneMoodEntry {
  scene_id: number;
  mood: SceneMood;
  intensity: SceneIntensity;
  start_anchor_text: string;
  end_anchor_text: string;
  dialog_density: SceneDialogDensity;
}

function normalizedStoryTextSpaces(text: string): string {
  return text.replace(/\s+/g, ' ').trim().toLowerCase();
}

function normalizeSceneMoods(raw: unknown, storyText: string, fallbackStyle: ReadAloudStyle): SceneMoodEntry[] {
  const fallbackMood: SceneMood =
    fallbackStyle === 'playful' ? 'playful' : fallbackStyle === 'adventure' ? 'wonder' : 'calm';

  if (!Array.isArray(raw) || raw.length === 0) {
    return [{
      scene_id: 1,
      mood: fallbackMood,
      intensity: 'low',
      start_anchor_text: '',
      end_anchor_text: '',
      dialog_density: 'low',
    }];
  }

  const textNorm = normalizedStoryTextSpaces(storyText);
  const out: SceneMoodEntry[] = [];
  let expectedSceneId = 1;
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const sceneId = typeof obj.scene_id === 'number' ? Math.floor(obj.scene_id) : Number.NaN;
    if (!Number.isFinite(sceneId) || sceneId !== expectedSceneId) continue;

    const mood = typeof obj.mood === 'string' ? obj.mood.trim().toLowerCase() : '';
    const intensity = typeof obj.intensity === 'string' ? obj.intensity.trim().toLowerCase() : '';
    const startAnchor = typeof obj.start_anchor_text === 'string' ? obj.start_anchor_text.trim() : '';
    const endAnchor = typeof obj.end_anchor_text === 'string' ? obj.end_anchor_text.trim() : '';
    const dialogDensity = typeof obj.dialog_density === 'string' ? obj.dialog_density.trim().toLowerCase() : '';

    if (!(SCENE_MOOD_ENUM as readonly string[]).includes(mood)) continue;
    if (!(SCENE_INTENSITY_ENUM as readonly string[]).includes(intensity)) continue;
    if (!(SCENE_DIALOG_DENSITY as readonly string[]).includes(dialogDensity)) continue;

    const startOk = !startAnchor || textNorm.includes(normalizedStoryTextSpaces(startAnchor));
    const endOk = !endAnchor || textNorm.includes(normalizedStoryTextSpaces(endAnchor));
    if (!startOk || !endOk) continue;

    out.push({
      scene_id: sceneId,
      mood: mood as SceneMood,
      intensity: intensity as SceneIntensity,
      start_anchor_text: startAnchor,
      end_anchor_text: endAnchor,
      dialog_density: dialogDensity as SceneDialogDensity,
    });
    expectedSceneId += 1;
  }

  if (!out.length) {
    return [{
      scene_id: 1,
      mood: fallbackMood,
      intensity: 'low',
      start_anchor_text: '',
      end_anchor_text: '',
      dialog_density: 'low',
    }];
  }

  return out;
}

export function deriveTitleFallback(storyText: string): string {
  let line = (storyText || '').trim().split('\n', 1)[0];
  for (const sep of ['.', '!', '?']) {
    if (line.includes(sep)) {
      line = line.split(sep, 1)[0];
      break;
    }
  }
  const t = line.trim();
  return (t ? t.slice(0, 120) : 'Story') || 'Story';
}

// ── Story generation: Gemini (low) + Anthropic Messages (high) ───────────

async function anthropicGenerateStoryText(prompt: string, model: string): Promise<string> {
  const apiKey = Deno.env.get('ANTHROPIC_API_KEY');
  if (!apiKey) throw new Error('ANTHROPIC_API_KEY not set');

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model,
      max_tokens: 8192,
      messages: [{ role: 'user', content: prompt }],
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Anthropic API error ${res.status}: ${body}`);
  }

  const data = await res.json();
  return data.content?.[0]?.text ?? '';
}

export async function generateStory(
  prefs: StoryPreferences,
  model = 'claude-haiku-4-5',
  variant: StoryVariant = 'low',
  promptOpts?: StoryPromptOptions,
): Promise<StoryGenerationResult> {
  const includeNarration = promptOpts?.includeNarration ?? true;
  const prompt = buildPrompt(prefs, variant, promptOpts);
  const useGemini = variant === 'low';
  const logModel = useGemini ? getGeminiStoryModelId() : model;
  const raw = useGemini
    ? await geminiGenerateStoryJson(prompt)
    : await anthropicGenerateStoryText(prompt, model);
  const parsed = parseStoryGenerationJson(raw);
  const sceneMoods = normalizeSceneMoods(
    variant === 'low' ? undefined : parsed.raw_scene_moods,
    parsed.story_text,
    parsed.read_aloud_style,
  );

  let narrationScript: NarrationScriptLine[] | null = null;
  let voicePlan: VoicePlanEntry[] | null = null;
  if (variant === 'high') {
    const validated = validatePremiumNarrationPair(
      parsed.story_text,
      parsed.raw_narration_script,
      parsed.raw_voice_plan,
    );
    narrationScript = validated.script;
    voicePlan = validated.plan;
  }

  const { story_text_tts: storyTextTts, tts_validation: ttsValidation } =
    variant === 'low'
      ? resolveLowStoryTextTts(parsed.story_text, parsed.raw_story_text_tts, includeNarration)
      : { story_text_tts: null, tts_validation: null };

  return {
    title: parsed.title,
    story_text: parsed.story_text,
    story_text_tts: storyTextTts,
    story_text_fish_tts: null,
    read_aloud_style: parsed.read_aloud_style,
    scene_moods: sceneMoods,
    narration_script: narrationScript,
    voice_plan: voicePlan,
    dialogue_metrics:
      variant === 'low' ? lowTierDialogueMetrics(prefs, parsed.story_text) : null,
    llm: {
      model: logModel,
      kind: 'from_scratch',
      user_message: prompt,
      length_prompt: storyLengthPromptMeta(prefs.length),
    },
    tts_validation: ttsValidation,
  };
}

export async function generateStoryFishClone(
  prefs: StoryPreferences,
  _model = 'claude-haiku-4-5',
  promptOpts?: StoryPromptOptions,
): Promise<StoryGenerationResult> {
  const includeNarration = promptOpts?.includeNarration ?? true;
  const prompt = buildFishClonePrompt(prefs, promptOpts);
  const logModel = getGeminiStoryModelId();
  const raw = await geminiGenerateStoryJson(prompt);
  const parsed = parseStoryFishCloneJson(raw);
  const sceneMoods = normalizeSceneMoods(undefined, parsed.story_text, parsed.read_aloud_style);

  const story_text_fish_tts = includeNarration
    ? (validateFishStoryTextPair(parsed.story_text, parsed.raw_story_text_fish_tts) ?? parsed.story_text)
    : null;

  return {
    title: parsed.title,
    story_text: parsed.story_text,
    story_text_tts: null,
    story_text_fish_tts,
    read_aloud_style: parsed.read_aloud_style,
    scene_moods: sceneMoods,
    narration_script: null,
    voice_plan: null,
    dialogue_metrics: lowTierDialogueMetrics(prefs, parsed.story_text),
    llm: {
      model: logModel,
      kind: 'from_scratch',
      user_message: prompt,
      length_prompt: storyLengthPromptMeta(prefs.length),
    },
    tts_validation: null,
  };
}

// ── Customised story generation ──────────────────────────────────────────

export async function generateCustomizedStory(
  taleId: string,
  prefs: StoryPreferences,
  model = 'claude-haiku-4-5',
  variant: StoryVariant = 'low',
  promptOpts?: StoryPromptOptions,
): Promise<StoryGenerationResult> {
  const includeNarration = promptOpts?.includeNarration ?? true;
  const blueprint = getBlueprintById(taleId);
  if (!blueprint) throw new Error(`Fairy tale blueprint with id '${taleId}' not found`);

  const prompt = buildCustomizationPrompt(blueprint, prefs, variant, promptOpts);
  const useGemini = variant === 'low';
  const logModel = useGemini ? getGeminiStoryModelId() : model;
  const raw = useGemini
    ? await geminiGenerateStoryJson(prompt)
    : await anthropicGenerateStoryText(prompt, model);
  const parsed = parseStoryGenerationJson(raw);
  const sceneMoods = normalizeSceneMoods(
    variant === 'low' ? undefined : parsed.raw_scene_moods,
    parsed.story_text,
    parsed.read_aloud_style,
  );

  let narrationScript: NarrationScriptLine[] | null = null;
  let voicePlan: VoicePlanEntry[] | null = null;
  if (variant === 'high') {
    const validated = validatePremiumNarrationPair(
      parsed.story_text,
      parsed.raw_narration_script,
      parsed.raw_voice_plan,
    );
    narrationScript = validated.script;
    voicePlan = validated.plan;
  }

  const { story_text_tts: storyTextTts, tts_validation: ttsValidation } =
    variant === 'low'
      ? resolveLowStoryTextTts(parsed.story_text, parsed.raw_story_text_tts, includeNarration)
      : { story_text_tts: null, tts_validation: null };

  return {
    title: parsed.title,
    story_text: parsed.story_text,
    story_text_tts: storyTextTts,
    story_text_fish_tts: null,
    read_aloud_style: parsed.read_aloud_style,
    scene_moods: sceneMoods,
    narration_script: narrationScript,
    voice_plan: voicePlan,
    dialogue_metrics:
      variant === 'low' ? lowTierDialogueMetrics(prefs, parsed.story_text) : null,
    llm: {
      model: logModel,
      kind: 'customization',
      tale_id: taleId,
      user_message: prompt,
      length_prompt: storyLengthPromptMeta(prefs.length),
    },
    tts_validation: ttsValidation,
  };
}

export async function generateCustomizedStoryFishClone(
  taleId: string,
  prefs: StoryPreferences,
  _model = 'claude-haiku-4-5',
  promptOpts?: StoryPromptOptions,
): Promise<StoryGenerationResult> {
  const includeNarration = promptOpts?.includeNarration ?? true;
  const blueprint = getBlueprintById(taleId);
  if (!blueprint) throw new Error(`Fairy tale blueprint with id '${taleId}' not found`);

  const prompt = buildFishCloneCustomizationPrompt(blueprint, prefs, promptOpts);
  const logModel = getGeminiStoryModelId();
  const raw = await geminiGenerateStoryJson(prompt);
  const parsed = parseStoryFishCloneJson(raw);
  const sceneMoods = normalizeSceneMoods(undefined, parsed.story_text, parsed.read_aloud_style);

  const story_text_fish_tts = includeNarration
    ? (validateFishStoryTextPair(parsed.story_text, parsed.raw_story_text_fish_tts) ?? parsed.story_text)
    : null;

  return {
    title: parsed.title,
    story_text: parsed.story_text,
    story_text_tts: null,
    story_text_fish_tts,
    read_aloud_style: parsed.read_aloud_style,
    scene_moods: sceneMoods,
    narration_script: null,
    voice_plan: null,
    dialogue_metrics: lowTierDialogueMetrics(prefs, parsed.story_text),
    llm: {
      model: logModel,
      kind: 'customization',
      tale_id: taleId,
      user_message: prompt,
      length_prompt: storyLengthPromptMeta(prefs.length),
    },
    tts_validation: null,
  };
}
