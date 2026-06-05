import { create } from 'zustand';
import { Story, StoryGenerationRequest } from '../types';
import { storiesApi } from '../lib/supabaseApi';
import i18n from '../i18n';
import { getStoryGenerationTokenCost } from '../utils/storyTokenCost';
import { useTokenStore } from './tokenStore';
import { useAuthStore } from './authStore';
import { supabase } from '../config/supabase';
import { features } from '../config/features';
import { resolveStoryGenerationUserMessage } from '../utils/storyGenerationUserError';
import {
  beginStoryPipeline,
  markPhaseEnd,
  markStoryGenerationStart,
} from '../utils/storyProductionTimings';

interface StoryState {
  stories: Story[];
  currentStory: Story | null;
  generating: boolean;
  loading: boolean;
  error: string | null;
  quotaExceeded: boolean;
  total: number;

  fetchStories: (params?: { profile_id?: string; is_favorite?: boolean; limit?: number; offset?: number }) => Promise<void>;
  loadMoreStories: (params?: { profile_id?: string; is_favorite?: boolean }) => Promise<void>;
  fetchStory: (id: string) => Promise<Story | null>;
  generateStory: (data: StoryGenerationRequest) => Promise<Story | null>;
  toggleFavorite: (id: string) => Promise<boolean | null>;
  deleteStory: (id: string) => Promise<boolean>;
  clearError: () => void;
  setCurrentStory: (story: Story | null) => void;
}

function isVisibleStory(story: Story): boolean {
  const lang = (story as Story & { content_language?: string }).content_language;
  return lang !== 'es';
}

function inferGenerationOrigin(data: StoryGenerationRequest): 'sifirdan' | 'modifiye' {
  const goal = (data.goals.main_goal || '').toLowerCase();
  return goal.startsWith('customize:') ? 'modifiye' : 'sifirdan';
}

export const useStoryStore = create<StoryState>((set, get) => ({
  stories: [],
  currentStory: null,
  generating: false,
  loading: false,
  error: null,
  quotaExceeded: false,
  total: 0,

  fetchStories: async (params) => {
    set({ loading: true, error: null });
    try {
      const result = await storiesApi.list({ limit: 20, offset: 0, ...params });
      const visibleStories = result.stories.filter(isVisibleStory);
      set({ stories: visibleStories, total: result.total, loading: false });
    } catch (e: any) {
      if (__DEV__) console.error('[fetchStories]', e);
      set({
        error: e?.message ?? i18n.t('errors.storiesLoadFailed'),
        loading: false,
      });
    }
  },

  loadMoreStories: async (params) => {
    const { stories } = get();
    set({ loading: true });
    try {
      const result = await storiesApi.list({ limit: 20, offset: stories.length, ...params });
      const visibleStories = result.stories.filter(isVisibleStory);
      set((state) => ({
        stories: [...state.stories, ...visibleStories],
        total: result.total,
        loading: false,
      }));
    } catch (e: any) {
      if (__DEV__) console.error('[loadMoreStories]', e);
      set({ loading: false });
    }
  },

  fetchStory: async (id) => {
    try {
      const story = await storiesApi.get(id);
      set({ currentStory: story });
      return story;
    } catch {
      return null;
    }
  },

  generateStory: async (data) => {
    set({ generating: true, error: null, quotaExceeded: false });
    await useTokenStore.getState().hydrate();
    const { data: authData } = await supabase.auth.getSession();
    if (!authData.session?.access_token && useAuthStore.getState().isGuestAuthenticated) {
      const { error } = await useAuthStore.getState().guestSignIn();
      if (error) {
        set({ generating: false, error: i18n.t('auth.anonymousSignInFailed') });
        return null;
      }
    }

    const rawLen = data.preferences.length ?? 'medium';
    const length: 'short' | 'medium' | 'long' =
      rawLen === 'short' || rawLen === 'medium' || rawLen === 'long' ? rawLen : 'medium';
    const includeNarration = data.preferences.include_narration ?? true;
    const quality =
      features.premiumStoryQualityEnabled ? (data.preferences.quality ?? 'low') : 'low';
    const useClone =
      features.grokNarrationVoiceSelectionEnabled &&
      includeNarration &&
      data.use_cloned_narration_voice === true;
    const tokenCost = getStoryGenerationTokenCost(
      length,
      includeNarration,
      quality,
      useClone,
    );

    if (useTokenStore.getState().tokenBalance < tokenCost) {
      set({
        generating: false,
        error: i18n.t('errors.insufficientTokens', { cost: tokenCost }),
      });
      return null;
    }

    try {
      markStoryGenerationStart();
      const res = await storiesApi.generate(data);
      const storyId = res.story_id ?? res.id;
      if (!storyId) {
        throw new Error('Invalid story response: missing id');
      }
      const generation_origin = inferGenerationOrigin(data);
      const story: Story = {
        story_id: storyId,
        profile_id: data.profile_id,
        title: res.title,
        story_text: res.story_text,
        story_text_tts: res.story_text_tts ?? null,
        story_text_fish_tts: res.story_text_fish_tts ?? null,
        cover_image_url: res.cover_image_url ?? null,
        audio_url: res.audio_url ?? null,
        audio_timeline: res.audio_timeline ?? null,
        audio_duration_ms: res.audio_duration_ms ?? null,
        scene_moods: res.scene_moods ?? null,
        music_cue_plan: res.music_cue_plan ?? null,
        media_status: res.media_status,
        audio_skipped: res.audio_skipped,
        preference_snapshot: res.preference_snapshot ?? {
          main_purpose: data.goals.main_goal,
          concept_value: data.goals.concept,
          foreign_words: data.preferences.foreign_words,
          favorites: data.preferences.interests ?? [],
          perspective: data.preferences.story_participation,
          length: data.preferences.length,
        },
        generation_prompts: res.generation_prompts ?? null,
        is_favorite: false,
        created_at: res.created_at,
        generation_origin,
      };

      // Veni balance: deducted in Edge (`spend_tokens`); refresh local cache only.
      await useTokenStore.getState().hydrate();

      beginStoryPipeline(storyId);
      if (story.cover_image_url?.trim()) {
        markPhaseEnd(storyId, 'image', { via: 'generate_response' });
      }
      if (!story.audio_skipped && story.audio_url?.trim()) {
        markPhaseEnd(storyId, 'full_audio', { via: 'generate_response' });
      }

      set((state) => ({
        stories: [story, ...state.stories],
        currentStory: story,
        generating: false,
      }));
      return story;
    } catch (e: any) {
      if (__DEV__) console.error('[generateStory]', e);

      const message = resolveStoryGenerationUserMessage(e?.message, { tokenCost });

      set({ generating: false, error: message });
      return null;
    }
  },

  toggleFavorite: async (id) => {
    try {
      const fav = await storiesApi.favorite(id);
      set((state) => ({
        stories: state.stories.map((s) => (s.story_id === id ? { ...s, is_favorite: fav } : s)),
        currentStory:
          state.currentStory?.story_id === id
            ? { ...state.currentStory, is_favorite: fav }
            : state.currentStory,
      }));
      return fav;
    } catch {
      return null;
    }
  },

  deleteStory: async (id) => {
    try {
      await storiesApi.delete(id);
      set((state) => ({
        stories: state.stories.filter((s) => s.story_id !== id),
        currentStory: state.currentStory?.story_id === id ? null : state.currentStory,
      }));
      return true;
    } catch {
      return false;
    }
  },

  clearError: () => set({ error: null, quotaExceeded: false }),
  setCurrentStory: (story) => set({ currentStory: story }),
}));
