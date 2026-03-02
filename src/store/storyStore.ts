import { create } from 'zustand';
import { Story, StoryGenerationRequest, SubscriptionStatus } from '../types';
import { storiesApi, subscriptionsApi } from '../lib/api';

interface StoryState {
  stories: Story[];
  currentStory: Story | null;
  generating: boolean;
  loading: boolean;
  error: string | null;
  quotaExceeded: boolean;
  total: number;
  subscription: SubscriptionStatus | null;

  fetchStories: (params?: { profile_id?: string; is_favorite?: boolean; limit?: number; offset?: number }) => Promise<void>;
  loadMoreStories: (params?: { profile_id?: string; is_favorite?: boolean }) => Promise<void>;
  fetchStory: (id: string) => Promise<Story | null>;
  generateStory: (data: StoryGenerationRequest) => Promise<Story | null>;
  toggleFavorite: (id: string) => Promise<void>;
  deleteStory: (id: string, passcode: string) => Promise<boolean>;
  fetchSubscription: () => Promise<void>;
  clearError: () => void;
  setCurrentStory: (story: Story | null) => void;
}

export const useStoryStore = create<StoryState>((set, get) => ({
  stories: [],
  currentStory: null,
  generating: false,
  loading: false,
  error: null,
  quotaExceeded: false,
  total: 0,
  subscription: null,

  fetchStories: async (params) => {
    set({ loading: true, error: null });
    try {
      const res = await storiesApi.list({ limit: 20, offset: 0, ...params });
      set({ stories: res.data.stories, total: res.data.total, loading: false });
    } catch (e: any) {
      set({ error: e?.response?.data?.message ?? 'Hikayeler yüklenemedi', loading: false });
    }
  },

  loadMoreStories: async (params) => {
    const { stories } = get();
    set({ loading: true });
    try {
      const res = await storiesApi.list({ limit: 20, offset: stories.length, ...params });
      set((state) => ({
        stories: [...state.stories, ...res.data.stories],
        total: res.data.total,
        loading: false,
      }));
    } catch {
      set({ loading: false });
    }
  },

  fetchStory: async (id) => {
    try {
      const res = await storiesApi.get(id);
      set({ currentStory: res.data });
      return res.data;
    } catch {
      return null;
    }
  },

  generateStory: async (data) => {
    set({ generating: true, error: null, quotaExceeded: false });
    try {
      const res = await storiesApi.generate(data);
      const story: Story = {
        story_id: res.data.story_id,
        story_text: res.data.story_text,
        cover_image_url: res.data.cover_image_url,
        audio_url: null,
        is_favorite: false,
        created_at: res.data.created_at,
      };
      set((state) => ({
        stories: [story, ...state.stories],
        currentStory: story,
        generating: false,
      }));
      return story;
    } catch (e: any) {
      const status = e?.response?.status;
      if (status === 402) {
        set({ generating: false, quotaExceeded: true });
      } else {
        set({ generating: false, error: e?.response?.data?.message ?? 'Hikaye oluşturulamadı' });
      }
      return null;
    }
  },

  toggleFavorite: async (id) => {
    await storiesApi.favorite(id);
    set((state) => ({
      stories: state.stories.map((s) =>
        s.story_id === id ? { ...s, is_favorite: !s.is_favorite } : s
      ),
      currentStory:
        state.currentStory?.story_id === id
          ? { ...state.currentStory, is_favorite: !state.currentStory.is_favorite }
          : state.currentStory,
    }));
  },

  deleteStory: async (id, passcode) => {
    try {
      await storiesApi.delete(id, passcode);
      set((state) => ({
        stories: state.stories.filter((s) => s.story_id !== id),
        currentStory: state.currentStory?.story_id === id ? null : state.currentStory,
      }));
      return true;
    } catch {
      return false;
    }
  },

  fetchSubscription: async () => {
    try {
      const res = await subscriptionsApi.status();
      set({ subscription: res.data });
    } catch {
      // non-critical
    }
  },

  clearError: () => set({ error: null, quotaExceeded: false }),
  setCurrentStory: (story) => set({ currentStory: story }),
}));
