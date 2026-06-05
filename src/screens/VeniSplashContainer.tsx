/**
 * VeniSplashContainer — Wraps OnboardingScreen (4 slides) and handles post-onboarding
 * navigation (Auth / Main) based on AsyncStorage and auth state.
 */

import React, { useCallback, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuthStore } from '../store/authStore';
import OnboardingScreen from './OnboardingScreen';
import { ONBOARDING_STORAGE_KEY } from './SplashAnimScreen';

export default function VeniSplashContainer({ navigation }: any) {
  const hasNavigated = useRef(false);

  const doNavigate = useCallback(async () => {
    if (hasNavigated.current) return;
    hasNavigated.current = true;

    // Wait for auth to finish loading (avoids race: session not ready yet)
    let { session, isGuestAuthenticated, loading } = useAuthStore.getState();
    if (loading) {
      const maxWait = 3000;
      const start = Date.now();
      while (loading && Date.now() - start < maxWait) {
        await new Promise((r) => setTimeout(r, 50));
        ({ session, isGuestAuthenticated, loading } = useAuthStore.getState());
      }
    }

    const hasSeenOnboarding = await AsyncStorage.getItem(ONBOARDING_STORAGE_KEY);
    const isAuthed = !!(session || isGuestAuthenticated);

    if (__DEV__) {
      // eslint-disable-next-line no-console
      console.log('[VeniSplash] doNavigate:', {
        hasSeenOnboarding,
        session: !!session,
        isGuestAuthenticated,
        authLoading: loading,
        isAuthed,
        destination: !hasSeenOnboarding ? 'Onboarding' : !isAuthed ? 'Auth' : 'Main',
      });
    }

    if (!hasSeenOnboarding) {
      navigation.replace('Onboarding');
    } else if (!isAuthed) {
      navigation.replace('Auth');
    } else {
      navigation.replace('Main');
    }
  }, [navigation]);

  const handleComplete = useCallback(async () => {
    await AsyncStorage.setItem(ONBOARDING_STORAGE_KEY, 'true');
    doNavigate();
  }, [doNavigate]);

  return <OnboardingScreen onComplete={handleComplete} />;
}
