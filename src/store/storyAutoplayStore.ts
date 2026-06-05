import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';

/** Persisted user preference: keep autoplaying stories after one finishes. */
export const STORY_AUTOPLAY_PREF_KEY = 'storyReader.autoplay.v1';

interface AutoplaySession {
  /** Remaining story ids to play, in order (excludes the current story). */
  queue: string[];
  /** Stories fully played in this session, including the current one. */
  completedCount: number;
}

interface StoryAutoplayState {
  enabled: boolean;
  hydrated: boolean;
  session: AutoplaySession | null;
  /** Load persisted `enabled` preference once at startup. */
  hydrate: () => Promise<void>;
  /** Toggle the preference and persist it. */
  setEnabled: (enabled: boolean) => void;
  /** Begin a fresh session for the current story with the given queue. */
  startSession: (queue: string[]) => void;
  /** Mark the current story finished; returns the next id (and shifts the queue). */
  advance: () => string | null;
  clearSession: () => void;
}

export const useStoryAutoplayStore = create<StoryAutoplayState>((set, get) => ({
  enabled: false,
  hydrated: false,
  session: null,

  hydrate: async () => {
    if (get().hydrated) return;
    try {
      const raw = await AsyncStorage.getItem(STORY_AUTOPLAY_PREF_KEY);
      set({ enabled: raw === 'true', hydrated: true });
    } catch {
      set({ hydrated: true });
    }
  },

  setEnabled: (enabled) => {
    set({ enabled });
    void AsyncStorage.setItem(STORY_AUTOPLAY_PREF_KEY, enabled ? 'true' : 'false').catch(() => {});
    if (!enabled) set({ session: null });
  },

  startSession: (queue) => {
    set({ session: { queue, completedCount: 1 } });
  },

  advance: () => {
    const session = get().session;
    if (!session || session.queue.length === 0) return null;
    const [next, ...rest] = session.queue;
    set({
      session: { queue: rest, completedCount: session.completedCount + 1 },
    });
    return next;
  },

  clearSession: () => set({ session: null }),
}));
