import React, { useEffect, useMemo, useRef } from 'react';
import {
  View, Text, StyleSheet, SafeAreaView, Animated, Alert,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTranslation } from 'react-i18next';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { useStoryStore } from '../../store/storyStore';
import { colors, spacing, typography } from '../../config/designSystem';
import ProgressBar from '../../components/ui/ProgressBar';
import VeniMascotIcon from '../../components/ui/VeniMascotIcon';
import StoryGenerationErrorSheet from '../../components/ui/StoryGenerationErrorSheet';
import { HomeStackParamList, StoryGenerationRequest } from '../../types';
import {
  FANTASY_LEVEL_STORAGE_KEY,
  IMAGE_STYLE_STORAGE_KEY,
  STORY_PERSPECTIVE_STORAGE_KEY,
  getSelectedVoiceIdForLang,
  getSelectedXaiVoiceIdForLang,
} from '../account/AccountScreen';
import { features } from '../../config/features';
import { getForeignTargetLanguage, getStoryLanguage } from '../../i18n';
import { resolveChildAge, useProfileStore } from '../../store/profileStore';
import { getStoryNarrationReferenceAudioUri } from '../../voiceClone/storyReferenceAudio';
import { uploadStoryReferenceAudio } from '../../lib/uploadStoryReferenceAudio';
import { ensureGrokTtsStream, invokeGenerateAudioLowFallback } from '../../audio/grokTtsStream';
import { markPipelineWallStart } from '../../utils/storyProductionTimings';

type Nav = StackNavigationProp<HomeStackParamList>;
type Route = RouteProp<HomeStackParamList, 'StoryGenerating'>;

/**
 * Wall-clock guess for Gemini story text (+ prep); calibrate from [StoryProduction] logs.
 * Sample (medium): story_generation ~32s; stream_preview ~9s; stream_full ~34s.
 */
const ESTIMATED_DURATION_MS: Record<string, number> = {
  short: 28_000,
  medium: 38_000,
  long: 58_000,
};

/** Between exp(-3) (too fast early) and exp(-1.25) (too slow overall). */
const PROGRESS_CURVE_K = 2;
const PROGRESS_CAP_BEFORE_DONE = 0.9;

function simulatedProgressFromElapsed(elapsedMs: number, estimatedMs: number): number {
  const ratio = elapsedMs / estimatedMs;
  return PROGRESS_CAP_BEFORE_DONE * (1 - Math.exp(-PROGRESS_CURVE_K * ratio));
}

const STORAGE_ACTIVE_CLONE_ID = '@kaka/active_voice_clone_id';
const STORAGE_VOICE_CLONES_JSON = '@kaka/voice_clones_v2';

type StoredCloneRow = {
  id?: string;
  fish_reference_id?: string;
  referenceAudioUri?: string;
};

async function readActiveVoiceCloneRow(): Promise<StoredCloneRow | null> {
  try {
    const activeId = (await AsyncStorage.getItem(STORAGE_ACTIVE_CLONE_ID))?.trim();
    const raw = await AsyncStorage.getItem(STORAGE_VOICE_CLONES_JSON);
    if (!activeId || !raw) return null;
    const arr = JSON.parse(raw) as StoredCloneRow[];
    if (!Array.isArray(arr)) return null;
    return arr.find((x) => x?.id === activeId) ?? null;
  } catch {
    return null;
  }
}

async function readActiveFishReferenceId(): Promise<string | null> {
  const c = await readActiveVoiceCloneRow();
  const fid = typeof c?.fish_reference_id === 'string' ? c.fish_reference_id.trim() : '';
  return fid || null;
}

async function readActiveCloneReferenceAudioUri(): Promise<string | null> {
  const c = await readActiveVoiceCloneRow();
  const uri = typeof c?.referenceAudioUri === 'string' ? c.referenceAudioUri.trim() : '';
  return uri || null;
}

/** viewBox 160×136 — match HomeScreen Veni mascot proportions */
const VENI_ICON_W = 136;
const VENI_ICON_H = Math.round((VENI_ICON_W * 136) / 160);

export default function StoryGeneratingScreen() {
  const { t } = useTranslation();
  const loadingMessages = useMemo(
    () => [
      t('storyGenerating.msg1'),
      t('storyGenerating.msg2'),
      t('storyGenerating.msg3'),
      t('storyGenerating.msg4'),
      t('storyGenerating.msg5'),
      t('storyGenerating.msg6'),
    ],
    [t]
  );
  const navigation = useNavigation<Nav>();
  const { params } = useRoute<Route>();
  const { generateStory, quotaExceeded, error, clearError } = useStoryStore();

  const beatAnim = useRef(new Animated.Value(0)).current;
  const dissolveAnim = useRef(new Animated.Value(1)).current;
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const msgIndex = useRef(0);
  const [msgText, setMsgText] = React.useState(loadingMessages[0]);

  useEffect(() => {
    setMsgText(loadingMessages[0]);
    msgIndex.current = 0;
  }, [loadingMessages]);
  const [simulatedProgress, setSimulatedProgress] = React.useState(0);
  const storyDoneRef = useRef(false);

  const storyLength = params?.formData?.length ?? 'medium';
  const estimatedDuration = ESTIMATED_DURATION_MS[storyLength] ?? ESTIMATED_DURATION_MS.medium;
  const msgIntervalMs = Math.max(2000, Math.round(estimatedDuration / loadingMessages.length));

  // Heartbeat + dissolve animation
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.parallel([
          Animated.timing(beatAnim, { toValue: 1, duration: 230, useNativeDriver: true }),
          Animated.timing(dissolveAnim, { toValue: 0.72, duration: 230, useNativeDriver: true }),
        ]),
        Animated.parallel([
          Animated.timing(beatAnim, { toValue: 0, duration: 220, useNativeDriver: true }),
          Animated.timing(dissolveAnim, { toValue: 1, duration: 220, useNativeDriver: true }),
        ]),
        Animated.parallel([
          Animated.timing(beatAnim, { toValue: 0.55, duration: 180, useNativeDriver: true }),
          Animated.timing(dissolveAnim, { toValue: 0.82, duration: 180, useNativeDriver: true }),
        ]),
        Animated.parallel([
          Animated.timing(beatAnim, { toValue: 0, duration: 210, useNativeDriver: true }),
          Animated.timing(dissolveAnim, { toValue: 1, duration: 210, useNativeDriver: true }),
        ]),
        Animated.delay(380),
      ])
    ).start();
  }, []);

  useEffect(() => {
    const start = Date.now();
    const interval = setInterval(() => {
      if (storyDoneRef.current) return;
      const elapsed = Date.now() - start;
      const p = simulatedProgressFromElapsed(elapsed, estimatedDuration);
      setSimulatedProgress(Math.min(PROGRESS_CAP_BEFORE_DONE, p));
    }, 200);
    return () => clearInterval(interval);
  }, [estimatedDuration]);

  useEffect(() => {
    const interval = setInterval(() => {
      msgIndex.current = (msgIndex.current + 1) % loadingMessages.length;
      Animated.sequence([
        Animated.timing(fadeAnim, { toValue: 0, duration: 300, useNativeDriver: true }),
        Animated.timing(fadeAnim, { toValue: 1, duration: 300, useNativeDriver: true }),
      ]).start();
      setMsgText(loadingMessages[msgIndex.current]);
    }, msgIntervalMs);
    return () => clearInterval(interval);
  }, [loadingMessages, fadeAnim, msgIntervalMs]);

  // Generate story on mount
  useEffect(() => {
    markPipelineWallStart();
    const { formData } = params ?? {};
    if (!formData) {
      Alert.alert(t('storyGenerating.failedTitle'), t('storyGenerating.noFormData'), [
        { text: t('storyGenerating.goBack'), onPress: () => navigation.goBack() },
      ]);
      return;
    }
    const startedAt = Date.now();

    const storyLang = getStoryLanguage();
    const narrationVoicePromise = features.grokNarrationVoiceSelectionEnabled
      ? getSelectedXaiVoiceIdForLang(storyLang)
      : getSelectedVoiceIdForLang(storyLang);

    Promise.all([
      AsyncStorage.getItem(IMAGE_STYLE_STORAGE_KEY),
      AsyncStorage.getItem(FANTASY_LEVEL_STORAGE_KEY),
      AsyncStorage.getItem(STORY_PERSPECTIVE_STORAGE_KEY),
      narrationVoicePromise,
    ]).then(async ([savedStyle, rawFantasy, rawPerspective, resolvedNarrationVoiceId]) => {
      let fantasyLevel = 2;
      if (rawFantasy != null && rawFantasy !== '') {
        const n = parseInt(rawFantasy, 10);
        if (!Number.isNaN(n)) {
          fantasyLevel = Math.max(1, Math.min(3, n > 3 ? 3 : n < 1 ? 1 : n));
        }
      }

      const profiles = useProfileStore.getState().profiles;
      const profile = formData.profile_id
        ? profiles.find((p) => p.profile_id === formData.profile_id)
        : undefined;
      const includeName = formData.include_child_name === 'yes';
      const childName =
        includeName && profile?.child_name ? profile.child_name.trim() : undefined;
      const childAge = resolveChildAge(profile);

      const storyParticipation: 'inside' | 'outside' =
        rawPerspective === 'inside' ? 'inside' : 'outside';

      const prefQuality = features.premiumStoryQualityEnabled
        ? (formData.quality ?? 'low')
        : 'low';

      const wantsCloneRef =
        formData.use_cloned_narration_voice === true &&
        formData.include_narration &&
        features.grokNarrationVoiceSelectionEnabled;

      let referenceAudioStoragePath: string | null = null;
      if (wantsCloneRef) {
        try {
          let localUri = await getStoryNarrationReferenceAudioUri();
          if (!localUri) {
            localUri = await readActiveCloneReferenceAudioUri();
          }
          if (localUri) {
            referenceAudioStoragePath = await uploadStoryReferenceAudio(localUri);
          }
        } catch (e) {
          if (__DEV__) console.warn('[StoryGenerating] reference upload failed', e);
        }
      }

      const fishReferenceId = wantsCloneRef ? await readActiveFishReferenceId() : null;

      const cloneFields =
        wantsCloneRef && referenceAudioStoragePath
          ? {
              use_cloned_narration_voice: true as const,
              reference_audio_storage_path: referenceAudioStoragePath,
            }
          : {};

      const useFishClonePipeline =
        wantsCloneRef &&
        prefQuality === 'low' &&
        Boolean(referenceAudioStoragePath) &&
        Boolean(fishReferenceId);

      if (wantsCloneRef && !useFishClonePipeline) {
        Alert.alert(t('storyReader.errorTitle'), t('storyGenerating.missingFishVoice'), [
          { text: t('storyGenerating.goBack'), onPress: () => navigation.goBack() },
        ]);
        return;
      }

      const request: StoryGenerationRequest = {
        content_language: storyLang,
        foreign_target_language: getForeignTargetLanguage(),
        profile_id: formData.profile_id,
        child_name: childName,
        ...(childAge != null ? { child_age: childAge } : {}),
        ...(profile?.name_locale ? { child_name_locale: profile.name_locale } : {}),
        goals: {
          main_goal: formData.main_purpose,
          concept: formData.concept_value,
        },
        preferences: {
          foreign_words: formData.foreign_words,
          special_words: formData.special_words,
          interests: formData.favorites,
          story_participation: storyParticipation,
          length: formData.length,
          include_child_name: formData.include_child_name === 'yes',
          image_style: savedStyle ?? formData.image_style ?? '3d_toy',
          fantasy_level: fantasyLevel,
          include_narration: formData.include_narration,
          story_setting: formData.story_setting,
          ...(features.grokNarrationVoiceSelectionEnabled
            ? { xai_voice_id: resolvedNarrationVoiceId }
            : { elevenlabs_voice_id: resolvedNarrationVoiceId }),
          quality: prefQuality,
        },
        ...cloneFields,
        ...(useFishClonePipeline && fishReferenceId
          ? { fish_reference_id: fishReferenceId }
          : {}),
      };

      generateStory(request).then((story) => {
        if (story) {
          storyDoneRef.current = true;

          // Grok low narration is now produced over the WS proxy. Kick it off in the
          // background so audio is already streaming/archived by the time the user lands
          // on the reader; the manager dedupes so the reader can attach to the same handle.
          const wantsStream =
            features.grokTtsWebSocketEnabled &&
            story.audio_skipped !== true &&
            !useFishClonePipeline &&
            !story.story_text_fish_tts?.trim();
          if (wantsStream) {
            const handle = ensureGrokTtsStream({
              storyId: story.story_id,
              ...(resolvedNarrationVoiceId ? { xaiVoiceId: resolvedNarrationVoiceId } : {}),
            });
            handle.result.catch((err) => {
              if (__DEV__) console.warn('[StoryGenerating] WS stream failed, invoking fallback', err);
              invokeGenerateAudioLowFallback(story.story_id).catch((fallbackErr) => {
                if (__DEV__) console.warn('[StoryGenerating] fallback also failed', fallbackErr);
              });
            });
          }

          const FILL_MS = 600;
          const startVal = simulatedProgress;
          const fillStart = Date.now();
          const fillInterval = setInterval(() => {
            const t = Math.min(1, (Date.now() - fillStart) / FILL_MS);
            setSimulatedProgress(startVal + (1 - startVal) * t);
            if (t >= 1) {
              clearInterval(fillInterval);
              navigation.replace('StoryReader', { storyId: story.story_id, story });
            }
          }, 16);
        }
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- generate once on mount
  }, []);

  // Handle quota exceeded
  useEffect(() => {
    if (quotaExceeded) {
      navigation.replace('StoryReader', { storyId: 'quota' });
    }
  }, [quotaExceeded]);

  const onDismissGenerationError = React.useCallback(() => {
    clearError();
    navigation.goBack();
  }, [clearError, navigation]);

  const faceScale = beatAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.09],
  });

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <Animated.View
          style={[
            styles.veniWrap,
            { opacity: dissolveAnim, transform: [{ scale: faceScale }] },
          ]}
        >
          <VeniMascotIcon
            width={VENI_ICON_W}
            height={VENI_ICON_H}
            autoBlink
            autoBlinkIntervalMs={2200}
          />
        </Animated.View>

        <Animated.Text style={[styles.message, { opacity: fadeAnim }]}>
          {msgText}
        </Animated.Text>

        <View style={styles.progressWrap}>
          <ProgressBar progress={simulatedProgress} style={styles.progressBar} />
        </View>

        <Text style={styles.hint}>{t('storyGenerating.durationHint')}</Text>
      </View>

      <StoryGenerationErrorSheet
        visible={!!error}
        title={t('storyGenerating.failedTitle')}
        body={error ?? ''}
        confirmLabel={t('storyGenerating.goBack')}
        closeA11y={t('tokenPurchase.closeA11y')}
        onConfirm={onDismissGenerationError}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FAFBF7' },
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  veniWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xl,
  },
  message: {
    fontSize: typography.fontSize.xl,
    fontFamily: 'MontserratAlternates_700Bold',
    color: colors.primary,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  progressWrap: {
    width: '100%',
    maxWidth: 280,
    marginBottom: spacing.lg,
  },
  progressBar: {
    width: '100%',
  },
  hint: {
    fontSize: typography.fontSize.sm,
    color: colors.textSecondary,
    fontFamily: 'MontserratAlternates_500Medium',
    textAlign: 'center',
  },
});
