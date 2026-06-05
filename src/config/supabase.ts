import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { environment } from './environment';

export const supabase = createClient(
  environment.supabase.url,
  environment.supabase.anonKey,
  {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  }
);

/** Same URL/key the client uses for Auth + PostgREST — use for Edge calls to avoid env vs client mismatch. */
export function getSupabasePublicConfig(): { url: string; anonKey: string } {
  const extra = (Constants.expoConfig?.extra ?? {}) as {
    supabaseUrl?: string;
    supabaseAnonKey?: string;
  };
  const fromExtra = {
    url: typeof extra.supabaseUrl === 'string' ? extra.supabaseUrl.trim() : '',
    anonKey: typeof extra.supabaseAnonKey === 'string' ? extra.supabaseAnonKey.trim() : '',
  };
  if (fromExtra.url && fromExtra.anonKey) {
    return { url: fromExtra.url, anonKey: fromExtra.anonKey };
  }
  return {
    url: environment.supabase.url,
    anonKey: environment.supabase.anonKey,
  };
}

if (__DEV__) {
  const { anonKey } = getSupabasePublicConfig();
  if (!anonKey?.startsWith('eyJ')) {
    // eslint-disable-next-line no-console
    console.warn(
      '[supabase] Anon key should be the JWT from Dashboard → API (starts with eyJ). Fix .env and run: npx expo start --clear'
    );
  }
}

export default supabase;
