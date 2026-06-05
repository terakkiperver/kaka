import { create } from 'zustand';
import { Profile, CreateProfileRequest } from '../types';
import { profilesApi } from '../lib/supabaseApi';

interface ProfileState {
  profiles: Profile[];
  selectedProfile: Profile | null;
  loading: boolean;
  error: string | null;
  fetchProfiles: () => Promise<void>;
  createProfile: (data: CreateProfileRequest) => Promise<Profile | null>;
  updateProfile: (id: string, data: Partial<CreateProfileRequest>) => Promise<boolean>;
  deleteProfile: (id: string) => Promise<boolean>;
  selectProfile: (profile: Profile | null) => void;
}

export function calculateAgeFromBirthDate(birthDate: string): number | undefined {
  const date = new Date(birthDate);
  if (Number.isNaN(date.getTime())) return undefined;
  const now = new Date();
  let age = now.getFullYear() - date.getFullYear();
  const monthDiff = now.getMonth() - date.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < date.getDate())) {
    age -= 1;
  }
  return age >= 0 ? age : undefined;
}

/** Prefer stored age; else compute from birth_date. */
export function resolveChildAge(profile: Profile | undefined): number | undefined {
  if (!profile) return undefined;
  if (profile.age != null && profile.age >= 0) return profile.age;
  return calculateAgeFromBirthDate(profile.birth_date);
}

export const useProfileStore = create<ProfileState>((set, get) => ({
  profiles: [],
  selectedProfile: null,
  loading: false,
  error: null,

  fetchProfiles: async () => {
    set({ loading: true, error: null });
    try {
      const profiles = await profilesApi.list();
      set({ profiles, loading: false });
    } catch (e: any) {
      set({ error: e?.message ?? 'Failed to load profiles', loading: false });
    }
  },

  createProfile: async (data) => {
    set({ loading: true, error: null });
    try {
      const profile = await profilesApi.create(data);
      set((state) => {
        const exists = state.profiles.some((p) => p.profile_id === profile.profile_id);
        return {
          profiles: exists ? state.profiles : [...state.profiles, profile],
          loading: false,
        };
      });
      return profile;
    } catch (e: any) {
      set({ error: e?.message ?? 'Failed to create profile', loading: false });
      return null;
    }
  },

  updateProfile: async (id, data) => {
    try {
      const updated = await profilesApi.update(id, data);
      set((state) => ({
        profiles: state.profiles.map((p) => (p.profile_id === id ? updated : p)),
      }));
      return true;
    } catch {
      return false;
    }
  },

  deleteProfile: async (id) => {
    try {
      await profilesApi.delete(id);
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
