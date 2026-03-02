// ─── Auth ───────────────────────────────────────────────────────────────────
export interface User {
  id: string;
  email: string;
  subscription_tier: 'free' | 'premium';
}

// ─── Profile ─────────────────────────────────────────────────────────────────
export interface Profile {
  profile_id: string;
  child_name: string;
  birth_date: string;
  age?: number;
  language_development?: string;
  thinking_style?: string;
}

export interface CreateProfileRequest {
  child_name: string;
  birth_date: string;
  language_development?: string;
  thinking_style?: string;
}

// ─── Story ───────────────────────────────────────────────────────────────────
export interface Story {
  story_id: string;
  profile_id?: string;
  story_text: string;
  cover_image_url?: string | null;
  audio_url?: string | null;
  is_favorite: boolean;
  created_at: string;
}

export interface StoryFormData {
  profile_id?: string;
  main_purpose: string;
  concept_value?: string;
  foreign_words: 'none' | 'few' | 'some' | 'phrases';
  special_words: string[];
  favorites: string[];
  perspective: 'first_person' | 'third_person';
  include_child_name: 'yes' | 'no';
  length: 'short' | 'medium' | 'long';
}

export interface StoryGenerationRequest {
  profile_id?: string;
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
  };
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
  Auth: undefined;
  Main: undefined;
  AccountTab: undefined;
};

export type MainTabParamList = {
  HomeTab: undefined;
  LibraryTab: undefined;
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
  Library: undefined;
  StoryReader: { storyId: string; story?: Story };
};

export type AccountStackParamList = {
  Account: undefined;
  Subscription: undefined;
};
