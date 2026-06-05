// ── Enums / Literal types ────────────────────────────────────────────────

export type StoryLangCode = 'tr' | 'en' | 'de' | 'es';

export type ForeignWordsLevel = 'none' | 'few' | 'some' | 'phrases';

export type Perspective = 'first_person' | 'third_person';

export type StoryLength = 'short' | 'medium' | 'long';

export type StoryTone = 'very_soft' | 'fun' | 'adventure_safe';

export type FearLevel = 'none' | 'very_light' | 'fairy_tale_safe';

// ── Core preferences (mirrors Python StoryPreferences) ───────────────────

export interface StoryPreferences {
  main_purpose: string;
  content_language: StoryLangCode;
  foreign_target_language: StoryLangCode;
  foreign_words: ForeignWordsLevel;
  special_words: string[] | null;
  favorites: string[] | null;
  concept_value: string | null;
  perspective: Perspective;
  length: StoryLength;
  child_name: string | null;
  child_age: number | null;
  fantasy_level: number | null;
  tone: StoryTone | null;
  fear_level: FearLevel | null;
  image_style: string | null;
  story_setting: string | null;
  /** Pronunciation locale of `child_name` (mirrors profiles.name_locale). */
  child_name_locale: StoryLangCode | null;
}

// ── Mobile API request (mirrors Python MobileStoryGenerateRequest) ───────

export interface GoalsPayload {
  main_goal: string;
  concept?: string | null;
}

export interface PreferencesPayload {
  foreign_words: string;
  songs?: boolean | null;
  special_words?: string[] | null;
  interests?: string[] | null;
  story_participation: string;
  length?: string | null;
  include_child_name?: boolean;
  image_style?: string | null;
  fantasy_level?: number | null;
  story_setting?: string | null;
  include_narration?: boolean;
  elevenlabs_voice_id?: string | null;
  /** xAI Grok TTS voice (eve, leo, …) for low-quality audio. */
  xai_voice_id?: string | null;
  quality?: 'low' | 'high';
}

export interface EmotionalPayload {
  fears?: string[] | null;
  recent_events?: string | null;
}

export interface MobileStoryGenerateRequest {
  profile_id?: string | null;
  goals: GoalsPayload;
  preferences: PreferencesPayload;
  emotional?: EmotionalPayload | null;
  child_name?: string | null;
  child_age?: number | null;
  content_language?: StoryLangCode | null;
  foreign_target_language?: StoryLangCode | null;
  /** Locale of the child's name; informs prompt + TTS pronunciation hints. */
  child_name_locale?: StoryLangCode | null;
  /** `story-audio` bucket object path (e.g. `{userId}/narration_reference.m4a`). */
  reference_audio_storage_path?: string | null;
  /** Client: referans ses ile “klon” anlatım tercihi (metadata; TTS yine Grok/EL). */
  use_cloned_narration_voice?: boolean;
  /** Fish `POST /model` voice id (`_id`); required for `generate-story-clone` + Fish TTS. */
  fish_reference_id?: string | null;
}

// ── Conversion helpers ───────────────────────────────────────────────────

const STORY_LANGS: StoryLangCode[] = ['tr', 'en', 'de', 'es'];
const PRIMARY_MAIN_LANGS: StoryLangCode[] = ['tr', 'en', 'de', 'es'];

const DEFAULT_FOREIGN_FOR_MAIN: Record<string, StoryLangCode> = {
  tr: 'en',
  en: 'tr',
  de: 'en',
  es: 'en',
};

function coerceForeignTarget(main: StoryLangCode, foreignRaw: string | null | undefined): StoryLangCode {
  if (foreignRaw && (STORY_LANGS as string[]).includes(foreignRaw) && foreignRaw !== main) {
    return foreignRaw as StoryLangCode;
  }
  return DEFAULT_FOREIGN_FOR_MAIN[main] ?? 'en';
}

function coerceFantasyLevel(raw: number | null | undefined): number {
  if (raw == null) return 2;
  return Math.max(1, Math.min(3, Math.floor(raw)));
}

export function toStoryPreferences(payload: MobileStoryGenerateRequest): StoryPreferences {
  const perspective: Perspective =
    payload.preferences.story_participation === 'inside' ? 'first_person' : 'third_person';

  const lengthValue = (payload.preferences.length || 'medium') as StoryLength;
  const includeChildName = payload.preferences.include_child_name !== false;
  const childNameRaw = (payload.child_name || '').trim() || null;
  const finalChildName = includeChildName ? childNameRaw : null;

  const rawLang = payload.content_language || 'tr';
  const lang: StoryLangCode = (PRIMARY_MAIN_LANGS as string[]).includes(rawLang) ? rawLang : 'tr';
  const foreignTgt = coerceForeignTarget(lang, payload.foreign_target_language);

  let childAge = payload.child_age ?? null;
  if (childAge != null) {
    childAge = Math.max(0, Math.min(18, Math.floor(childAge)));
  }

  const fantasyLevel = coerceFantasyLevel(payload.preferences.fantasy_level);

  const rawNameLocale = payload.child_name_locale;
  const childNameLocale: StoryLangCode | null =
    rawNameLocale && (STORY_LANGS as string[]).includes(rawNameLocale)
      ? (rawNameLocale as StoryLangCode)
      : null;

  return {
    main_purpose: (payload.goals.main_goal || '').trim(),
    content_language: lang,
    foreign_target_language: foreignTgt,
    foreign_words: payload.preferences.foreign_words as ForeignWordsLevel,
    special_words: payload.preferences.special_words || [],
    favorites: payload.preferences.interests || [],
    concept_value: payload.goals.concept ?? null,
    perspective,
    length: lengthValue,
    child_name: finalChildName,
    child_age: childAge,
    fantasy_level: fantasyLevel,
    image_style: (payload.preferences.image_style || '3d_toy').trim() || '3d_toy',
    story_setting: payload.preferences.story_setting ?? null,
    tone: null,
    fear_level: null,
    child_name_locale: childNameLocale,
  };
}

// ── Response helpers ─────────────────────────────────────────────────────

export function makeStoryResponse(opts: {
  storyId?: string | null;
  storyText: string;
  title?: string | null;
  coverImageUrl: string | null;
  audioUrl: string | null;
  profileId: string | null;
  generationOrigin: string;
}): Record<string, unknown> {
  const out: Record<string, unknown> = {
    story_id: opts.storyId || crypto.randomUUID(),
    profile_id: opts.profileId,
    story_text: opts.storyText,
    cover_image_url: opts.coverImageUrl,
    audio_url: opts.audioUrl,
    is_favorite: false,
    created_at: new Date().toISOString(),
    generation_origin: opts.generationOrigin,
  };
  if (opts.title != null) {
    out.title = opts.title;
  }
  return out;
}

export function inferGenerationOrigin(mainGoal: string): 'sifirdan' | 'modifiye' {
  return (mainGoal || '').toLowerCase().startsWith('customize:') ? 'modifiye' : 'sifirdan';
}

export function storyPreferencesToSnapshot(prefs: StoryPreferences): Record<string, unknown> {
  return {
    main_purpose: prefs.main_purpose,
    concept_value: prefs.concept_value,
    foreign_words: prefs.foreign_words,
    favorites: prefs.favorites ?? [],
    perspective: prefs.perspective,
    length: prefs.length,
    story_setting: prefs.story_setting,
  };
}
