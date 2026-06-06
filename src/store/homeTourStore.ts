import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';

/** First-launch home coach-mark tour seen flag. Independent from app intro onboarding. */
export const HOME_TOUR_STORAGE_KEY = 'kaka_has_seen_home_tour';

/** Targets highlighted by the tour. Order here is the visual reading order, not step order. */
export type TourTargetKey =
  | 'create'
  | 'library'
  | 'voiceClone'
  | 'lullabies'
  | 'token';

/** Step order (matches the product spec). */
export const HOME_TOUR_STEPS: readonly TourTargetKey[] = [
  'create',
  'library',
  'voiceClone',
  'lullabies',
  'token',
];

export interface TourRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

type TourStatus = 'idle' | 'active' | 'done';

interface HomeTourState {
  status: TourStatus;
  stepIndex: number;
  targets: Record<TourTargetKey, TourRect | null>;
  /** Register/refresh a measured target rect. */
  registerTarget: (key: TourTargetKey, rect: TourRect) => void;
  /** Start the tour once if the user has never seen it. No-op otherwise. */
  maybeBegin: () => Promise<void>;
  /** Advance to the next step; completes after the last step. */
  next: () => void;
  /** Skip the whole tour and persist the seen flag. */
  skip: () => void;
  /** Finish the tour and persist the seen flag. */
  complete: () => void;
  /** Dev / QA: clear seen flag and reset state so the tour can run again. */
  resetForRetry: () => void;
}

const EMPTY_TARGETS: Record<TourTargetKey, TourRect | null> = {
  create: null,
  library: null,
  voiceClone: null,
  lullabies: null,
  token: null,
};

async function persistSeen(): Promise<void> {
  try {
    await AsyncStorage.setItem(HOME_TOUR_STORAGE_KEY, 'true');
  } catch {
    // best-effort; tour just shows again next launch
  }
}

export const useHomeTourStore = create<HomeTourState>((set, get) => ({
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
      seen = !!(await AsyncStorage.getItem(HOME_TOUR_STORAGE_KEY));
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
    if (stepIndex >= HOME_TOUR_STEPS.length - 1) {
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
    void AsyncStorage.removeItem(HOME_TOUR_STORAGE_KEY);
  },
}));
