import React, { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { I18nextProvider, useTranslation } from 'react-i18next';
import * as ScreenOrientation from 'expo-screen-orientation';
import i18n, { initI18n } from './src/i18n';
import {
  useFonts,
  MontserratAlternates_300Light,
  MontserratAlternates_400Regular,
  MontserratAlternates_500Medium,
  MontserratAlternates_600SemiBold,
  MontserratAlternates_700Bold,
  MontserratAlternates_800ExtraBold,
  MontserratAlternates_900Black,
} from '@expo-google-fonts/montserrat-alternates';
import {
  Caveat_400Regular,
  Caveat_600SemiBold,
  Caveat_700Bold,
} from '@expo-google-fonts/caveat';
import AppNavigator from './src/navigation/AppNavigator';
import { resolveWebInputLang } from './src/utils/textInputLocaleProps';

/** Web: `<html lang>` — tarayıcı/IME için; cihaz + masal + UI diline göre güncellenir. */
function WebDocumentLang() {
  const { i18n } = useTranslation();

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;

    const apply = () => {
      document.documentElement.setAttribute('lang', resolveWebInputLang(i18n.language));
    };

    apply();
    i18n.on('languageChanged', apply);
    const onStory = () => apply();
    if (typeof window !== 'undefined') {
      window.addEventListener('kaka:storyLanguageChanged', onStory);
    }
    return () => {
      i18n.off('languageChanged', apply);
      if (typeof window !== 'undefined') {
        window.removeEventListener('kaka:storyLanguageChanged', onStory);
      }
    };
  }, [i18n]);

  return null;
}

export default function App() {
  const [i18nReady, setI18nReady] = useState(false);
  const [fontsLoaded] = useFonts({
    MontserratAlternates_300Light,
    MontserratAlternates_400Regular,
    MontserratAlternates_500Medium,
    MontserratAlternates_600SemiBold,
    MontserratAlternates_700Bold,
    MontserratAlternates_800ExtraBold,
    MontserratAlternates_900Black,
    Caveat_400Regular,
    Caveat_600SemiBold,
    Caveat_700Bold,
  });

  useEffect(() => {
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
  }, []);

  useEffect(() => {
    initI18n()
      .then(() => setI18nReady(true))
      .catch(() => setI18nReady(true));
  }, []);

  if (!fontsLoaded || !i18nReady) {
    return <View style={{ flex: 1, backgroundColor: '#FAFBF7' }} />;
  }

  return (
    <I18nextProvider i18n={i18n}>
      <WebDocumentLang />
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SafeAreaProvider>
          <AppNavigator />
          <StatusBar style="dark" backgroundColor="transparent" translucent />
        </SafeAreaProvider>
      </GestureHandlerRootView>
    </I18nextProvider>
  );
}
