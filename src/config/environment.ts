import Constants from 'expo-constants';

type ExpoExtra = {
  supabaseUrl?: string;
  supabaseAnonKey?: string;
};

function extraString(key: keyof ExpoExtra): string | undefined {
  const raw = (Constants.expoConfig?.extra ?? {}) as ExpoExtra;
  const v = raw[key];
  return typeof v === 'string' && v.trim().length > 0 ? v.trim() : undefined;
}

export const environment = {
  supabase: {
    url:
      extraString('supabaseUrl') ??
      process.env.EXPO_PUBLIC_SUPABASE_URL ??
      'https://your-project-id.supabase.co',
    anonKey:
      extraString('supabaseAnonKey') ??
      process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ??
      'your-anon-key-here',
  },
  api: {
    baseUrl: process.env.EXPO_PUBLIC_API_URL || 'https://api.kaka.app/api/v1',
    /** Default axios timeout for most API calls (ms). */
    timeout: Number(process.env.EXPO_PUBLIC_API_TIMEOUT_MS) || 180_000,
    /**
     * POST /stories/generate returns after story text (image/audio run async on server).
     * Two LLM rounds (optimize + story) or slow models can still exceed a few minutes.
     * Override with EXPO_PUBLIC_STORY_GENERATE_TIMEOUT_MS (e.g. 900000 for 15 min).
     */
    storyGenerateTimeoutMs: Number(process.env.EXPO_PUBLIC_STORY_GENERATE_TIMEOUT_MS) || 600_000,
  },
  app: {
    name: 'Kaka',
    version: '1.0.0',
    environment: process.env.NODE_ENV || 'development',
  },
  google: {
    webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim() ?? '',
    iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim() ?? '',
  },
  legal: {
    termsUrl:
      process.env.EXPO_PUBLIC_TERMS_URL?.trim() || 'https://www.venitales.com/terms',
    privacyUrl:
      process.env.EXPO_PUBLIC_PRIVACY_URL?.trim() || 'https://www.venitales.com/privacy',
  },
  supportEmail:
    process.env.EXPO_PUBLIC_SUPPORT_EMAIL?.trim() || 'hello@venitales.com',
  /** Numeric App Store Connect Apple ID (not bundle id). */
  appStoreId: process.env.EXPO_PUBLIC_APP_STORE_ID?.trim() ?? '',
  androidPackage:
    process.env.EXPO_PUBLIC_ANDROID_PACKAGE?.trim() || 'com.yapigel.veni',
};

export default environment;
