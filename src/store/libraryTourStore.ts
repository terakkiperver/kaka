import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';

/** First-launch library coach-mark tour seen flag. Independent from home tour. */
export const LIBRARY_TOUR_STORAGE_KEY = 'kaka_has_seen_library_tour';

export type LibraryTourTargetKey = 'sourceToggle' | 'favoriteButton' | 'favoritesFilter';

export const LIBRARY_TOUR_STEPS: readonly LibraryTourTargetKey[] = [
  'sourceToggle',
  'favoriteButton',
  'favoritesFilter',
];

export interface TourRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

type TourStatus = 'idle' | 'active' | 'done';

interface LibraryTourState {
  status: TourStatus;
  stepIndex: number;
  targets: Record<LibraryTourTargetKey, TourRect | null>;
  registerTarget: (key: LibraryTourTargetKey, rect: TourRect) => void;
  maybeBegin: () => Promise<void>;
  next: () => void;
  skip: () => void;
  complete: () => void;
  /** Dev / QA: clear seen flag and reset state so the tour can run again. */
  resetForRetry: () => void;
}

const EMPTY_TARGETS: Record<LibraryTourTargetKey, TourRect | null> = {
  sourceToggle: null,
  favoriteButton: null,
  favoritesFilter: null,
};

async function persistSeen(): Promise<void> {
  try {
    await AsyncStorage.setItem(LIBRARY_TOUR_STORAGE_KEY, 'true');
  } catch {
    // best-effort; tour just shows again next launch
  }
}

export const useLibraryTourStore = create<LibraryTourState>((set, get) => ({
  status: 'idle',
  stepIndex: 0,
  targets: { ...EMPTY_TARGETS },

  registerTarget: (key, rect) => {
    set((state) => ({ targets: { ...state.targets, [key]: rect } }));
  },

  maybeBegin: async () => {
    if (get().status === 'active') return;

    let seen = false;
    try {
      seen = !!(await AsyncStorage.getItem(LIBRARY_TOUR_STORAGE_KEY));
    } catch {
      // if storage fails, fall through and show the tour
    }

    if (seen) {
      set({ status: 'done' });
      return;
    }

    set({ status: 'active', stepIndex: 0 });
  },

  next: () => {
    const { stepIndex } = get();
    if (stepIndex >= LIBRARY_TOUR_STEPS.length - 1) {
      get().complete();
      return;
    }
    set({ stepIndex: stepIndex + 1 });
  },

  skip: () => {
    set({ status: 'done' });
    void persistSeen();
  },

  complete: () => {
    set({ status: 'done' });
    void persistSeen();
  },

  resetForRetry: () => {
    set({ status: 'idle', stepIndex: 0, targets: { ...EMPTY_TARGETS } });
    void AsyncStorage.removeItem(LIBRARY_TOUR_STORAGE_KEY);
  },
}));
