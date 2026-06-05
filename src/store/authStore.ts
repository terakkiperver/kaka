import { create } from 'zustand';
import { Session } from '@supabase/supabase-js';
import { supabase } from '../config/supabase';

export interface AppUser {
  id: string;
  /** Empty for anonymous users */
  email: string;
}

interface AuthState {
  session: Session | null;
  user: AppUser | null;
  loading: boolean;
  isGuestAuthenticated: boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (email: string, password: string) => Promise<{ error: string | null }>;
  signInWithGoogle: (token: string) => Promise<{ error: string | null }>;
  signInWithApple: (token: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  initialize: () => Promise<void>;
  /** Creates a real Supabase anonymous session so RLS-protected tables (e.g. profiles) work. */
  guestSignIn: () => Promise<{ error: string | null }>;
}

const toAppUser = (
  supaUser: { id: string; email?: string | null } | undefined
): AppUser | null => {
  if (!supaUser?.id) return null;
  return { id: supaUser.id, email: supaUser.email ?? '' };
};

function isAnonymousSession(session: Session | null): boolean {
  const u: any = session?.user;
  if (!u) return false;
  return u.is_anonymous === true || u.app_metadata?.provider === 'anonymous';
}

export const useAuthStore = create<AuthState>((set) => ({
  session: null,
  user: null,
  loading: true,
  isGuestAuthenticated: false,

  initialize: async () => {
    let {
      data: { session },
    } = await supabase.auth.getSession();

    if (session?.access_token) {
      const { error: uErr } = await supabase.auth.getUser();
      if (uErr) {
        if (__DEV__) console.warn('[authStore.init] stored session invalid:', uErr.message, '— attempting refresh');
        const { data: ref, error: refErr } = await supabase.auth.refreshSession();
        if (refErr || !ref.session) {
          if (__DEV__) console.warn('[authStore.init] refresh also failed:', refErr?.message);
          const wasAnon = isAnonymousSession(session);
          await supabase.auth.signOut();
          if (wasAnon) {
            if (__DEV__) console.log('[authStore.init] re-creating anonymous session…');
            const { data: anonData } = await supabase.auth.signInAnonymously();
            session = anonData.session;
          } else {
            session = null;
          }
        } else {
          session = ref.session;
        }
      }
    }

    const isGuest = isAnonymousSession(session);
    set({
      session,
      user: toAppUser(session?.user),
      isGuestAuthenticated: isGuest,
      loading: false,
    });
    // #region agent log
    fetch('http://127.0.0.1:7615/ingest/afc1d6ae-103a-4e1d-b040-a0ff00959ed5',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'a339a3'},body:JSON.stringify({sessionId:'a339a3',location:'authStore.ts:initialize',message:'Auth initialized',data:{userId:session?.user?.id??null,isGuest,hasSession:!!session},timestamp:Date.now(),hypothesisId:'H5'})}).catch(()=>{});
    // #endregion

    supabase.auth.onAuthStateChange((_event, session) => {
      set({
        session,
        user: toAppUser(session?.user),
        isGuestAuthenticated: isAnonymousSession(session),
      });
    });
  },

  signIn: async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { error: error.message };
    set({ isGuestAuthenticated: false });
    return { error: null };
  },

  signUp: async (email, password) => {
    const { error } = await supabase.auth.signUp({ email, password });
    if (error) return { error: error.message };
    set({ isGuestAuthenticated: false });
    return { error: null };
  },

  signInWithGoogle: async (token: string) => {
    const { error } = await supabase.auth.signInWithIdToken({
      provider: 'google',
      token,
    });
    if (error) return { error: error.message };
    set({ isGuestAuthenticated: false });
    return { error: null };
  },

  signInWithApple: async (token: string) => {
    const { error } = await supabase.auth.signInWithIdToken({
      provider: 'apple',
      token,
    });
    if (error) return { error: error.message };
    set({ isGuestAuthenticated: false });
    return { error: null };
  },

  signOut: async () => {
    try {
      await supabase.auth.signOut();
    } catch (e) {
      if (__DEV__) {
        // eslint-disable-next-line no-console
        console.warn('[authStore.signOut]', e);
      }
    }
    set({ session: null, user: null, isGuestAuthenticated: false });
  },

  guestSignIn: async () => {
    const { data, error } = await supabase.auth.signInAnonymously();
    if (error) return { error: error.message };
    if (!data.session?.user) return { error: 'No session after anonymous sign-in' };
    set({
      session: data.session,
      user: toAppUser(data.session.user),
      isGuestAuthenticated: true,
    });
    // #region agent log
    fetch('http://127.0.0.1:7615/ingest/afc1d6ae-103a-4e1d-b040-a0ff00959ed5',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'a339a3'},body:JSON.stringify({sessionId:'a339a3',location:'authStore.ts:guestSignIn',message:'New guest sign-in',data:{userId:data.session.user.id,isNewGuest:true},timestamp:Date.now(),hypothesisId:'H1-H5'})}).catch(()=>{});
    // #endregion
    return { error: null };
  },
}));
