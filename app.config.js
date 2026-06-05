/**
 * Expo config — merges app.json with env-driven `extra`.
 * Production EAS builds omit expo-dev-client (App Store / Play release).
 */
// eslint-disable-next-line @typescript-eslint/no-var-requires
const appJson = require('./app.json');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { collectIosUrlSchemes } = require('./googleAuthScheme.cjs');

const isProductionBuild =
  process.env.EAS_BUILD_PROFILE === 'production' ||
  process.env.EXPO_PUBLIC_APP_VARIANT === 'production';

const basePlugins = appJson.expo?.plugins ?? [];
const plugins = isProductionBuild
  ? basePlugins.filter((p) => p !== 'expo-dev-client' && p?.[0] !== 'expo-dev-client')
  : basePlugins;

const appScheme = appJson.expo?.scheme ?? 'com.yapigel.veni';
const googleIosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim() ?? '';
const iosUrlSchemes = collectIosUrlSchemes({
  scheme: appScheme,
  iosClientId: googleIosClientId,
});
const baseInfoPlist = appJson.expo?.ios?.infoPlist ?? {};

module.exports = () => ({
  ...appJson,
  expo: {
    ...appJson.expo,
    plugins,
    ios: {
      ...appJson.expo?.ios,
      infoPlist: {
        ...baseInfoPlist,
        CFBundleURLTypes: iosUrlSchemes.map((urlScheme) => ({
          CFBundleURLSchemes: [urlScheme],
        })),
      },
    },
    extra: {
      ...(appJson.expo?.extra ?? {}),
      /** Prefer these at runtime (expo-constants) so changing .env after `expo start` is reflected on rebuild. */
      supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL ?? '',
      supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '',
      appVariant: isProductionBuild ? 'production' : 'development',
    },
  },
});
