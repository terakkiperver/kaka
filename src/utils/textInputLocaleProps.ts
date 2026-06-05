import { Platform } from 'react-native';
import * as Localization from 'expo-localization';

import { getStoryLanguage } from '../i18n';

/**
 * Web’de `<input lang>` ve `<html lang>` için ortak çözümleme.
 * Masal ana dili (tr/en/de/es) klavye/IME için `lang` olarak kullanılır.
 */
export function resolveWebInputLang(uiLanguage: string | undefined): string {
  const main = getStoryLanguage();
  if (main === 'de' || main === 'es') return main;
  const deviceCode = (Localization.getLocales()[0]?.languageCode || '').toLowerCase();
  if (deviceCode.startsWith('tr')) return 'tr';
  if (main === 'tr') return 'tr';
  if (uiLanguage?.toLowerCase().startsWith('tr')) return 'tr';
  return 'en';
}

/**
 * Web (Expo web / bilgisayar): Tarayıcı bazen inputu İngilizce sayfaya benzetir;
 * `lang` + yazım denetimini kapatmak Türkçe klavye / IME ile uyumu iyileştirir.
 * Native’de boş nesne döner (mevcut davranış korunur).
 */
export function textInputLocaleProps(uiLanguage: string | undefined): Record<string, unknown> {
  if (Platform.OS !== 'web') return {};
  const lang = resolveWebInputLang(uiLanguage);
  return {
    lang,
    spellCheck: false,
    autoCorrect: false,
    // react-native-web → DOM inputMode
    inputMode: 'text' as const,
  };
}

/**
 * Masal formu / etiket girişleri: klavye ve IME için **masal ana dili** (`getStoryLanguage`).
 * iOS’ta `textContentType="none"` İngilizce isim/e-posta tahminlerini azaltır;
 * Android’de autofill kapatılır; web’de `<input lang>` masal diline sabitlenir.
 */
export function textInputStoryContentProps(): Record<string, unknown> {
  const story = getStoryLanguage();
  const webLang = story === 'tr' || story === 'de' || story === 'es' ? story : 'en';

  if (Platform.OS === 'web') {
    return {
      lang: webLang,
      spellCheck: false,
      autoCorrect: false,
      inputMode: 'text' as const,
    };
  }

  if (Platform.OS === 'ios') {
    return {
      textContentType: 'none' as const,
      autoCorrect: true,
      spellCheck: true,
      keyboardType: 'default' as const,
    };
  }

  return {
    autoCorrect: true,
    autoComplete: 'off' as const,
    importantForAutofill: 'no' as const,
    keyboardType: 'default' as const,
  };
}
