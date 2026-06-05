import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Pressable,
  ScrollView,
  Animated,
  Dimensions,
  Easing,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { CommonActions, useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { Audio } from 'expo-av';
import * as FileSystem from 'expo-file-system/legacy';
import AsyncStorage from '@react-native-async-storage/async-storage';

import AnimatedMenuButton from '../../components/ui/AnimatedMenuButton';
import NeoBrutalPillButton from '../../components/ui/NeoBrutalPillButton';
import VeniTokenHeaderButton from '../../components/ui/VeniTokenHeaderButton';
import { fileToBase64, cloneVoiceCreateAndPreview, cloneVoiceFishPreview } from '../../api/voiceCloneTts';
import {
  setStoryNarrationReferenceAudioUri,
  clearStoryNarrationReferenceAudioUri,
} from '../../voiceClone/storyReferenceAudio';
import { colors, spacing } from '../../config/designSystem';
import type { RootStackParamList } from '../../types';
import { voiceCloneTheme as VC } from './voiceClone/voiceCloneTheme';
import type { WizardStep, SampleLanguage } from './voiceClone/types';
import {
  IntroStep,
  RecordingStep,
  ProcessingStep,
  PreviewStep,
  DoneStep,
} from './voiceClone/WizardSteps';
import { DetailsStep } from './voiceClone/DetailsStep';
import { FlagDE, FlagEN, FlagES, FlagTR } from '../../components/ui/SettingsLangPillButton';
import { useProfileStore } from '../../store/profileStore';
import { LibrarySourceDivider } from '../../components/library/LibrarySourceToggle';
import StoryDeleteIcon from '../../components/library/StoryDeleteIcon';
import BottomSheetModal from '../../components/ui/BottomSheetModal';
import VoiceCloneSlotFullModal from '../../components/ui/VoiceCloneSlotFullModal';
import VoiceCloneRecordingTipsModal from '../../components/ui/VoiceCloneRecordingTipsModal';
import NeoBrutalConfirmModal from '../../components/ui/NeoBrutalConfirmModal';
import { VOICE_CLONE_MAX_RECORDING_SECONDS } from './voiceClone/recordingLimits';
import { CALIBRATION_BY_LANG } from './voiceClone/calibrationScripts';
import { useTokenStore } from '../../store/tokenStore';

const STORAGE_ACTIVE_CLONE_ID = '@kaka/active_voice_clone_id';
const STORAGE_VOICE_CLONES_JSON = '@kaka/voice_clones_v2';
const CACHE_TTS_FILE = 'voice_clone_emotion_test.mp3';

/** At most N stored clones locally; exceeding entries are dropped on persist (newest kept). */
const MAX_VOICE_CLONES_STORED = 5;
const VOICE_CLONE_VENI_COST = 1;
const PREFER_FISH_ASR =
  String(process.env.EXPO_PUBLIC_FISH_CLONE_USE_ASR ?? '')
    .trim()
    .toLowerCase() === 'true';

const WIZARD_STEP_ORDER: WizardStep[] = [
  'intro',
  'recording',
  'processing',
  'preview',
  'details',
  'done',
];

const WIZARD_SLIDE_MS = 320;

type StoredVoiceClone = {
  id: string;
  /** Legacy vendor model id — ignored. */
  fishModelId?: string;
  /** Fish `POST /model` `_id` for S2-Pro TTS. */
  fish_reference_id?: string;
  /** Language of the calibration script read during recording. */
  sample_language?: SampleLanguage;
  title: string;
  createdAt: number;
  /** Local recording URI — required for narration + preview. */
  referenceAudioUri?: string;
};

function previewSampleForLanguage(t: (k: string) => string, lang: SampleLanguage): string {
  const key = `voiceClone.previewTtsSample_${lang}`;
  const msg = t(key);
  return msg && msg !== key ? msg : t('voiceClone.previewTtsSample_tr');
}

function resolveVoiceCloneUserError(t: (k: string) => string, raw: unknown): string {
  const msg = raw instanceof Error ? raw.message : String(raw ?? '');
  if (msg.includes('code:fish_multiple_speakers_detected')) {
    return t('voiceClone.errorMultipleSpeakers');
  }
  if (msg.includes('code:fish_audio_quality_insufficient')) {
    return t('voiceClone.errorAudioQuality');
  }
  if (msg.includes('code:fish_rate_limited')) {
    return t('voiceClone.errorRateLimited');
  }
  return t('voiceClone.errorGeneric');
}

function languageDisplayForA11y(t: (k: string) => string, lang: SampleLanguage): string {
  if (lang === 'en') return t('account.langLabelEn');
  if (lang === 'es') return t('account.langLabelEs');
  if (lang === 'de') return t('account.langLabelDe');
  return t('account.langLabelTr');
}

function FlagForLanguage({ lang }: { lang: SampleLanguage }) {
  if (lang === 'en') return <FlagEN width={20} height={13} />;
  if (lang === 'es') return <FlagES width={20} height={13} />;
  if (lang === 'de') return <FlagDE width={20} height={13} />;
  return <FlagTR width={20} height={13} />;
}

function newLocalVoiceCloneId(): string {
  return `local_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

/** Strip accidental markup from calibration transcript (Fish expects plain words for `texts`). */
function stripDirectionMarkersForCloneTts(raw: string): string {
  return raw
    .replace(/\[[^\]]*]/g, ' ')
    .replace(/<\/?[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function base64ToArrayBuffer(b64: string): ArrayBuffer {
  const clean = b64.replace(/\s/g, '');
  const binary = atob(clean);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

async function syncStoryReferenceUriFromClone(clone: StoredVoiceClone | undefined): Promise<void> {
  const uri = clone?.referenceAudioUri?.trim();
  if (!uri) {
    await clearStoryNarrationReferenceAudioUri();
    return;
  }
  try {
    const inf = await FileSystem.getInfoAsync(uri);
    if (inf.exists) {
      await setStoryNarrationReferenceAudioUri(uri);
      return;
    }
  } catch {
    /* ignore */
  }
  await clearStoryNarrationReferenceAudioUri();
}

function normalizedCloneList(entries: StoredVoiceClone[]): StoredVoiceClone[] {
  return [...entries].sort((a, b) => b.createdAt - a.createdAt).slice(0, MAX_VOICE_CLONES_STORED);
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

async function writeMp3Cache(buf: ArrayBuffer, fileName: string): Promise<string> {
  const base = FileSystem.cacheDirectory;
  if (!base) throw new Error('CACHE_UNAVAILABLE');
  const b64 = arrayBufferToBase64(buf);
  const path = `${base}${fileName}`;
  await FileSystem.writeAsStringAsync(path, b64, { encoding: 'base64' });
  return path;
}

async function loadVoiceClonesList(): Promise<StoredVoiceClone[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_VOICE_CLONES_JSON);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        const list: StoredVoiceClone[] = [];
        for (const x of parsed) {
          if (
            x != null &&
            typeof (x as StoredVoiceClone).id === 'string' &&
            typeof (x as StoredVoiceClone).title === 'string' &&
            typeof (x as StoredVoiceClone).createdAt === 'number'
          ) {
            list.push(x as StoredVoiceClone);
          }
        }
        if (list.length === 0) return [];
        const capped = normalizedCloneList(list);
        const activeId = (await AsyncStorage.getItem(STORAGE_ACTIVE_CLONE_ID))?.trim() ?? '';
        const trimmed = capped.length !== list.length;
        const activeInvalid =
          capped.length === 0
            ? Boolean(activeId)
            : Boolean(activeId) && !capped.some((c) => c.id === activeId);
        if (trimmed || activeInvalid) {
          await persistVoiceClones(capped);
        }
        return capped;
      }
    }
  } catch {
    /* ignore */
  }
  return [];
}

async function persistVoiceClones(list: StoredVoiceClone[]) {
  const sorted = normalizedCloneList(list);
  await AsyncStorage.setItem(STORAGE_VOICE_CLONES_JSON, JSON.stringify(sorted));
  const activeRaw = await AsyncStorage.getItem(STORAGE_ACTIVE_CLONE_ID);
  const activeId = activeRaw?.trim() ?? '';

  if (sorted.length === 0) {
    await AsyncStorage.removeItem(STORAGE_ACTIVE_CLONE_ID);
    await clearStoryNarrationReferenceAudioUri();
    return;
  }

  const activeClone = sorted.find((c) => c.id === activeId) ?? sorted[0];

  if (!activeId || !sorted.some((c) => c.id === activeId)) {
    await AsyncStorage.setItem(STORAGE_ACTIVE_CLONE_ID, activeClone.id);
  }

  await syncStoryReferenceUriFromClone(activeClone);
}

type Nav = NativeStackNavigationProp<RootStackParamList, 'VoiceClone'>;
type Gender = 'male' | 'female' | 'neutral';
type Age = 'young' | 'middle' | 'old';

function ChevronLeft() {
  return (
    <Svg width={40} height={40} viewBox="0 0 24 24" fill="none">
      <Path
        d="M15 18l-6-6 6-6"
        stroke={VC.primary}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function HistoryModalCloseIcon({ size = 18, color = colors.primary }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Path
        d="M1.5 1.5L18.5 18.5M18.5 1.5L1.5 18.5"
        stroke={color}
        strokeWidth={3}
        strokeLinecap="round"
      />
    </Svg>
  );
}

const PLAY_BTN_FACE = '#FEC067';
/** ViewBox units; at 36×36 display this reads ~hairline (1 in user units ≈ 1.8px on screen). */
const PLAY_BTN_STROKE_W = 0.42;

/** Turuncu yüz merkezi — üçgen %25 küçültme (scale 0.75) dönüşüm ekseni */
const PLAY_FACE_CX = 10.625;
const PLAY_FACE_CY = 9.375;

/** “Media player” play — same geometry as StoryLibrary `StoryPlayIcon`, face #FEC067 */
function HistoryOrangePlayIcon() {
  return (
    <Svg width={36} height={36} viewBox="0 0 20 20" fill="none">
      <Circle cx="9.375" cy="10.625" r="9.375" fill={colors.primary} />
      <Circle
        cx={PLAY_FACE_CX}
        cy={PLAY_FACE_CY}
        r="8.875"
        fill={PLAY_BTN_FACE}
        stroke={colors.primary}
        strokeWidth={PLAY_BTN_STROKE_W}
      />
      <G
        transform={`translate(${PLAY_FACE_CX} ${PLAY_FACE_CY}) scale(0.75) translate(${-PLAY_FACE_CX} ${-PLAY_FACE_CY})`}
      >
        <Path
          d="M8.125 6.1376V12.6126C8.125 13.1063 8.66875 13.4063 9.0875 13.1376L14.175 9.9001C14.5625 9.65635 14.5625 9.09385 14.175 8.84385L9.0875 5.6126C8.66875 5.34385 8.125 5.64385 8.125 6.1376Z"
          fill={colors.primary}
        />
      </G>
    </Svg>
  );
}

export default function VoiceCloneScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<Nav>();
  const profiles = useProfileStore((s) => s.profiles);
  const stopRecordingRef = useRef<() => Promise<void>>(async () => {});
  const stopRecordingInFlightRef = useRef(false);
  /** History bottom sheet was open when user tapped delete — reopen after confirm/cancel. */
  const reopenHistoryAfterDeleteFlowRef = useRef(false);
  const deleteConfirmDelayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [wizardStep, setWizardStep] = useState<WizardStep>('intro');
  const [sampleLanguage, setSampleLanguage] = useState<SampleLanguage>('tr');

  const [recordingObj, setRecordingObj] = useState<Audio.Recording | null>(null);
  const [recordingUri, setRecordingUri] = useState<string | null>(null);
  const [durationSec, setDurationSec] = useState(0);
  const [liveSec, setLiveSec] = useState(0);

  const [modelId, setModelId] = useState<string | null>(null);
  const [ttsPath, setTtsPath] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);

  const [voiceName, setVoiceName] = useState('');
  const [voiceDescription, setVoiceDescription] = useState('');
  const [gender, setGender] = useState<Gender>('neutral');
  const [age, setAge] = useState<Age>('young');
  const [rightsConfirmed, setRightsConfirmed] = useState(false);

  const [voiceClones, setVoiceClones] = useState<StoredVoiceClone[]>([]);
  const [testLoadingId, setTestLoadingId] = useState<string | null>(null);
  const [historyModalVisible, setHistoryModalVisible] = useState(false);
  const [slotFullModalVisible, setSlotFullModalVisible] = useState(false);
  const [recordingTipsModalVisible, setRecordingTipsModalVisible] = useState(false);
  const [deleteCloneTarget, setDeleteCloneTarget] = useState<StoredVoiceClone | null>(null);

  // Kayıt adımına girince ipuçları + rıza modalını otomatik göster (checkbox yalnızca bu modalda).
  useEffect(() => {
    if (wizardStep !== 'recording') return;
    setRecordingTipsModalVisible(true);
  }, [wizardStep]);

  const soundRef = useRef<Audio.Sound | null>(null);
  const previewSoundRef = useRef<Audio.Sound | null>(null);
  const prevWizardStepRef = useRef<WizardStep | null>(null);
  const wizardSlideX = useRef(new Animated.Value(0)).current;

  const stopPreviewPlayback = useCallback(async () => {
    for (const ref of [soundRef, previewSoundRef] as const) {
      const s = ref.current;
      ref.current = null;
      if (!s) continue;
      try {
        s.setOnPlaybackStatusUpdate(null);
      } catch {
        /* noop */
      }
      try {
        await s.stopAsync();
      } catch {
        /* noop */
      }
      try {
        await s.unloadAsync();
      } catch {
        /* noop */
      }
    }
  }, []);

  useLayoutEffect(() => {
    const prev = prevWizardStepRef.current;
    if (prev === wizardStep) return;
    if (prev === null) {
      prevWizardStepRef.current = wizardStep;
      return;
    }
    const prevIdx = WIZARD_STEP_ORDER.indexOf(prev);
    const nextIdx = WIZARD_STEP_ORDER.indexOf(wizardStep);
    prevWizardStepRef.current = wizardStep;
    if (prevIdx < 0 || nextIdx < 0 || prevIdx === nextIdx) return;

    const w = Dimensions.get('window').width;
    const forward = nextIdx > prevIdx;
    wizardSlideX.setValue(forward ? w : -w);
    requestAnimationFrame(() => {
      Animated.timing(wizardSlideX, {
        toValue: 0,
        duration: WIZARD_SLIDE_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    });
  }, [wizardStep, wizardSlideX]);

  const refreshClones = useCallback(async () => {
    const list = await loadVoiceClonesList();
    setVoiceClones(list);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void refreshClones();
      void useTokenStore.getState().hydrate();
      return () => {
        void stopPreviewPlayback();
      };
    }, [refreshClones, stopPreviewPlayback])
  );

  useEffect(
    () => () => {
      void stopPreviewPlayback();
      if (deleteConfirmDelayTimerRef.current) {
        clearTimeout(deleteConfirmDelayTimerRef.current);
        deleteConfirmDelayTimerRef.current = null;
      }
      reopenHistoryAfterDeleteFlowRef.current = false;
    },
    [stopPreviewPlayback]
  );

  useEffect(() => {
    if (!recordingObj) return;
    const maxMs = VOICE_CLONE_MAX_RECORDING_SECONDS * 1000;
    const id = setInterval(() => {
      void (async () => {
        try {
          const st = await recordingObj.getStatusAsync();
          if (st.isRecording && st.durationMillis != null) {
            const rawMs = Math.max(0, st.durationMillis);
            const rawSec = Math.floor(rawMs / 1000);
            const displaySec = Math.min(VOICE_CLONE_MAX_RECORDING_SECONDS, rawSec);
            setLiveSec(displaySec);
            /** Tam `210` tamamlanınca durur (`durationMillis` tabanı); görülen süre için min ile tavanlı sayaç */
            if (rawMs >= maxMs) {
              await stopRecordingRef.current();
            }
          }
        } catch {
          /* ignore */
        }
      })();
    }, 400);
    return () => clearInterval(id);
  }, [recordingObj]);

  const sampleText = CALIBRATION_BY_LANG[sampleLanguage];

  const writeTtsToCache = async (buf: ArrayBuffer) => writeMp3Cache(buf, CACHE_TTS_FILE);

  const playUri = useCallback(
    async (uri: string, ref: React.MutableRefObject<Audio.Sound | null>) => {
      try {
        await stopPreviewPlayback();
        const { sound } = await Audio.Sound.createAsync({ uri });
        ref.current = sound;
        await Audio.setAudioModeAsync({ allowsRecordingIOS: false, playsInSilentModeIOS: true });
        await sound.playAsync();
        sound.setOnPlaybackStatusUpdate((status) => {
          if (status.isLoaded && status.didJustFinish && ref.current === sound) {
            ref.current = null;
            sound.unloadAsync().catch(() => {});
          }
        });
      } catch {
        Alert.alert(t('storyReader.errorTitle'), t('voiceClone.errorGeneric'));
      }
    },
    [t, stopPreviewPlayback]
  );

  const resetRecordingOnly = () => {
    setRecordingObj(null);
    setRecordingUri(null);
    setDurationSec(0);
    setLiveSec(0);
  };

  const resetForRerecord = () => {
    resetRecordingOnly();
    setModelId(null);
    setTtsPath(null);
  };

  const startRecording = async () => {
    try {
      const perm = await Audio.requestPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(t('storyReader.errorTitle'), t('voiceClone.errorMic'));
        return;
      }
      await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
      const { recording } = await Audio.Recording.createAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
      setRecordingObj(recording);
      setRecordingUri(null);
      setLiveSec(0);
    } catch {
      Alert.alert(t('storyReader.errorTitle'), t('voiceClone.errorGeneric'));
    }
  };

  const stopRecordingAndContinue = async () => {
    if (!recordingObj || stopRecordingInFlightRef.current) return;
    stopRecordingInFlightRef.current = true;
    try {
      const rec = recordingObj;
      const status = await rec.stopAndUnloadAsync();
      const uri = rec.getURI();
      const secs = status.durationMillis != null ? Math.floor(status.durationMillis / 1000) : liveSec;
      setRecordingObj(null);
      setRecordingUri(uri);
      setDurationSec(Math.max(secs, liveSec));
      setLiveSec(0);

      if (Math.max(secs, liveSec) < 10) {
        Alert.alert(t('storyReader.errorTitle'), t('voiceClone.errorRecordingTooShort'));
        setWizardStep('recording');
        resetRecordingOnly();
        return;
      }

      if (!uri) {
        Alert.alert(t('storyReader.errorTitle'), t('voiceClone.errorGeneric'));
        setWizardStep('recording');
        resetRecordingOnly();
        return;
      }

      setWizardStep('processing');
      await runCreateClone(uri);
    } catch {
      Alert.alert(t('storyReader.errorTitle'), t('voiceClone.errorGeneric'));
    } finally {
      stopRecordingInFlightRef.current = false;
    }
  };

  stopRecordingRef.current = stopRecordingAndContinue;

  const runCreateClone = async (uri: string) => {
    if (voiceClones.length >= MAX_VOICE_CLONES_STORED) {
      setSlotFullModalVisible(true);
      setWizardStep('recording');
      return;
    }
    setBusy(true);
    let charged = false;
    let clonePersisted = false;
    try {
      const spent = await useTokenStore.getState().spendTokens(VOICE_CLONE_VENI_COST);
      if (!spent) {
        Alert.alert(t('storyReader.errorTitle'), t('voiceClone.insufficientTokens', { cost: VOICE_CLONE_VENI_COST }));
        setWizardStep('recording');
        return;
      }
      charged = true;

      await setStoryNarrationReferenceAudioUri(uri);
      const cloneId = newLocalVoiceCloneId();
      const entry: StoredVoiceClone = {
        id: cloneId,
        title: t('voiceClone.placeholderTitle'),
        createdAt: Date.now(),
        referenceAudioUri: uri,
        sample_language: sampleLanguage,
      };

      await AsyncStorage.setItem(STORAGE_ACTIVE_CLONE_ID, cloneId);
      setModelId(cloneId);

      const nextAfter = normalizedCloneList([entry, ...voiceClones.filter((x) => x.id !== cloneId)]);
      await persistVoiceClones(nextAfter);
      setVoiceClones(nextAfter);
      clonePersisted = true;

      const calibPlain = stripDirectionMarkersForCloneTts(sampleText);
      const previewLine = previewSampleForLanguage(t, sampleLanguage);
      const refB64 = await fileToBase64(uri);
      const fishRes = await cloneVoiceCreateAndPreview({
        referenceAudioBase64: refB64,
        ...(PREFER_FISH_ASR ? {} : { transcript_text: calibPlain }),
        ...(PREFER_FISH_ASR ? { prefer_fish_asr: true } : {}),
        preview_text: previewLine,
        model_title: entry.title,
      });
      const merged: StoredVoiceClone = { ...entry, fish_reference_id: fishRes.fish_reference_id };
      const nextWithFish = normalizedCloneList([merged, ...voiceClones.filter((x) => x.id !== cloneId)]);
      await persistVoiceClones(nextWithFish);
      setVoiceClones(nextWithFish);

      const buf = base64ToArrayBuffer(fishRes.preview_audio_base64);
      const path = await writeTtsToCache(buf);
      setTtsPath(path);
      setWizardStep('preview');
    } catch (e: unknown) {
      if (charged && !clonePersisted) {
        void useTokenStore.getState().addTokens(VOICE_CLONE_VENI_COST);
      }
      Alert.alert(t('storyReader.errorTitle'), resolveVoiceCloneUserError(t, e));
      if (!clonePersisted) {
        setWizardStep('recording');
        resetRecordingOnly();
      } else {
        setWizardStep('preview');
      }
    } finally {
      setBusy(false);
    }
  };

  const onPreviewPlay = async () => {
    if (!modelId) return;
    setPreviewLoading(true);
    try {
      const activeClone = voiceClones.find((c) => c.id === modelId);
      const refUri =
        recordingUri ?? activeClone?.referenceAudioUri?.trim() ?? null;
      const activeLang: SampleLanguage = activeClone?.sample_language ?? sampleLanguage;
      const emotionLine = previewSampleForLanguage(t, activeLang);
      let buf: ArrayBuffer;

      if (activeClone?.fish_reference_id?.trim()) {
        const r = await cloneVoiceFishPreview({
          fish_reference_id: activeClone.fish_reference_id.trim(),
          text: emotionLine,
        });
        buf = base64ToArrayBuffer(r.preview_audio_base64);
      } else {
        if (!refUri) {
          Alert.alert(t('storyReader.errorTitle'), t('voiceClone.errorReferenceMissing'));
          return;
        }
        const calibPlain = stripDirectionMarkersForCloneTts(sampleText);
        const refB64 = await fileToBase64(refUri);
        const r = await cloneVoiceCreateAndPreview({
          referenceAudioBase64: refB64,
          ...(PREFER_FISH_ASR ? {} : { transcript_text: calibPlain }),
          ...(PREFER_FISH_ASR ? { prefer_fish_asr: true } : {}),
          preview_text: emotionLine,
          model_title: activeClone?.title ?? t('voiceClone.placeholderTitle'),
        });
        buf = base64ToArrayBuffer(r.preview_audio_base64);
        if (activeClone && r.fish_reference_id) {
          const next = voiceClones.map((c) =>
            c.id === modelId ? { ...c, fish_reference_id: r.fish_reference_id } : c,
          );
          await persistVoiceClones(next);
          setVoiceClones(next);
        }
      }

      const path = await writeTtsToCache(buf);
      setTtsPath(path);
      await playUri(path, soundRef);
    } catch (e: unknown) {
      Alert.alert(t('storyReader.errorTitle'), resolveVoiceCloneUserError(t, e));
    } finally {
      setPreviewLoading(false);
    }
  };

  const onTestHistoryVoice = async (cloneId: string) => {
    const clone = voiceClones.find((c) => c.id === cloneId);
    const refUri = clone?.referenceAudioUri?.trim() ?? '';
    if (!clone?.fish_reference_id?.trim() && !refUri) {
      Alert.alert(t('storyReader.errorTitle'), t('voiceClone.errorReferenceMissing'));
      return;
    }
    if (refUri) {
      try {
        const inf = await FileSystem.getInfoAsync(refUri);
        if (!inf.exists) {
          Alert.alert(t('storyReader.errorTitle'), t('voiceClone.errorReferenceMissing'));
          return;
        }
      } catch {
        Alert.alert(t('storyReader.errorTitle'), t('voiceClone.errorReferenceMissing'));
        return;
      }
    }
    setTestLoadingId(cloneId);
    try {
      const lang: SampleLanguage = clone?.sample_language ?? sampleLanguage;
      const emotionLine = previewSampleForLanguage(t, lang);
      let buf: ArrayBuffer;

      if (clone?.fish_reference_id?.trim()) {
        const r = await cloneVoiceFishPreview({
          fish_reference_id: clone.fish_reference_id.trim(),
          text: emotionLine,
        });
        buf = base64ToArrayBuffer(r.preview_audio_base64);
      } else {
        const calibPlain = stripDirectionMarkersForCloneTts(CALIBRATION_BY_LANG[lang]);
        const refB64 = await fileToBase64(refUri);
        const r = await cloneVoiceCreateAndPreview({
          referenceAudioBase64: refB64,
          ...(PREFER_FISH_ASR ? {} : { transcript_text: calibPlain }),
          ...(PREFER_FISH_ASR ? { prefer_fish_asr: true } : {}),
          preview_text: emotionLine,
          model_title: clone?.title ?? t('voiceClone.placeholderTitle'),
        });
        buf = base64ToArrayBuffer(r.preview_audio_base64);
        if (clone && r.fish_reference_id) {
          const next = voiceClones.map((c) =>
            c.id === cloneId ? { ...c, fish_reference_id: r.fish_reference_id, sample_language: c.sample_language ?? lang } : c,
          );
          await persistVoiceClones(next);
          setVoiceClones(next);
        }
      }

      const safe = cloneId.replace(/[^a-zA-Z0-9_-]/g, '_');
      const path = await writeMp3Cache(buf, `clone_hist_${safe}.mp3`);
      await playUri(path, soundRef);
    } catch (e: unknown) {
      Alert.alert(t('storyReader.errorTitle'), resolveVoiceCloneUserError(t, e));
    } finally {
      setTestLoadingId(null);
    }
  };

  const onSelectHistoryClone = async (cloneId: string) => {
    try {
      await AsyncStorage.setItem(STORAGE_ACTIVE_CLONE_ID, cloneId);
      const clone = voiceClones.find((c) => c.id === cloneId);
      await syncStoryReferenceUriFromClone(clone);
      setHistoryModalVisible(false);
    } catch {
      Alert.alert(t('storyReader.errorTitle'), t('voiceClone.errorGeneric'));
    }
  };

  const reopenHistorySheetIfNeeded = useCallback(() => {
    if (reopenHistoryAfterDeleteFlowRef.current) {
      reopenHistoryAfterDeleteFlowRef.current = false;
      setHistoryModalVisible(true);
    }
  }, []);

  const dismissDeleteCloneConfirm = () => {
    if (deleteConfirmDelayTimerRef.current) {
      clearTimeout(deleteConfirmDelayTimerRef.current);
      deleteConfirmDelayTimerRef.current = null;
    }
    setDeleteCloneTarget(null);
    reopenHistorySheetIfNeeded();
  };

  const promptDeleteHistoryClone = (item: StoredVoiceClone) => {
    if (deleteConfirmDelayTimerRef.current) {
      clearTimeout(deleteConfirmDelayTimerRef.current);
      deleteConfirmDelayTimerRef.current = null;
    }
    if (historyModalVisible) {
      reopenHistoryAfterDeleteFlowRef.current = true;
      setHistoryModalVisible(false);
      deleteConfirmDelayTimerRef.current = setTimeout(() => {
        deleteConfirmDelayTimerRef.current = null;
        setDeleteCloneTarget(item);
      }, 280);
      return;
    }
    setDeleteCloneTarget(item);
  };

  const confirmDeleteHistoryClone = () => {
    if (deleteConfirmDelayTimerRef.current) {
      clearTimeout(deleteConfirmDelayTimerRef.current);
      deleteConfirmDelayTimerRef.current = null;
    }
    const item = deleteCloneTarget;
    if (!item) return;
    setDeleteCloneTarget(null);
    setVoiceClones((prev) => {
      const next = prev.filter((c) => c.id !== item.id);
      void persistVoiceClones(next);
      return next;
    });
    reopenHistorySheetIfNeeded();
  };

  const onFinishDetails = async () => {
    if (!modelId) return;
    const name = voiceName.trim();
    if (!name) {
      Alert.alert(t('storyReader.errorTitle'), t('voiceClone.errorNameRequired'));
      return;
    }
    if (!rightsConfirmed) {
      Alert.alert(t('storyReader.errorTitle'), t('voiceClone.errorRightsRequired'));
      return;
    }
    setBusy(true);
    try {
      setVoiceClones((prev) => {
        const next = prev.map((v) =>
          v.id === modelId ? { ...v, title: name, sample_language: sampleLanguage } : v,
        );
        void persistVoiceClones(next);
        return next;
      });
      setWizardStep('done');
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      Alert.alert(t('storyReader.errorTitle'), `${t('voiceClone.errorGeneric')} (${msg})`);
    } finally {
      setBusy(false);
    }
  };

  const goMenu = useCallback(() => {
    navigation.navigate('AccountTab');
  }, [navigation]);

  const goCreateStory = useCallback(() => {
    if (profiles.length === 0) {
      navigation.dispatch(
        CommonActions.navigate({
          name: 'Main',
          params: { screen: 'HomeTab', params: { screen: 'ProfileCreate' } },
        })
      );
      return;
    }
    const p = profiles[0];
    navigation.dispatch(
      CommonActions.navigate({
        name: 'Main',
        params: {
          screen: 'HomeTab',
          params: {
            screen: 'StoryForm',
            params: {
              profileId: p.profile_id,
              profileName: p.child_name,
            },
          },
        },
      })
    );
  }, [navigation, profiles]);

  const closeHistoryModal = useCallback(() => {
    void stopPreviewPlayback();
    setHistoryModalVisible(false);
  }, [stopPreviewPlayback]);

  const handleHeaderBack = () => {
    switch (wizardStep) {
      case 'intro':
        void stopPreviewPlayback();
        navigation.goBack();
        break;
      case 'recording':
        if (!recordingObj) {
          void stopPreviewPlayback();
          setWizardStep('intro');
          break;
        }
        Alert.alert(t('voiceClone.back'), t('voiceClone.errorGeneric'), [
          { text: t('common.cancel'), style: 'cancel' },
          {
            text: t('voiceClone.back'),
            style: 'destructive',
            onPress: () => {
              void recordingObj?.stopAndUnloadAsync().catch(() => {});
              setRecordingObj(null);
              setWizardStep('recording');
              resetRecordingOnly();
            },
          },
        ]);
        break;
      case 'processing':
        break;
      case 'preview':
        void stopPreviewPlayback();
        setWizardStep('recording');
        resetForRerecord();
        break;
      case 'details':
        void stopPreviewPlayback();
        setWizardStep('preview');
        break;
      case 'done':
        void stopPreviewPlayback();
        navigation.goBack();
        break;
      default:
        break;
    }
  };

  const historyModalBody =
    voiceClones.length === 0 ? (
      <Text style={s.historyEmpty}>{t('voiceClone.historyEmpty')}</Text>
    ) : (
      voiceClones.map((item) => (
        <React.Fragment key={item.id}>
          <View style={s.historyRow}>
            <View style={s.historyNameWrap}>
              <Text style={s.historyName} numberOfLines={2}>
                {item.title}
              </Text>
              <View style={s.historyLangBadge}>
                <FlagForLanguage lang={item.sample_language ?? 'tr'} />
              </View>
            </View>
            <View style={s.historyActions}>
              <TouchableOpacity
                style={s.historyPlayHit}
                onPress={() => {
                  void onTestHistoryVoice(item.id);
                }}
                disabled={busy || testLoadingId !== null}
                accessibilityRole="button"
                accessibilityLabel={`${t('voiceClone.historyListenA11y')} (${languageDisplayForA11y(t, item.sample_language ?? 'tr')})`}
                activeOpacity={0.8}
              >
                {testLoadingId === item.id ? (
                  <ActivityIndicator size="small" color="#FEC067" />
                ) : (
                  <HistoryOrangePlayIcon />
                )}
              </TouchableOpacity>
              <NeoBrutalPillButton
                label={t('voiceClone.historySelect')}
                onPress={() => void onSelectHistoryClone(item.id)}
                disabled={busy}
                accessibilityLabel={`${t('voiceClone.historySelectA11y')} (${languageDisplayForA11y(t, item.sample_language ?? 'tr')})`}
                backgroundColor="#83EEA6"
                width={76}
                fontSize={12}
                lineHeight={14}
                minHeight={36}
                paddingVertical={6}
                textStyle={{ fontFamily: 'MontserratAlternates_500Medium' }}
              />
              <TouchableOpacity
                style={s.historyTrashHit}
                onPress={() => promptDeleteHistoryClone(item)}
                disabled={busy || testLoadingId !== null}
                accessibilityRole="button"
                accessibilityLabel={`${t('voiceClone.historyDeleteA11y')} (${languageDisplayForA11y(t, item.sample_language ?? 'tr')})`}
                hitSlop={{ top: 8, bottom: 8, left: 4, right: 8 }}
              >
                <StoryDeleteIcon />
              </TouchableOpacity>
            </View>
          </View>
          <View style={s.historyRowDivider} />
        </React.Fragment>
      ))
    );

  /** Intro uses its own title stack; these steps omit the shared “Ses Klonlama” header title */
  const showHeaderTitle =
    wizardStep !== 'intro' &&
    wizardStep !== 'recording' &&
    wizardStep !== 'processing' &&
    wizardStep !== 'preview' &&
    wizardStep !== 'details' &&
    wizardStep !== 'done';
  const bodyTopPadForHeaderChrome =
    wizardStep === 'recording' ||
    wizardStep === 'processing' ||
    wizardStep === 'preview' ||
    wizardStep === 'details' ||
    wizardStep === 'done';

  return (
    <SafeAreaView style={s.safe} edges={['top', 'bottom']}>
      <TouchableOpacity
        onPress={handleHeaderBack}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel={t('voiceClone.back')}
        style={s.backBtn}
        disabled={wizardStep === 'processing'}
      >
        <ChevronLeft />
      </TouchableOpacity>
      <AnimatedMenuButton onPress={goMenu} style={s.menuBtn} />
      <VeniTokenHeaderButton />

      {wizardStep === 'intro' ? (
        <View style={s.introChrome} pointerEvents="box-none">
          <View style={s.introTitleBlock}>
            <Text style={s.introScreenTitleLibrary} numberOfLines={2}>
              {t('voiceClone.screenTitle')}
            </Text>
          </View>
          <LibrarySourceDivider />
          <View style={s.introHistoryBelowDivider}>
            <NeoBrutalPillButton
              label={t('voiceClone.historyTitle')}
              onPress={() => setHistoryModalVisible(true)}
              accessibilityLabel={t('voiceClone.historyTitle')}
              width={120}
              numberOfLines={2}
              fontSize={12}
              lineHeight={14}
            />
          </View>
        </View>
      ) : null}

      {showHeaderTitle ? (
        <View style={s.headerTitleWrap}>
          <Text style={s.headerTitle}>{t('voiceClone.screenTitle')}</Text>
        </View>
      ) : null}

      <View style={[s.body, bodyTopPadForHeaderChrome && s.bodyHeaderChromePad]}>
        <Animated.View style={[s.wizardSlideHost, { transform: [{ translateX: wizardSlideX }] }]}>
          {wizardStep === 'intro' && (
            <IntroStep
              onStart={() => {
                if (voiceClones.length >= MAX_VOICE_CLONES_STORED) {
                  setSlotFullModalVisible(true);
                  return;
                }
                setWizardStep('recording');
              }}
              language={sampleLanguage}
              onLanguageChange={setSampleLanguage}
              costFootnote={t('voiceClone.cloneCostFootnote', {
                cost: VOICE_CLONE_VENI_COST,
                max: MAX_VOICE_CLONES_STORED,
              })}
            />
          )}
          {wizardStep === 'recording' && (
            <RecordingStep
              isRecording={recordingObj != null}
              liveSeconds={liveSec}
              sampleText={sampleText}
              onStartRecording={() => setRecordingTipsModalVisible(true)}
              onStop={() => void stopRecordingAndContinue()}
              maxRecordingSeconds={VOICE_CLONE_MAX_RECORDING_SECONDS}
            />
          )}
          {wizardStep === 'processing' && <ProcessingStep />}
          {wizardStep === 'preview' && (
            <PreviewStep
              previewSampleText={previewSampleForLanguage(t, sampleLanguage)}
              onPlay={() => void onPreviewPlay()}
              onSave={() => setWizardStep('details')}
              loadingPlay={previewLoading}
            />
          )}
          {wizardStep === 'details' && (
            <DetailsStep
              voiceName={voiceName}
              setVoiceName={setVoiceName}
              voiceDescription={voiceDescription}
              setVoiceDescription={setVoiceDescription}
              gender={gender}
              setGender={setGender}
              age={age}
              setAge={setAge}
              rightsConfirmed={rightsConfirmed}
              setRightsConfirmed={setRightsConfirmed}
              sampleLanguage={sampleLanguage}
              setSampleLanguage={setSampleLanguage}
              onSubmit={() => void onFinishDetails()}
              busy={busy}
            />
          )}
          {wizardStep === 'done' && (
            <DoneStep onCreateStory={goCreateStory} />
          )}
        </Animated.View>
      </View>

      <VoiceCloneRecordingTipsModal
        visible={recordingTipsModalVisible}
        onDismiss={() => setRecordingTipsModalVisible(false)}
        onStartRecording={() => void startRecording()}
      />

      <VoiceCloneSlotFullModal
        visible={slotFullModalVisible}
        onDismiss={() => setSlotFullModalVisible(false)}
        onOpenPreviousClones={() => {
          setSlotFullModalVisible(false);
          setHistoryModalVisible(true);
        }}
      />

      <BottomSheetModal
        visible={historyModalVisible}
        onClose={closeHistoryModal}
        sheetStyle={s.historyModalSheet}
        dragFromHandleOnly
      >
        <View style={s.historyModalHeader}>
          <Text style={s.historyModalTitle} numberOfLines={2}>
            {t('voiceClone.historyTitle')}
          </Text>
          <TouchableOpacity
            onPress={closeHistoryModal}
            style={s.historyModalCloseBtn}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel={t('tokenPurchase.closeA11y')}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <HistoryModalCloseIcon size={18} />
          </TouchableOpacity>
        </View>
        <ScrollView
          style={s.historyScroll}
          scrollEnabled
          showsVerticalScrollIndicator
          keyboardShouldPersistTaps="handled"
          nestedScrollEnabled
          bounces
          alwaysBounceVertical={false}
        >
          <View style={s.historySection}>{historyModalBody}</View>
        </ScrollView>
      </BottomSheetModal>

      <NeoBrutalConfirmModal
        visible={deleteCloneTarget != null}
        title={t('voiceClone.confirmDeleteTitle')}
        message={
          deleteCloneTarget
            ? t('voiceClone.confirmDeleteBody', { name: deleteCloneTarget.title })
            : ''
        }
        confirmLabel={t('voiceClone.confirmDeleteAction')}
        onCancel={dismissDeleteCloneConfirm}
        onConfirm={confirmDeleteHistoryClone}
      />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: VC.bg },
  backBtn: {
    position: 'absolute',
    left: 24,
    top: 87,
    opacity: 0.8,
    zIndex: 10,
  },
  menuBtn: {
    position: 'absolute',
    right: 24,
    top: 80,
    zIndex: 10,
  },
  headerTitleWrap: {
    paddingTop: 100,
    paddingBottom: 8,
    paddingHorizontal: 24,
    alignItems: 'center',
  },
  headerTitle: {
    fontFamily: 'MontserratAlternates_800ExtraBold',
    fontSize: 17,
    color: VC.primary,
    letterSpacing: -0.3,
  },
  body: { flex: 1, paddingTop: 0, overflow: 'hidden' },
  /** Replaces vertical space of removed `headerTitleWrap` on recording / preview */
  bodyHeaderChromePad: { paddingTop: 124 },
  wizardSlideHost: { flex: 1 },
  /** Kütüphane: `container` paddingTop + `LibrarySourceToggle` satırı + `LibrarySourceDivider` */
  introChrome: {
    width: '100%',
    paddingTop: 92,
    zIndex: 11,
  },
  /** Kütüphane `LibrarySourceToggle` `sectionTitle`: 17 / 700Bold — ortada */
  introTitleBlock: {
    paddingHorizontal: 26,
    alignItems: 'center',
  },
  introScreenTitleLibrary: {
    fontFamily: 'MontserratAlternates_700Bold',
    fontSize: 17,
    color: colors.primary,
    letterSpacing: -0.2,
    lineHeight: 24,
    textAlign: 'center',
    alignSelf: 'stretch',
  },
  /** `LibrarySourceDivider` marginBottom sonrası — önceki klonlar (sola) */
  introHistoryBelowDivider: {
    alignItems: 'flex-start',
    paddingHorizontal: 26,
    marginBottom: 20,
  },
  /** Sheet görünümü; backdrop + animasyon BottomSheetModal */
  historyModalSheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: 36,
    borderTopRightRadius: 36,
    padding: 12,
    paddingHorizontal: 28,
    maxHeight: '82%',
  },
  historyModalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: 12,
    marginBottom: 18,
    gap: 8,
  },
  historyModalCloseBtn: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -10,
  },
  /** Önceki klonlar — hafif başlık */
  historyModalTitle: {
    flex: 1,
    fontFamily: 'MontserratAlternates_600SemiBold',
    fontSize: 17,
    lineHeight: 22,
    color: colors.textPrimary,
    paddingRight: 4,
  },
  historyScroll: {
    flexGrow: 0,
    maxHeight: Math.round(Dimensions.get('window').height * 0.58),
  },
  historySection: { paddingBottom: spacing.xs },
  historyEmpty: {
    fontFamily: 'MontserratAlternates_500Medium',
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 22,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.background,
    paddingVertical: 10,
    paddingHorizontal: 0,
  },
  historyRowDivider: {
    height: 1,
    backgroundColor: 'rgba(3,89,77,0.14)',
    alignSelf: 'stretch',
    marginLeft: 0,
    marginRight: 0,
    marginBottom: 8,
  },
  historyNameWrap: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
  },
  historyName: {
    flex: 1,
    minWidth: 0,
    fontFamily: 'MontserratAlternates_500Medium',
    fontSize: 14,
    color: colors.textPrimary,
  },
  historyLangBadge: {
    marginLeft: 6,
    marginBottom: -1,
  },
  historyActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    flexShrink: 0,
  },
  historyPlayHit: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyTrashHit: {
    width: 40,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
