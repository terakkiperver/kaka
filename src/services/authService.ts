import { supabase } from '../config/supabase';
import { Session, User } from '@supabase/supabase-js';

export interface AuthState {
  user: User | null;
  session: Session | null;
  loading: boolean;
}

export class AuthService {
  static async signUp(email: string, password: string) {
    if (!supabase) {
      return { data: null, error: { message: 'Supabase is not configured' } };
    }
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
      });
      
      if (error) throw error;
      return { data, error: null };
    } catch (error) {
      return { data: null, error };
    }
  }

  static async signIn(email: string, password: string) {
    if (!supabase) {
      return { data: null, error: { message: 'Supabase is not configured' } };
    }
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      
      if (error) throw error;
      return { data, error: null };
    } catch (error) {
      return { data: null, error };
    }
  }

  static async signOut() {
    if (!supabase) {
      return { error: { message: 'Supabase is not configured' } };
    }
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      return { error: null };
    } catch (error) {
      return { error };
    }
  }

  static async getCurrentUser() {
    if (!supabase) {
      return { user: null, error: { message: 'Supabase is not configured' } };
    }
    try {
      const { data: { user }, error } = await supabase.auth.getUser();
      if (error) throw error;
      return { user, error: null };
    } catch (error) {
      return { user: null, error };
    }
  }

  static async getCurrentSession() {
    if (!supabase) {
      return { session: null, error: { message: 'Supabase is not configured' } };
    }
    try {
      const { data: { session }, error } = await supabase.auth.getSession();
      if (error) throw error;
      return { session, error: null };
    } catch (error) {
      return { session: null, error };
    }
  }

  static onAuthStateChange(callback: (event: string, session: Session | null) => void) {
    if (!supabase) {
      console.warn('Supabase is not configured. Auth state changes will not work.');
      return { data: { subscription: null }, unsubscribe: () => {} };
    }
    return supabase.auth.onAuthStateChange(callback);
  }
}
