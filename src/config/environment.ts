export const environment = {
  supabase: {
    url: process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://your-project-id.supabase.co',
    anonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'your-anon-key-here',
  },
  api: {
    baseUrl: process.env.EXPO_PUBLIC_API_URL || 'https://api.kaka.app/api/v1',
    timeout: 30000,
  },
  app: {
    name: 'Kaka',
    version: '1.0.0',
    environment: process.env.NODE_ENV || 'development',
  },
};

export default environment;
