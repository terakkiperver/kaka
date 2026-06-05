import type { NavigatorScreenParams } from '@react-navigation/native';

// ─── Auth ───────────────────────────────────────────────────────────────────
export interface User {
  id: string;
  email: string;
  subscription_tier: 'free' | 'premium';
}

// ─── Profile ─────────────────────────────────────────────────────────────────
/** Locale of the child's name; informs TTS pronunciation hints. */
export type NameLocale = 'tr' | 'en' | 'de' | 'es';

export interface Profile {
  profile_id: string;
  child_name: string;
  birth_date: string;
  age?: number;
  gender?: 'male' | 'female';
  photo_uri?: string;
  language_development?: string;
  thinking_style?: string;
  /** Pronunciation locale for child_name (e.g. Turkish name read in any story language). */
  name_locale?: NameLocale;
}

export interface CreateProfileRequest {
  child_name: string;
  birth_date: string;
  gender?: 'male' | 'female';
  photo_uri?: string;
  language_development?: string;
  thinking_style?: string;
  name_locale?: NameLocale;
}

// ─── Story ───────────────────────────────────────────────────────────────────
export interface SentenceTimeline {
  text: string;
  startMs: number;
  endMs: number;
  index: number;
}

export type StorySceneMood =
  | 'opening'
  | 'calm'
  | 'wonder'
  | 'playful'
  | 'tense_safe'
  | 'chase'
  | 'sad'
  | 'triumphant'
  | 'lullaby';

export interface SceneMoodEntry {
  scene_id: number;
  mood: StorySceneMood;
  intensity: 'low' | 'high';
  start_anchor_text: string;
  end_anchor_text: string;
  dialog_density: 'none' | 'low' | 'medium' | 'high';
}

export interface MusicCuePlan {
  mother_track_pack: string;
  full_file: string;
  minimal_file: string;
  scenes: Array<{
    scene_id: number;
    mood: StorySceneMood;
    intensity: 'low' | 'high';
    start_ms: number;
    end_ms: number;
    dialog_density: 'none' | 'low' | 'medium' | 'high';
  }>;
  intro: { music_lead_in_ms: number };
  outro: { music_tail_ms: number; fade_out_ms: number };
}

export interface Story {
  story_id: string;
  profile_id?: string;
  /** GPT-generated list title when present (API / newer records). */
  title?: string;
  story_text: string;
  /** Legacy column; new stories use TTS on `story_text` only. Non-null on older rows only. */
  story_text_tts?: string | null;
  /** Fish S2-Pro narration input when using clone + low-quality pipeline. */
  story_text_fish_tts?: string | null;
  cover_image_url?: string | null;
  audio_url?: string | null;
  audio_timeline?: SentenceTimeline[] | null;
  audio_duration_ms?: number | null;
  scene_moods?: SceneMoodEntry[] | null;
  music_cue_plan?: MusicCuePlan | null;
  preference_snapshot?: {
    main_purpose?: string;
    concept_value?: string;
    foreign_words?: string;
    favorites?: string[];
    perspective?: string;
    length?: string;
    story_setting?: string;
  } | null;
  /** Server-side audit: llm, image, audio prompts (JSON from `stories.generation_prompts`). */
  generation_prompts?: Record<string, unknown> | null;
  is_favorite: boolean;
  created_at: string;
  generation_origin?: 'sifirdan' | 'modifiye';
  /** Server-side narration pipeline; `processing` while image/audio may still be generating. */
  media_status?: 'processing' | 'ready' | 'partial' | 'failed';
  /** True when the user disabled narration — no audio will be produced. */
  audio_skipped?: boolean;
}

/** JSON body from `generate-story` Edge Function (fields map to `Story` after client normalizes ids). */
export interface StoryGenerationResponse {
  story_id?: string;
  id?: string;
  title: string;
  story_text: string;
  story_text_tts?: string | null;
  story_text_fish_tts?: string | null;
  cover_image_url?: string | null;
  audio_url?: string | null;
  audio_timeline?: SentenceTimeline[] | null;
  audio_duration_ms?: number | null;
  scene_moods?: SceneMoodEntry[] | null;
  music_cue_plan?: MusicCuePlan | null;
  preference_snapshot?: Story['preference_snapshot'];
  generation_prompts?: Story['generation_prompts'];
  media_status?: Story['media_status'];
  audio_skipped?: boolean;
  created_at: string;
}

export interface StoryFormData {
  profile_id?: string;
  main_purpose: string;
  concept_value?: string;
  foreign_words: 'none' | 'few' | 'some' | 'phrases';
  special_words: string[];
  favorites: string[];
  include_child_name: 'yes' | 'no';
  length: 'short' | 'medium' | 'long';
  /** Seslendirme (TTS); maliyet uzunluğa göre değişir. */
  include_narration: boolean;
  image_style?: string;
  /** Masal ortamı (opsiyonel). */
  story_setting?: 'nature' | 'home' | 'fantasy' | 'city';
  /** Hikaye uretim + seslendirme kalitesi. low=Gemini 2.5 Pro+xAI Grok TTS, high=Sonnet+ElevenLabs. */
  quality?: 'low' | 'high';
  /**
   * Grok yolunda: varsayılan ses yerine referans MP3 ile işaretlenen “klon” anlatım tercihi.
   * Gerçek ses üretimi yine Grok/EL; Edge’de referans storage metadata ile birlikte işlenir.
   */
  use_cloned_narration_voice?: boolean;
}

/** Supported narrative / L2 languages (matches backend `StoryLangCode`). */
export const STORY_LANG_CODES = ['en', 'es', 'de', 'tr'] as const;
export type StoryContentLanguage = (typeof STORY_LANG_CODES)[number];
/** Story main-language picker allowlist; keep separate for reversible rollout. */
export const PRIMARY_STORY_LANG_CODES = ['en', 'de', 'tr', 'es'] as const;
export type PrimaryStoryContentLanguage = (typeof PRIMARY_STORY_LANG_CODES)[number];

export interface StoryGenerationRequest {
  profile_id?: string;
  /** From active profile when include_child_name is true. */
  child_name?: string;
  /** From profile age or computed from birth_date. */
  child_age?: number;
  /** Main narrative language for the LLM. */
  content_language?: StoryContentLanguage;
  /** Language to sprinkle when foreign_words ≠ none; must differ from content_language. */
  foreign_target_language?: StoryContentLanguage;
  /** Pronunciation locale of `child_name`; from active profile when set. */
  child_name_locale?: NameLocale;
  goals: {
    main_goal: string;
    concept?: string;
  };
  preferences: {
    foreign_words: string;
    songs?: boolean;
    special_words?: string[];
    interests?: string[];
    story_participation: 'inside' | 'outside';
    length?: string;
    include_child_name?: boolean;
    image_style?: string;
    /** 1 = realistic, 2 = mild fantasy, 3 = full fantasy */
    fantasy_level?: number;
    /** When false, server skips TTS / narration audio generation. */
    include_narration?: boolean;
    /** Ortam seçimi (nature | home | fantasy | city). */
    story_setting?: string;
    /** ElevenLabs voice_id for TTS narration (optional; server uses default when empty). */
    elevenlabs_voice_id?: string;
    /** xAI Grok TTS built-in voice id (e.g. eve, leo) for low-quality narration. */
    xai_voice_id?: string;
    /** Uretim kalitesi; LLM ve TTS seciminde kullanilir. */
    quality?: 'low' | 'high';
  };
  /** Referans kayıt `story-audio` bucket içindeki yol (userId/dosya); klon tercihi ile birlikte. */
  reference_audio_storage_path?: string | null;
  /** Grok anlatımda referans MP3 ile eşlenik üretim bayrağı. */
  use_cloned_narration_voice?: boolean;
  /** Fish `POST /model` id; required with `generate-story-clone` when clone + low + narration. */
  fish_reference_id?: string | null;
  emotional?: {
    fears?: string[];
    recent_events?: string | null;
  };
}

// ─── Subscription ─────────────────────────────────────────────────────────────
export interface SubscriptionStatus {
  tier: 'free' | 'premium';
  status: 'active' | 'inactive' | 'cancelled';
  quota: {
    stories_remaining: number;
    stories_limit: number;
  };
}

// ─── Navigation ──────────────────────────────────────────────────────────────
export type RootStackParamList = {
  Splash: undefined;
  VeniSplash: undefined;
  Onboarding: undefined;
  Auth: undefined;
  ProfileSetup: undefined;
  Main: undefined;
  /** Full-screen (not the Account modal) */
  VoiceClone: undefined;
  /** Ninni & rahatlatıcı sesler — sleep sounds + lullabies hub.
   *  `autoplayLullabyId`: start this lullaby on focus (story autoplay session end). */
  Sounds: { autoplayLullabyId?: string } | undefined;
  /** Token satın alma — Root’ta; tab bar yok, VoiceClone ile aynı tam ekran */
  TokenPurchase: undefined;
  /** Nested `AccountNavigator` — e.g. `{ screen: 'Subscription' }` */
  AccountTab: NavigatorScreenParams<AccountStackParamList> | undefined;
};

export type MainTabParamList = {
  HomeTab: NavigatorScreenParams<HomeStackParamList> | undefined;
  LibraryTab: NavigatorScreenParams<LibraryStackParamList> | undefined;
};

export type HomeStackParamList = {
  Home: undefined;
  ProfileCreate: undefined;
  ProfileEdit: { profileId: string };
  StoryChoice: { profileId: string; profileName: string };
  StoryForm: { profileId: string; profileName: string };
  CustomizeStory: { profileId: string; profileName: string };
  StoryGenerating: { profileId: string; formData: StoryFormData };
  StoryReader: { storyId: string; story?: Story };
};

export type LibraryStackParamList = {
  Library: { initialSource?: 'created' | 'ready' } | undefined;
  StoryReader: { storyId: string; story?: Story };
};

export type AccountStackParamList = {
  Account: undefined;
  Subscription: undefined;
};
