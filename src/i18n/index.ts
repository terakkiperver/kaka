import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import * as Localization from 'expo-localization';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

import en from '../locales/en.json';
import tr from '../locales/tr.json';
import {
  PRIMARY_STORY_LANG_CODES,
  STORY_LANG_CODES,
  type PrimaryStoryContentLanguage,
  type StoryContentLanguage,
} from '../types';

export const APP_LANGUAGE_KEY = 'app_language';
/** Persisted preference for LLM story text language (main narrative). */
export const STORY_LANGUAGE_KEY = 'story_content_language';
/** Target language for sprinkled foreign words (must differ from main). */
export const STORY_FOREIGN_LANGUAGE_KEY = 'story_foreign_language';

const resources = {
  en: { translation: en },
  tr: { translation: tr },
};

export type AppLanguage = 'tr' | 'en';

export type { StoryContentLanguage };
export { PRIMARY_STORY_LANG_CODES, STORY_LANG_CODES };

function isStoryLang(x: string | null | undefined): x is StoryContentLanguage {
  return x === 'tr' || x === 'en' || x === 'de' || x === 'es';
}

function isPrimaryStoryLang(x: string | null | undefined): x is PrimaryStoryContentLanguage {
  return x === 'tr' || x === 'en' || x === 'de' || x === 'es';
}

/** Default L2 when main is set: English main → Spanish; any other main → English. */
export function defaultForeignForMain(main: StoryContentLanguage): StoryContentLanguage {
  const map: Record<StoryContentLanguage, StoryContentLanguage> = {
    en: 'es',
    es: 'en',
    de: 'en',
    tr: 'en',
  };
  return map[main];
}

/** In-memory cache; hydrated by `loadStoryLanguagePreference`. */
let cachedStoryMain: StoryContentLanguage = 'tr';
let cachedStoryForeign: StoryContentLanguage = 'en';

function resolveDeviceLng(): AppLanguage {
  const code = (Localization.getLocales()[0]?.languageCode || 'en').toLowerCase();
  return code === 'tr' ? 'tr' : 'en';
}

/**
 * Call once at app startup (after which I18nextProvider can render).
 * Order: device locale → AsyncStorage override.
 */
export async function loadStoryLanguagePreference(): Promise<void> {
  try {
    const rawMain = await AsyncStorage.getItem(STORY_LANGUAGE_KEY);
    const rawForeign = await AsyncStorage.getItem(STORY_FOREIGN_LANGUAGE_KEY);

    if (isPrimaryStoryLang(rawMain)) {
      cachedStoryMain = rawMain;
      if (isStoryLang(rawForeign) && rawForeign !== cachedStoryMain) {
        cachedStoryForeign = rawForeign;
      } else {
        cachedStoryForeign = defaultForeignForMain(cachedStoryMain);
        await AsyncStorage.setItem(STORY_FOREIGN_LANGUAGE_KEY, cachedStoryForeign);
      }
      return;
    }

    // Migration: previously only story lang (tr|en) or fall back to app language
    const appRaw = await AsyncStorage.getItem(APP_LANGUAGE_KEY);
    const fromApp: StoryContentLanguage =
      appRaw === 'tr' || appRaw === 'en' ? appRaw : resolveDeviceLng() === 'tr' ? 'tr' : 'en';
    cachedStoryMain = fromApp;
    cachedStoryForeign = defaultForeignForMain(cachedStoryMain);
    await AsyncStorage.setItem(STORY_LANGUAGE_KEY, cachedStoryMain);
    await AsyncStorage.setItem(STORY_FOREIGN_LANGUAGE_KEY, cachedStoryForeign);
  } catch {
    cachedStoryMain = 'tr';
    cachedStoryForeign = 'en';
  }
}

export async function initI18n(): Promise<typeof i18n> {
  await loadStoryLanguagePreference();

  const stored = await AsyncStorage.getItem(APP_LANGUAGE_KEY);
  const lng: AppLanguage =
    stored === 'tr' || stored === 'en' ? stored : resolveDeviceLng();

  if (!i18n.isInitialized) {
    await i18n.use(initReactI18next).init({
      resources,
      lng,
      defaultNS: 'translation',
      ns: ['translation'],
      fallbackLng: 'en',
      compatibilityJSON: 'v4',
      interpolation: { escapeValue: false },
    });
  } else {
    await i18n.changeLanguage(lng);
  }

  return i18n;
}

export async function setAppLanguage(lng: AppLanguage): Promise<void> {
  await AsyncStorage.setItem(APP_LANGUAGE_KEY, lng);
  await i18n.changeLanguage(lng);
}

/** Main narrative language for generated stories (`content_language` API field). */
export function getStoryLanguage(): StoryContentLanguage {
  return cachedStoryMain;
}

/** Target language for foreign word sprinkles (`foreign_target_language` API field). */
export function getForeignTargetLanguage(): StoryContentLanguage {
  return cachedStoryForeign;
}

export async function setStoryMainLanguage(lng: StoryContentLanguage): Promise<void> {
  if (!PRIMARY_STORY_LANG_CODES.includes(lng as PrimaryStoryContentLanguage)) return;
  cachedStoryMain = lng;
  cachedStoryForeign = defaultForeignForMain(lng);
  await AsyncStorage.setItem(STORY_LANGUAGE_KEY, lng);
  await AsyncStorage.setItem(STORY_FOREIGN_LANGUAGE_KEY, cachedStoryForeign);
  dispatchStoryLangEvent();
}

export async function setStoryForeignLanguage(lng: StoryContentLanguage): Promise<void> {
  if (lng === cachedStoryMain) return;
  cachedStoryForeign = lng;
  await AsyncStorage.setItem(STORY_FOREIGN_LANGUAGE_KEY, lng);
  dispatchStoryLangEvent();
}

/** @deprecated Use setStoryMainLanguage */
export async function setStoryLanguage(lng: StoryContentLanguage): Promise<void> {
  await setStoryMainLanguage(lng);
}

function dispatchStoryLangEvent(): void {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('kaka:storyLanguageChanged'));
  }
}

export default i18n;
