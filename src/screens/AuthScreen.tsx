/**
 * AuthScreen — Sign-in screen
 * Veni logo, Kişisel Masal Dünyası, Google/Apple, giriş yapmadan devam
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation, Trans } from 'react-i18next';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  Linking,
  Alert,
  ActivityIndicator,
} from 'react-native';
import Svg, { Path, Defs, ClipPath, Rect, G } from 'react-native-svg';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import type { Session } from '@supabase/supabase-js';
import { AccessTokenRequest, AuthRequest, type AuthSessionResult } from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import * as Google from 'expo-auth-session/providers/google';
import { discovery as googleDiscovery } from 'expo-auth-session/providers/google';
import * as AppleAuthentication from 'expo-apple-authentication';
import { supabase } from '../config/supabase';
import { useAuthStore } from '../store/authStore';
import { useProfileStore } from '../store/profileStore';
import { colors } from '../config/designSystem';
import { environment } from '../config/environment';
import { googleIosUrlScheme } from '../utils/googleAuthScheme';
import VeniLogo from '../components/ui/VeniLogo';

WebBrowser.maybeCompleteAuthSession();

const { webClientId: googleWebClientId, iosClientId: googleIosClientId } = environment.google;

type GoogleAuthSuccess = Extract<
  AuthSessionResult,
  { type: 'error' | 'success' }
> & { type: 'success' };

async function resolveGoogleIdToken(
  result: GoogleAuthSuccess,
  request: AuthRequest | null
): Promise<string | undefined> {
  const direct =
    result.params?.id_token?.trim() || result.authentication?.idToken?.trim();
  if (direct) return direct;

  const code = result.params?.code;
  if (!code || !request) return undefined;

  const clientId =
    Platform.OS === 'ios' ? googleIosClientId : googleWebClientId;
  const authentication = await new AccessTokenRequest({
    clientId,
    redirectUri: request.redirectUri,
    scopes: request.scopes,
    code,
    extraParams: {
      code_verifier: request.codeVerifier ?? '',
    },
  }).performAsync(googleDiscovery);

  return authentication.idToken ?? undefined;
}

function isRegisteredUserSession(session: Session | null): boolean {
  if (!session?.user) return false;
  const u = session.user;
  return u.is_anonymous !== true && u.app_metadata?.provider !== 'anonymous';
}

function GoogleIcon({ size = 20 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <G clipPath="url(#clip0_google)">
        <Path
          d="M6.96721 0.65784C4.9689 1.35107 3.24556 2.66685 2.05032 4.41191C0.855082 6.15696 0.250946 8.23932 0.326651 10.3531C0.402355 12.4669 1.15391 14.5007 2.47092 16.1558C3.78794 17.8108 5.60099 19 7.64377 19.5485C9.2999 19.9758 11.035 19.9946 12.7 19.6032C14.2083 19.2644 15.6028 18.5397 16.7469 17.5C17.9376 16.3849 18.802 14.9664 19.2469 13.3969C19.7304 11.6901 19.8164 9.89525 19.4985 8.15003H10.1985V12.0078H15.5844C15.4768 12.6231 15.2461 13.2104 14.9062 13.7345C14.5663 14.2585 14.1242 14.7086 13.6063 15.0578C12.9487 15.4931 12.2073 15.7858 11.4297 15.9172C10.6499 16.0622 9.85011 16.0622 9.07033 15.9172C8.27995 15.754 7.53227 15.4278 6.87502 14.9594C5.819 14.2119 5.02608 13.1499 4.6094 11.925C4.18579 10.6772 4.18579 9.32443 4.6094 8.07659C4.906 7.20193 5.39632 6.40555 6.04377 5.7469C6.7847 4.97932 7.72273 4.43065 8.75495 4.16108C9.78718 3.89152 10.8737 3.91148 11.8953 4.21878C12.6935 4.46366 13.4233 4.89171 14.0266 5.46878C14.6339 4.86461 15.2401 4.25888 15.8453 3.65159C16.1578 3.32503 16.4985 3.01409 16.8063 2.67971C15.8852 1.82271 14.8042 1.15582 13.625 0.717215C11.4777 -0.0624883 9.12811 -0.0834421 6.96721 0.65784Z"
          fill="white"
        />
        <Path
          d="M6.96709 0.657806C9.12781 -0.08398 11.4774 -0.0635778 13.6249 0.715618C14.8043 1.1572 15.8848 1.82731 16.8046 2.68749C16.4921 3.02187 16.1624 3.33437 15.8437 3.65937C15.2374 4.26458 14.6317 4.8677 14.0265 5.46874C13.4232 4.89168 12.6933 4.46362 11.8952 4.21874C10.8739 3.91037 9.78743 3.88926 8.75493 4.15772C7.72243 4.42618 6.78383 4.97384 6.04209 5.74062C5.39464 6.39927 4.90432 7.19564 4.60771 8.07031L1.36865 5.56249C2.52804 3.26337 4.53545 1.50472 6.96709 0.657806Z"
          fill="#E33629"
        />
        <Path
          d="M0.509419 8.04688C0.683388 7.18402 0.972428 6.34843 1.36879 5.5625L4.60786 8.07656C4.18425 9.3244 4.18425 10.6772 4.60786 11.925C3.52869 12.7583 2.449 13.5958 1.36879 14.4375C0.376842 12.463 0.0743141 10.2133 0.509419 8.04688Z"
          fill="#F8BD00"
        />
        <Path
          d="M10.1984 8.14844H19.4984C19.8164 9.89366 19.7303 11.6885 19.2469 13.3953C18.8019 14.9648 17.9376 16.3834 16.7469 17.4984C15.7016 16.6828 14.6516 15.8734 13.6063 15.0578C14.1245 14.7082 14.5668 14.2576 14.9067 13.733C15.2467 13.2084 15.4771 12.6205 15.5844 12.0047H10.1984C10.1969 10.7203 10.1984 9.43437 10.1984 8.14844Z"
          fill="#587DBD"
        />
        <Path
          d="M1.36719 14.4375C2.4474 13.6042 3.52708 12.7667 4.60625 11.925C5.02376 13.1503 5.81782 14.2123 6.875 14.9594C7.5343 15.4256 8.28359 15.7491 9.075 15.9094C9.85477 16.0544 10.6546 16.0544 11.4344 15.9094C12.2119 15.7779 12.9533 15.4852 13.6109 15.05C14.6562 15.8656 15.7063 16.675 16.7516 17.4906C15.6076 18.5308 14.2132 19.2561 12.7047 19.5953C11.0397 19.9867 9.30457 19.9679 7.64844 19.5406C6.3386 19.1909 5.11512 18.5744 4.05469 17.7297C2.93239 16.8385 2.01568 15.7155 1.36719 14.4375Z"
          fill="#319F43"
        />
      </G>
      <Defs>
        <ClipPath id="clip0_google">
          <Rect width={20} height={20} fill="white" />
        </ClipPath>
      </Defs>
    </Svg>
  );
}

function AppleIcon({ size = 20 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <G clipPath="url(#clip0_apple)">
        <Path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M14.122 4.682C15.472 4.682 16.903 5.425 17.922 6.71C14.582 8.561 15.125 13.384 18.5 14.673C18.035 15.713 17.813 16.178 17.215 17.099C16.38 18.383 15.205 19.983 13.746 19.997C12.451 20.009 12.118 19.144 10.36 19.154C8.60201 19.164 8.23501 20.012 6.94001 20C5.48201 19.986 4.36701 18.542 3.53201 17.257C1.19801 13.665 0.954011 9.45 2.39401 7.21C3.41701 5.616 5.03001 4.683 6.54801 4.683C8.09301 4.683 9.06401 5.54 10.342 5.54C11.582 5.54 12.336 4.682 14.122 4.682ZM13.73 0C13.91 1.215 13.416 2.405 12.767 3.247C12.072 4.149 10.875 4.848 9.71701 4.812C9.50701 3.649 10.049 2.452 10.707 1.645C11.43 0.755 12.67 0.074 13.73 0Z"
          fill="black"
        />
      </G>
      <Defs>
        <ClipPath id="clip0_apple">
          <Rect width={20} height={20} fill="white" />
        </ClipPath>
      </Defs>
    </Svg>
  );
}

export default function AuthScreen({ navigation }: any) {
  const { t } = useTranslation();
  const { guestSignIn, signInWithGoogle, signInWithApple } = useAuthStore();
  const { fetchProfiles } = useProfileStore();
  const [socialLoading, setSocialLoading] = useState<'google' | 'apple' | null>(null);
  const postAuthNavigated = useRef(false);

  useFocusEffect(
    useCallback(() => {
      postAuthNavigated.current = false;
    }, [])
  );

  const googleRedirectOptions = useMemo(() => {
    if (Platform.OS !== 'ios' || !googleIosClientId) return undefined;
    const scheme = googleIosUrlScheme(googleIosClientId);
    if (!scheme) return undefined;
    return { native: `${scheme}:/oauthredirect` };
  }, [googleIosClientId]);

  const [googleRequest, , promptGoogleAsync] = Google.useIdTokenAuthRequest(
    {
      webClientId: googleWebClientId || undefined,
      iosClientId: Platform.OS === 'ios' ? googleIosClientId || undefined : undefined,
      androidClientId: googleWebClientId || undefined,
    },
    googleRedirectOptions ?? {}
  );

  const navigateAfterAuth = useCallback(async () => {
    if (postAuthNavigated.current) return;
    postAuthNavigated.current = true;
    try {
      await fetchProfiles();
      navigation.replace('Main');
    } catch (e: unknown) {
      postAuthNavigated.current = false;
      if (__DEV__) {
        // eslint-disable-next-line no-console
        console.warn('[Auth] navigateAfterAuth failed:', e);
      }
      Alert.alert(t('storyReader.errorTitle'), t('auth.navigationAfterSignInFailed'));
    }
  }, [navigation, fetchProfiles, t]);

  const tryRecoverExistingSession = useCallback(async (): Promise<boolean> => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!isRegisteredUserSession(session)) return false;
    await navigateAfterAuth();
    return true;
  }, [navigateAfterAuth]);

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (
        (event === 'SIGNED_IN' || event === 'INITIAL_SESSION') &&
        isRegisteredUserSession(session)
      ) {
        void navigateAfterAuth();
      }
    });
    return () => subscription.unsubscribe();
  }, [navigateAfterAuth]);

  const runGuestFlow = useCallback(async () => {
    const { error } = await guestSignIn();
    if (error) {
      Alert.alert(t('storyReader.errorTitle'), t('auth.anonymousSignInFailed'));
      return;
    }
    await navigateAfterAuth();
  }, [guestSignIn, navigateAfterAuth, t]);

  const handleExploreFirst = useCallback(() => {
    void runGuestFlow();
  }, [runGuestFlow]);

  const finishSocialSignIn = useCallback(
    async (signIn: () => Promise<{ error: string | null }>) => {
      const { error } = await signIn();
      if (error) {
        Alert.alert(t('storyReader.errorTitle'), error || t('auth.socialSignInFailed'));
        return;
      }
      await navigateAfterAuth();
    },
    [navigateAfterAuth, t]
  );

  const handleGoogle = useCallback(async () => {
    if (!googleWebClientId) {
      Alert.alert(t('storyReader.errorTitle'), t('auth.googleNotConfigured'));
      return;
    }
    if (Platform.OS === 'ios' && !googleIosClientId) {
      Alert.alert(t('storyReader.errorTitle'), t('auth.googleIosNotConfigured'));
      return;
    }
    if (!googleRequest) return;

    setSocialLoading('google');
    try {
      const result = await promptGoogleAsync();
      if (result.type === 'success') {
        let idToken: string | undefined;
        try {
          idToken = await resolveGoogleIdToken(result as GoogleAuthSuccess, googleRequest);
        } catch (exchangeError: unknown) {
          if (__DEV__) {
            // eslint-disable-next-line no-console
            console.warn('[Auth] Google code exchange failed:', exchangeError);
          }
        }
        if (idToken) {
          await finishSocialSignIn(() => signInWithGoogle(idToken));
          return;
        }
        if (__DEV__) {
          // eslint-disable-next-line no-console
          console.warn('[Auth] Google success without id_token', Object.keys(result.params ?? {}));
        }
        if (await tryRecoverExistingSession()) return;
        Alert.alert(t('storyReader.errorTitle'), t('auth.googleMissingIdToken'));
        return;
      }
      if (result.type === 'cancel') return;
      if (result.type === 'dismiss') {
        if (await tryRecoverExistingSession()) return;
        Alert.alert(t('storyReader.errorTitle'), t('auth.googleDismissed'));
        return;
      }
      if (result.type === 'error') {
        const message = result.error?.message ?? t('auth.socialSignInFailed');
        Alert.alert(
          t('storyReader.errorTitle'),
          t('auth.googleSignInError', { message })
        );
      }
    } finally {
      setSocialLoading(null);
    }
  }, [
    googleRequest,
    googleIosClientId,
    googleWebClientId,
    promptGoogleAsync,
    finishSocialSignIn,
    signInWithGoogle,
    tryRecoverExistingSession,
    t,
  ]);

  const handleApple = useCallback(async () => {
    if (Platform.OS !== 'ios') {
      Alert.alert(t('storyReader.errorTitle'), t('auth.appleIosOnly'));
      return;
    }

    const available = await AppleAuthentication.isAvailableAsync();
    if (!available) {
      Alert.alert(t('storyReader.errorTitle'), t('auth.appleNotAvailable'));
      return;
    }

    setSocialLoading('apple');
    try {
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });
      if (!credential.identityToken) {
        Alert.alert(t('storyReader.errorTitle'), t('auth.socialSignInFailed'));
        return;
      }
      await finishSocialSignIn(() => signInWithApple(credential.identityToken!));
    } catch (e: unknown) {
      const code = (e as { code?: string })?.code;
      if (code === 'ERR_REQUEST_CANCELED') return;
      Alert.alert(t('storyReader.errorTitle'), t('auth.socialSignInFailed'));
    } finally {
      setSocialLoading(null);
    }
  }, [finishSocialSignIn, signInWithApple, t]);

  const handleTerms = useCallback(() => {
    Linking.openURL(environment.legal.termsUrl).catch(() => {});
  }, []);

  const handlePrivacy = useCallback(() => {
    Linking.openURL(environment.legal.privacyUrl).catch(() => {});
  }, []);

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.container}>
        <VeniLogo style={styles.veniLogo} />
        <Text style={styles.tagline}>{t('auth.tagline')}</Text>

        <View style={styles.buttons}>
          <TouchableOpacity
            style={styles.socialBtn}
            onPress={() => void handleGoogle()}
            disabled={socialLoading !== null}
            activeOpacity={0.85}
            accessibilityLabel={t('auth.continueGoogleA11y')}
            accessibilityRole="button"
          >
            <View style={styles.socialBtnContent}>
              <View style={styles.socialBtnIcon}>
                {socialLoading === 'google' ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : (
                  <GoogleIcon size={20} />
                )}
              </View>
              <Text style={styles.socialBtnText}>{t('auth.continueGoogle')}</Text>
            </View>
          </TouchableOpacity>

          {Platform.OS === 'ios' && (
            <TouchableOpacity
              style={styles.socialBtn}
              onPress={() => void handleApple()}
              disabled={socialLoading !== null}
              activeOpacity={0.85}
              accessibilityLabel={t('auth.continueAppleA11y')}
              accessibilityRole="button"
            >
              <View style={styles.socialBtnContent}>
                <View style={styles.socialBtnIcon}>
                  {socialLoading === 'apple' ? (
                    <ActivityIndicator size="small" color={colors.primary} />
                  ) : (
                    <AppleIcon size={20} />
                  )}
                </View>
                <Text style={styles.socialBtnText}>{t('auth.continueApple')}</Text>
              </View>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.divider}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>{t('auth.or')}</Text>
          <View style={styles.dividerLine} />
        </View>

        <TouchableOpacity
          style={styles.guestBtn}
          onPress={handleExploreFirst}
          activeOpacity={0.85}
          accessibilityLabel={t('auth.continueWithoutLoginA11y')}
          accessibilityRole="button"
        >
          <Text style={styles.guestBtnText}>{t('auth.continueWithoutLogin')}</Text>
        </TouchableOpacity>

        <Trans
          parent={Text}
          style={styles.footer}
          i18nKey="auth.footerLegal"
          components={{
            terms: <Text style={styles.footerLink} onPress={handleTerms} />,
            privacy: <Text style={styles.footerLink} onPress={handlePrivacy} />,
          }}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FAFBF7', overflow: 'visible' },
  container: { flex: 1, paddingHorizontal: 24, paddingTop: Platform.OS === 'ios' ? 80 : 48, alignItems: 'center', overflow: 'visible' },
  veniLogo: { marginTop: 100, marginBottom: 8, overflow: 'visible' },
  tagline: { fontFamily: 'MontserratAlternates_300Light', fontSize: 16, color: colors.primary, letterSpacing: -0.5, marginBottom: 48, textAlign: 'center' },
  buttons: { width: '100%', maxWidth: 316, gap: 14, marginTop: 64 },
  socialBtn: { width: '100%', height: 48, borderRadius: 24, borderWidth: 1, borderColor: '#E6E6E6', backgroundColor: '#FAFBF7', alignItems: 'center', justifyContent: 'center' },
  socialBtnContent: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  socialBtnIcon: { width: 20, height: 20, alignItems: 'center', justifyContent: 'center' },
  socialBtnText: { fontFamily: 'MontserratAlternates_500Medium', fontSize: 15, color: colors.primary },
  divider: { flexDirection: 'row', alignItems: 'center', marginVertical: 24, gap: 12 },
  dividerLine: { width: 125, height: 1, backgroundColor: '#EDEDED' },
  dividerText: { fontFamily: 'MontserratAlternates_400Regular', fontSize: 11, color: colors.textSecondary, letterSpacing: -0.5 },
  guestBtn: { width: '100%', maxWidth: 316, height: 54, borderRadius: 27, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  guestBtnText: { fontFamily: 'MontserratAlternates_600SemiBold', fontSize: 16, color: '#FAFBF7', letterSpacing: -0.3 },
  footer: { position: 'absolute', bottom: Platform.OS === 'ios' ? 24 : 16, left: 24, right: 24, fontFamily: 'MontserratAlternates_400Regular', fontSize: 12, color: colors.textSecondary, lineHeight: 20, textAlign: 'center' },
  footerLink: { textDecorationLine: 'underline' },
});
