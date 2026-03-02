import { create } from 'zustand';
import { Session } from '@supabase/supabase-js';
import { supabase } from '../config/supabase';

export interface AppUser {
  id: string;
  email: string;
}

interface AuthState {
  session: Session | null;
  user: AppUser | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (email: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  initialize: () => Promise<void>;
}

const toAppUser = (
  supaUser: { id: string; email?: string | null } | undefined
): AppUser | null => {
  if (!supaUser?.email) return null;
  return { id: supaUser.id, email: supaUser.email };
};

export const useAuthStore = create<AuthState>((set) => ({
  session: null,
  user: null,
  loading: true,

  initialize: async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    set({ session, user: toAppUser(session?.user), loading: false });

    supabase.auth.onAuthStateChange((_event, session) => {
      set({ session, user: toAppUser(session?.user) });
    });
  },

  signIn: async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { error: error.message };
    return { error: null };
  },

  signUp: async (email, password) => {
    const { error } = await supabase.auth.signUp({ email, password });
    if (error) return { error: error.message };
    return { error: null };
  },

  signOut: async () => {
    await supabase.auth.signOut();
    set({ session: null, user: null });
  },
}));
