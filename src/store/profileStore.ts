import { create } from 'zustand';
import { Profile, CreateProfileRequest } from '../types';
import { profilesApi } from '../lib/api';

interface ProfileState {
  profiles: Profile[];
  selectedProfile: Profile | null;
  loading: boolean;
  error: string | null;
  fetchProfiles: () => Promise<void>;
  createProfile: (data: CreateProfileRequest) => Promise<Profile | null>;
  updateProfile: (id: string, data: Partial<CreateProfileRequest>, passcode: string) => Promise<boolean>;
  deleteProfile: (id: string, passcode: string) => Promise<boolean>;
  selectProfile: (profile: Profile | null) => void;
}

// DEV: mock profile for testing without backend
const MOCK_PROFILES = [
  {
    profile_id: 'mock-venus-001',
    child_name: 'Venus',
    birth_date: '2020-06-15',
    age: 5,
    language_development: 'advanced',
    thinking_style: 'abstract',
  },
];

export const useProfileStore = create<ProfileState>((set, get) => ({
  profiles: MOCK_PROFILES,
  selectedProfile: null,
  loading: false,
  error: null,

  fetchProfiles: async () => {
    // DEV: return mock profile instead of calling backend
    set({ profiles: MOCK_PROFILES, loading: false });
  },

  createProfile: async (data) => {
    set({ loading: true, error: null });
    try {
      const res = await profilesApi.create(data);
      set((state) => ({ profiles: [...state.profiles, res.data], loading: false }));
      return res.data;
    } catch (e: any) {
      set({ error: e?.response?.data?.message ?? 'Profil oluşturulamadı', loading: false });
      return null;
    }
  },

  updateProfile: async (id, data, passcode) => {
    try {
      const res = await profilesApi.update(id, data, passcode);
      set((state) => ({
        profiles: state.profiles.map((p) => (p.profile_id === id ? res.data : p)),
      }));
      return true;
    } catch {
      return false;
    }
  },

  deleteProfile: async (id, passcode) => {
    try {
      await profilesApi.delete(id, passcode);
      set((state) => ({
        profiles: state.profiles.filter((p) => p.profile_id !== id),
        selectedProfile: state.selectedProfile?.profile_id === id ? null : state.selectedProfile,
      }));
      return true;
    } catch {
      return false;
    }
  },

  selectProfile: (profile) => set({ selectedProfile: profile }),
}));
