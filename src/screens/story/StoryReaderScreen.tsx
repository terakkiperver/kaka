import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  ActivityIndicator,
  BackHandler,
  LayoutChangeEvent,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  StatusBar as RNStatusBar,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import Slider from '@react-native-community/slider';
import { Audio, AVPlaybackStatus } from 'expo-av';
import type { AVPlaybackSource } from 'expo-av';
import {
  enableStoryReaderBackgroundPlayback,
  releaseStoryReaderBackgroundPlayback,
} from '../../audio/storyReaderAudioSession';
import Svg, { Circle as SvgCircle, ClipPath, Defs, G, Line, Path, Rect } from 'react-native-svg';
import {
  NavigationProp,
  RouteProp,
  useFocusEffect,
  useNavigation,
  useRoute,
} from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ScreenOrientation from 'expo-screen-orientation';
import { useTranslation } from 'react-i18next';
import AnimatedPillLgButton from '../../components/ui/AnimatedPillLgButton';
import FavoriteIcon from '../../components/ui/FavoriteIcon';
import { spacing } from '../../config/designSystem';
import { MotherTrackEngine } from '../../audio/MotherTrackEngine';
import {
  motherTrackFilenamesForPack,
  pickMotherTrackPackForMainPurpose,
} from '../../audio/motherTrackPack';
import { resolveBundledTrack } from '../../audio/motherTrackAssets';
import { playbackSnapshotForMood, type MotherPlaybackSnapshot } from '../../audio/motherTrackProfile';
import {
  GROK_XAI_MOTHER_VOLUME_MULTIPLIER_WHEN_NARRATION,
  isStoryNarrationFishClone,
  isStoryNarrationFromXaiGrok,
} from '../../audio/storyAudioMix';
import { useStoryStore } from '../../store/storyStore';
import { useStoryAutoplayStore } from '../../store/storyAutoplayStore';
import { storiesApi } from '../../lib/supabaseApi';
import { READY_STORIES } from '../../data/readyStories';
import { buildStoryAutoplayQueue } from '../../utils/storyAutoplayQueue';
import {
  isReadyStoryFavorite,
  loadReadyStoryFavorites,
  persistReadyStoryFavorites,
} from '../../utils/readyStoryFavorites';
import { pickAutoplayLullaby } from '../../utils/storyAutoplayLullaby';
import StoryAutoplayToggle from '../../components/story/StoryAutoplayToggle';
import { HomeStackParamList, LibraryStackParamList, MusicCuePlan, SentenceTimeline, StorySceneMood, Story } from '../../types';
import { features } from '../../config/features';
import { useStopAudioOnBlur } from '../../hooks/useStopAudioOnBlur';
import {
  cancelActiveGrokTtsStream,
  ensureGrokTtsStream,
  getActiveGrokTtsStream,
  GROK_STREAM_BYTES_PER_SECOND,
  grokStreamPlayStartSeconds,
  grokStreamPreviewThresholdBytes,
  invokeGenerateAudioLowFallback,
  subscribeGrokTtsStreamProgress,
  type GrokTtsStreamProgress,
} from '../../audio/grokTtsStream';
import { markPhaseEnd } from '../../utils/storyProductionTimings';
import { unwrapStoryJsonPayload } from '../../utils/unwrapStoryJsonPayload';
import { buildSentenceTimeline } from '../../audio/buildSentenceTimeline';
import { getReadyStoryById } from '../../data/readyStories';
import { hydrateReadyStory, isBundledReadyStory } from '../../data/readyStoryAssets';

type Nav = StackNavigationProp<HomeStackParamList>;
type Route = RouteProp<HomeStackParamList, 'StoryReader'>;

const PLAYER_COLORS = {
  bg: '#FAFBF7',
  primary: '#03594D',
  accent: '#FEC067',
  text: '#02574B',
  rail: '#E7E8E6',
};
const MEDIA_POLL_INTERVAL_MS = 4000;
const MEDIA_POLL_MAX_DURATION_MS = 180_000;
const MEDIA_POLL_MAX_ATTEMPTS = Math.ceil(MEDIA_POLL_MAX_DURATION_MS / MEDIA_POLL_INTERVAL_MS);
const MUSIC_BASE_URL = process.env.EXPO_PUBLIC_STORY_MUSIC_BASE_URL ?? '';

function formatTime(totalSeconds: number) {
  const mins = Math.floor(totalSeconds / 60);
  const secs = Math.floor(totalSeconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

/** True when storage narration is longer than the WS preview tier (avoids handoff to a truncated chunk). */
function isSubstantialRemoteNarration(
  s: { audio_url?: string | null; audio_timeline?: unknown[] | null; audio_duration_ms?: number | null },
  previewBufferSeconds: number,
): boolean {
  if (!s.audio_url?.trim() || !s.audio_timeline?.length) return false;
  const durationMs = s.audio_duration_ms ?? 0;
  if (durationMs <= 0) return true;
  return durationMs > previewBufferSeconds * 1000 + 3000;
}

/** When server narration is archived, prefer signed `audio_url` over a stale WS preview file. */
function isRemoteNarrationHandoffReady(
  s: {
    audio_url?: string | null;
    audio_timeline?: unknown[] | null;
    audio_duration_ms?: number | null;
    media_status?: string;
  },
  previewBufferSeconds: number,
  streamActive: boolean,
): boolean {
  if (!s.audio_url?.trim() || !(s.audio_timeline?.length ?? 0)) return false;
  if (!streamActive) return true;
  if (s.media_status === 'ready') return true;
  return isSubstantialRemoteNarration(s, previewBufferSeconds);
}

function AudioGeneratingBanner({ message, style }: { message: string; style?: object }) {
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.38, duration: 750, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 750, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => {
      loop.stop();
    };
  }, [opacity]);

  return (
    <Animated.View style={[styles.audioGeneratingBanner, style, { opacity }]}>
      <Text style={styles.audioGeneratingText}>{message}</Text>
    </Animated.View>
  );
}

function CircleButton({
  label,
  onPress,
  size = 30,
  style,
  textStyle,
}: {
  label: string;
  onPress: () => void;
  size?: number;
  style?: object;
  textStyle?: object;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.85}
      style={[
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: 1,
          borderColor: PLAYER_COLORS.primary,
          backgroundColor: PLAYER_COLORS.accent,
        },
        style,
      ]}
    >
      <Text
        style={[
          {
            color: PLAYER_COLORS.primary,
            fontFamily: 'MontserratAlternates_700Bold',
            fontSize: size * 0.4,
          },
          textStyle,
        ]}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

function NeoCirclePlayerButton({
  size,
  onPress,
  style,
  children,
  bgColor = PLAYER_COLORS.accent,
  accessibilityLabel,
}: {
  size: number;
  onPress: () => void;
  style?: object;
  children: React.ReactNode;
  bgColor?: string;
  accessibilityLabel?: string;
}) {
  const anim = useRef(new Animated.Value(0)).current;
  const translateX = anim.interpolate({ inputRange: [0, 1], outputRange: [0, -2] });
  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [0, 2] });

  const onPressIn = () =>
    Animated.timing(anim, { toValue: 1, duration: 90, useNativeDriver: true }).start();

  const onPressOut = () =>
    Animated.spring(anim, {
      toValue: 0,
      useNativeDriver: true,
      speed: 22,
      bounciness: 9,
    }).start();

  return (
    <TouchableOpacity
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      activeOpacity={1}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={[
        {
          position: 'absolute',
          paddingLeft: 2,
          paddingBottom: 2,
        },
        style,
      ]}
    >
      <View
        style={{
          position: 'absolute',
          top: 2,
          left: 0,
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: PLAYER_COLORS.primary,
        }}
      />
      <Animated.View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: bgColor,
          borderWidth: 1,
          borderColor: PLAYER_COLORS.primary,
          alignItems: 'center',
          justifyContent: 'center',
          transform: [{ translateX }, { translateY }],
        }}
      >
        {children}
      </Animated.View>
    </TouchableOpacity>
  );
}

function ProgressBarSvg({
  currentTime,
  duration,
}: {
  currentTime: number;
  duration: number;
}) {
  const ratio = duration > 0 ? currentTime / duration : 0;
  const clamped = Math.max(0, Math.min(1, ratio));
  const knobX = 5.5 + clamped * (351 - 11);

  return (
    <Svg width={351} height={21} viewBox="0 0 351 21">
      <Line x1="0" y1="14.5" x2="351" y2="14.5" stroke={PLAYER_COLORS.primary} />
      <SvgCircle cx={knobX} cy="15" r="5.5" fill={PLAYER_COLORS.accent} stroke={PLAYER_COLORS.primary} />
    </Svg>
  );
}

function PlayerBarSvg() {
  return (
    <Svg width={351} height={59} viewBox="0 0 351 59">
      <Rect y="5" width="347" height="54" rx="27" fill={PLAYER_COLORS.primary} />
      <Rect x="4.5" y="0.5" width="346" height="53" rx="26.5" fill={PLAYER_COLORS.bg} stroke={PLAYER_COLORS.primary} />
      <SvgCircle cx="244.5" cy="12.5" r="1.5" fill="#03594D" />
      <SvgCircle cx="254.5" cy="12.5" r="1.5" fill="#03594D" />
      <SvgCircle cx="264.5" cy="12.5" r="1.5" fill="#03594D" />
      <SvgCircle cx="234.5" cy="21.5" r="1.5" fill="#03594D" />
      <SvgCircle cx="244.5" cy="21.5" r="1.5" fill="#03594D" />
      <SvgCircle cx="254.5" cy="21.5" r="1.5" fill="#03594D" />
      <SvgCircle cx="264.5" cy="21.5" r="1.5" fill="#03594D" />
      <SvgCircle cx="274.5" cy="21.5" r="1.5" fill="#03594D" />
      <SvgCircle cx="234.5" cy="30.5" r="1.5" fill="#03594D" />
      <SvgCircle cx="244.5" cy="30.5" r="1.5" fill="#03594D" />
      <SvgCircle cx="254.5" cy="30.5" r="1.5" fill="#03594D" />
      <SvgCircle cx="264.5" cy="30.5" r="1.5" fill="#03594D" />
      <SvgCircle cx="274.5" cy="30.5" r="1.5" fill="#03594D" />
      <SvgCircle cx="244.5" cy="39.5" r="1.5" fill="#03594D" />
      <SvgCircle cx="254.5" cy="39.5" r="1.5" fill="#03594D" />
      <SvgCircle cx="264.5" cy="39.5" r="1.5" fill="#03594D" />
    </Svg>
  );
}

function BackChevronIcon() {
  return (
    <Svg width={8} height={14} viewBox="0 0 8 14" fill="none">
      <G clipPath="url(#clip0_465_1077)">
        <Path
          d="M6.08345 13.0667L0.46678 7.46668C0.400114 7.40002 0.353003 7.32779 0.325447 7.25002C0.297447 7.17224 0.283447 7.08891 0.283447 7.00002C0.283447 6.91113 0.297447 6.82779 0.325447 6.75002C0.353003 6.67224 0.400114 6.60002 0.46678 6.53335L6.08345 0.916683C6.239 0.761127 6.43345 0.68335 6.66678 0.68335C6.90011 0.68335 7.10011 0.766683 7.26678 0.93335C7.43345 1.10002 7.51678 1.29446 7.51678 1.51668C7.51678 1.73891 7.43345 1.93335 7.26678 2.10002L2.36678 7.00002L7.26678 11.9C7.42234 12.0556 7.50011 12.2471 7.50011 12.4747C7.50011 12.7027 7.41678 12.9 7.25011 13.0667C7.08345 13.2334 6.889 13.3167 6.66678 13.3167C6.44456 13.3167 6.25011 13.2334 6.08345 13.0667Z"
          fill="#03594D"
        />
      </G>
      <Defs>
        <ClipPath id="clip0_465_1077">
          <Rect width={8} height={14} fill="white" />
        </ClipPath>
      </Defs>
    </Svg>
  );
}

function PrevButtonIcon() {
  return (
    <Svg width={6} height={11} viewBox="0 0 6 11" fill="none">
      <G clipPath="url(#clip0_465_1039_prev)">
        <Path
          d="M1.4376 0.700048L5.6501 4.90005C5.7001 4.95005 5.73543 5.00422 5.7561 5.06255C5.7771 5.12088 5.7876 5.18338 5.7876 5.25005C5.7876 5.31672 5.7771 5.37922 5.7561 5.43755C5.73543 5.49588 5.7001 5.55005 5.6501 5.60005L1.4376 9.81255C1.32093 9.92922 1.1751 9.98755 1.0001 9.98755C0.825098 9.98755 0.675098 9.92505 0.550098 9.80005C0.425098 9.67505 0.362598 9.52922 0.362598 9.36255C0.362598 9.19588 0.425098 9.05005 0.550098 8.92505L4.2251 5.25005L0.550098 1.57505C0.433431 1.45838 0.375098 1.31472 0.375098 1.14405C0.375098 0.973049 0.437598 0.825048 0.562598 0.700048C0.687598 0.575048 0.833431 0.512548 1.0001 0.512548C1.16676 0.512548 1.3126 0.575048 1.4376 0.700048Z"
          fill="#03594D"
        />
      </G>
      <Defs>
        <ClipPath id="clip0_465_1039_prev">
          <Rect width={6} height={10.5} fill="white" transform="matrix(-1 0 0 -1 6 10.5)" />
        </ClipPath>
      </Defs>
    </Svg>
  );
}

function NextButtonIcon() {
  return (
    <Svg width={6} height={11} viewBox="0 0 6 11" fill="none">
      <Path
        d="M4.5624 9.79995L0.349902 5.59995C0.299902 5.54995 0.264569 5.49578 0.243902 5.43745C0.222902 5.37912 0.212402 5.31662 0.212402 5.24995C0.212402 5.18328 0.222902 5.12078 0.243902 5.06245C0.264569 5.00412 0.299902 4.94995 0.349902 4.89995L4.5624 0.687451C4.67907 0.570784 4.8249 0.512451 4.9999 0.512451C5.1749 0.512451 5.3249 0.574951 5.4499 0.699951C5.5749 0.824951 5.6374 0.970784 5.6374 1.13745C5.6374 1.30412 5.5749 1.44995 5.4499 1.57495L1.7749 5.24995L5.4499 8.92495C5.56657 9.04162 5.6249 9.18528 5.6249 9.35595C5.6249 9.52695 5.5624 9.67495 5.4374 9.79995C5.3124 9.92495 5.16657 9.98745 4.9999 9.98745C4.83324 9.98745 4.6874 9.92495 4.5624 9.79995Z"
        fill="#03594D"
      />
    </Svg>
  );
}

function PlayButtonIcon({ opticalNudgeX = 0 }: { opticalNudgeX?: number }) {
  return (
    <Svg width={11} height={13} viewBox="0 0 11 13" fill="none">
      <G transform={`translate(${opticalNudgeX}, 0)`}>
        <Path
          d="M0 1.0014V11.3614C0 12.1514 0.87 12.6314 1.54 12.2014L9.68 7.0214C10.3 6.6314 10.3 5.7314 9.68 5.3314L1.54 0.161405C0.87 -0.268596 0 0.211405 0 1.0014Z"
          fill="#03594D"
        />
      </G>
    </Svg>
  );
}

function PauseButtonIcon() {
  return (
    <Svg width={12} height={14} viewBox="0 0 12 14" fill="none">
      <Path
        d="M2 14C3.1 14 4 13.1 4 12V2C4 0.9 3.1 0 2 0C0.9 0 0 0.9 0 2V12C0 13.1 0.9 14 2 14ZM8 2V12C8 13.1 8.9 14 10 14C11.1 14 12 13.1 12 12V2C12 0.9 11.1 0 10 0C8.9 0 8 0.9 8 2Z"
        fill="#03594D"
      />
    </Svg>
  );
}

/** Background music on (player bar) */
function BgMusicOnGlyph() {
  return (
    <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 3v9.28c-.94-.47-2-.75-3.2-.75-3.08 0-5.6 2.24-5.6 5 0 2.76 2.52 5 5.6 5 3.08 0 5.6-2.24 5.6-5V7h2V3h-4Z"
        fill="#03594D"
      />
      <Path
        d="M16 5v12.5c0 .83-.67 1.5-1.5 1.5S13 18.33 13 17.5V5h3Z"
        fill="#03594D"
        opacity={0.35}
      />
    </Svg>
  );
}

/** Background music muted */
function BgMusicOffGlyph() {
  return (
    <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 3v9.28c-.94-.47-2-.75-3.2-.75-3.08 0-5.6 2.24-5.6 5 0 2.76 2.52 5 5.6 5 3.08 0 5.6-2.24 5.6-5V7h2V3h-4Z"
        fill="#03594D"
        opacity={0.35}
      />
      <Path
        d="M4.5 4.5L19.5 19.5"
        stroke="#03594D"
        strokeWidth={2}
        strokeLinecap="round"
      />
    </Svg>
  );
}

function withMotherMute(snapshot: MotherPlaybackSnapshot, enabled: boolean): MotherPlaybackSnapshot {
  if (enabled) return snapshot;
  return { ...snapshot, master_volume_linear: 0 };
}

export default function StoryReaderScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<Nav>();
  const { params } = useRoute<Route>();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;

  const { fetchStory, toggleFavorite, quotaExceeded, clearError } = useStoryStore();
  const autoplayEnabled = useStoryAutoplayStore((s) => s.enabled);
  const [story, setStory] = useState(() =>
    params.story ? hydrateReadyStory(params.story) : null,
  );
  const [loading, setLoading] = useState(!params.story);
  const [showLandscapePlayer, setShowLandscapePlayer] = useState(false);
  const [coverDecodeFailed, setCoverDecodeFailed] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isAudioReady, setIsAudioReady] = useState(false);
  /** Partial MP3 on disk while WS stream is in flight (before signed `audio_url`). */
  const [streamingPlaybackUri, setStreamingPlaybackUri] = useState<string | null>(null);
  const [streamTtsInputChars, setStreamTtsInputChars] = useState<number | undefined>();
  const [streamPreviewBufferSeconds, setStreamPreviewBufferSeconds] = useState(30);
  /** True once playback uses the full stream cache or signed remote audio (enables sentence sync). */
  const [streamFullPlaybackActive, setStreamFullPlaybackActive] = useState(false);
  /** Preview snapshot ended (~30/45/60s); waiting for archived full MP3 on storage. */
  const [isWaitingForStreamTail, setIsWaitingForStreamTail] = useState(false);
  const isWaitingForStreamTailRef = useRef(false);
  const [isSeeking, setIsSeeking] = useState(false);
  /** Arka plan (mother) stem — `music_cue_plan` varken; kapalıyken snapshot master 0. */
  const [backgroundMusicEnabled, setBackgroundMusicEnabled] = useState(true);
  const [isIntroDelayActive, setIsIntroDelayActive] = useState(false);
  /** Batch TTS fallback invoked — show generating banner instead of WS buffer banner. */
  const [batchAudioFallbackActive, setBatchAudioFallbackActive] = useState(false);
  const soundRef = useRef<Audio.Sound | null>(null);
  const motherEngineRef = useRef<MotherTrackEngine | null>(null);
  const musicStemsLoadedRef = useRef(false);
  const introTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const outroTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const introAlreadyPlayedRef = useRef(false);
  const isSeekingRef = useRef(false);
  const narrationSourceRef = useRef<'stream' | 'remote'>('remote');
  /** Playback position to restore when swapping stream preview → final `audio_url`. */
  const narrationResumeMsRef = useRef(0);
  const narrationResumePlayingRef = useRef(false);
  const autoPlayedStreamRef = useRef(false);
  /** Prevents re-loading narration when media poll only refreshes the signed `audio_url`. */
  const narrationSetupKeyRef = useRef<string | null>(null);
  const isStreamPreviewPlaybackRef = useRef(false);
  const streamingPlaybackUriRef = useRef<string | null>(null);
  const streamPreviewStartedRef = useRef(false);
  /** Latest WS byte count — used to detect stalled streams after `ready`. */
  const streamBytesReceivedRef = useRef(0);
  /** Avoid duplicate WS opens + batch fallback when preview is active but stream handle is gone. */
  const fallbackKickRef = useRef(false);
  /** True after WS full MP3 replaced the tiered preview snapshot on disk. */
  const streamFullCacheReloadedRef = useRef(false);
  const reloadStreamNarrationFromCacheRef = useRef<
    ((uri: string, bytesReceived: number) => Promise<void>) | null
  >(null);
  const imageTimingDoneRef = useRef(false);
  const fullAudioTimingDoneRef = useRef(false);
  /** Bumped on setupAudio effect cleanup so stale status callbacks stop; re-bound on skip path. */
  const narrationPlaybackListenerEpochRef = useRef(0);
  const narrationSetupInFlightRef = useRef(false);

  const noteProductionMediaTimings = useCallback((s: { story_id: string; cover_image_url?: string | null; audio_url?: string | null; audio_skipped?: boolean }) => {
    if (s.cover_image_url?.trim() && !imageTimingDoneRef.current) {
      imageTimingDoneRef.current = true;
      markPhaseEnd(s.story_id, 'image');
    }
    if (!s.audio_skipped && s.audio_url?.trim() && !fullAudioTimingDoneRef.current) {
      fullAudioTimingDoneRef.current = true;
      markPhaseEnd(s.story_id, 'full_audio', { via: 'media_ready' });
    }
  }, []);

  const streamPreviewBufferSecondsRef = useRef(30);

  const applyArchivedNarrationFromServer = useCallback(
    async (targetStoryId: string) => {
      const latest = await fetchStory(targetStoryId);
      if (!latest) return false;
      const streamActive = Boolean(streamingPlaybackUriRef.current);
      if (
        !isRemoteNarrationHandoffReady(
          latest,
          streamPreviewBufferSecondsRef.current,
          streamActive,
        )
      ) {
        return false;
      }
      noteProductionMediaTimings(latest);
      if (soundRef.current) {
        try {
          const prev = await soundRef.current.getStatusAsync();
          if (prev.isLoaded) {
            narrationResumeMsRef.current = prev.positionMillis ?? 0;
            narrationResumePlayingRef.current =
              Boolean(prev.isPlaying) ||
              isWaitingForStreamTailRef.current ||
              narrationResumePlayingRef.current;
          }
        } catch {
          // no-op
        }
      }
      const normalized = unwrapStoryJsonPayload(latest);
      setStory((prev) =>
        prev && prev.story_id === targetStoryId ? { ...prev, ...normalized } : normalized,
      );
      setIsWaitingForStreamTail(false);
      streamingPlaybackUriRef.current = null;
      setStreamingPlaybackUri(null);
      setStreamFullPlaybackActive(true);
      return true;
    },
    [fetchStory, noteProductionMediaTimings],
  );
  const storyRef = useRef(story);
  storyRef.current = story;
  const storyAudioUrlRef = useRef<string | null | undefined>(story?.audio_url);
  storyAudioUrlRef.current = story?.audio_url;

  useEffect(() => {
    autoPlayedStreamRef.current = false;
    streamPreviewStartedRef.current = false;
    streamBytesReceivedRef.current = 0;
    fallbackKickRef.current = false;
    streamFullCacheReloadedRef.current = false;
    imageTimingDoneRef.current = false;
    fullAudioTimingDoneRef.current = false;
    narrationSetupKeyRef.current = null;
    setStreamTtsInputChars(undefined);
    setStreamPreviewBufferSeconds(30);
    setStreamFullPlaybackActive(false);
    setIsWaitingForStreamTail(false);
    setBatchAudioFallbackActive(false);
  }, [story?.story_id]);

  const narrationSetupKey = useMemo(() => {
    if (!story?.story_id) return null;
    const streamActive = Boolean(streamingPlaybackUri);
    if (
      story.audio_url &&
      isRemoteNarrationHandoffReady(story, streamPreviewBufferSeconds, streamActive)
    ) {
      return `${story.story_id}:remote`;
    }
    if (streamingPlaybackUri) return `${story.story_id}:stream`;
    if (story.audio_url) return `${story.story_id}:remote`;
    return null;
  }, [story, streamingPlaybackUri, streamPreviewBufferSeconds]);

  const isNarrationFinalized = Boolean(story?.audio_url && !streamingPlaybackUri);
  const narrationTextSyncEnabled = isNarrationFinalized || streamFullPlaybackActive;
  const isStreamPreviewEligible = streamTtsInputChars != null;
  const isStreamPreviewPlayback = Boolean(streamingPlaybackUri) && !streamFullPlaybackActive;
  const isNarrationSeekEnabled = isNarrationFinalized || streamFullPlaybackActive;

  useEffect(() => {
    streamingPlaybackUriRef.current = streamingPlaybackUri;
    isStreamPreviewPlaybackRef.current = isStreamPreviewPlayback;
    streamPreviewBufferSecondsRef.current = streamPreviewBufferSeconds;
  }, [streamingPlaybackUri, isStreamPreviewPlayback, streamPreviewBufferSeconds]);

  useEffect(() => {
    if (streamingPlaybackUri) return;
    if (story?.audio_url?.trim() && (story.audio_timeline?.length ?? 0) > 0) {
      setStreamFullPlaybackActive(true);
    }
  }, [story?.story_id, story?.audio_url, story?.audio_timeline, streamingPlaybackUri]);

  useEffect(() => {
    isWaitingForStreamTailRef.current = isWaitingForStreamTail;
  }, [isWaitingForStreamTail]);

  useEffect(() => {
    if (isLandscape) {
      RNStatusBar.setHidden(true, 'fade');
      return;
    }

    RNStatusBar.setHidden(false, 'fade');
    RNStatusBar.setBarStyle('dark-content', true);
    if (Platform.OS === 'android') {
      RNStatusBar.setBackgroundColor('#FAFBF7', true);
      RNStatusBar.setTranslucent(false);
    }
  }, [isLandscape]);

  useFocusEffect(
    useCallback(() => {
      ScreenOrientation.unlockAsync().catch(() => {});
      return () => {
        RNStatusBar.setHidden(false, 'fade');
        ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
      };
    }, [])
  );

  const scrollViewRef = useRef<ScrollView>(null);
  const sentenceYPositions = useRef<Map<number, number>>(new Map());

  const displayStory = useMemo(
    () => (story ? unwrapStoryJsonPayload(story) : null),
    [story],
  );

  const timeline: SentenceTimeline[] | null = useMemo(() => {
    if (!narrationTextSyncEnabled) return null;
    const server = displayStory?.audio_timeline;
    if (server && server.length > 0) return server;
    const text = displayStory?.story_text?.trim();
    const durMs =
      displayStory?.audio_duration_ms ??
      (duration > 0 ? Math.round(duration * 1000) : 0);
    if (!text || durMs <= 0 || !isAudioReady) return null;
    const estimated = buildSentenceTimeline(text, durMs);
    return estimated.length > 0 ? estimated : null;
  }, [displayStory, duration, isAudioReady, narrationTextSyncEnabled]);

  const musicCuePlan: MusicCuePlan | null = story?.music_cue_plan ?? null;

  const activeSentenceIndex = useMemo(() => {
    if (!narrationTextSyncEnabled || !timeline || timeline.length === 0 || !isAudioReady) {
      return -1;
    }
    const ms = currentTime * 1000;
    for (let i = timeline.length - 1; i >= 0; i--) {
      if (ms >= timeline[i].startMs) return i;
    }
    return 0;
  }, [timeline, currentTime, isAudioReady, narrationTextSyncEnabled]);

  const activeCue = useMemo(() => {
    if (!musicCuePlan?.scenes?.length) return null;
    const currentMs = Math.floor(currentTime * 1000);
    return (
      musicCuePlan.scenes.find((scene) => currentMs >= scene.start_ms && currentMs < scene.end_ms) ??
      musicCuePlan.scenes[musicCuePlan.scenes.length - 1]
    );
  }, [musicCuePlan, currentTime]);

  const activeSentenceText = useMemo(() => {
    if (!timeline || activeSentenceIndex < 0) return '';
    return timeline[activeSentenceIndex]?.text ?? '';
  }, [timeline, activeSentenceIndex]);

  const sentenceLooksLikeDialog = useMemo(
    () =>
      activeSentenceText.includes('"') ||
      activeSentenceText.includes('“') ||
      activeSentenceText.includes('”') ||
      activeSentenceText.includes('«') ||
      activeSentenceText.includes('»'),
    [activeSentenceText],
  );

  const dialogueLineForCalm = useMemo(() => {
    if (activeCue?.mood !== 'calm') return false;
    const density =
      activeCue?.dialog_density === 'high' || activeCue?.dialog_density === 'medium';
    return density || sentenceLooksLikeDialog;
  }, [
    activeCue?.dialog_density,
    activeCue?.mood,
    sentenceLooksLikeDialog,
  ]);

  const activeMotherSnapshot = useMemo(() => {
    if (!musicCuePlan?.scenes?.length || !activeCue) return null;
    return playbackSnapshotForMood({
      mood: activeCue.mood as StorySceneMood,
      dialogueLineActive: dialogueLineForCalm,
    });
  }, [musicCuePlan, activeCue, dialogueLineForCalm]);

  const motherSnapshotForEngine = useMemo(() => {
    if (!activeMotherSnapshot) return null;
    let s = withMotherMute(activeMotherSnapshot, backgroundMusicEnabled);
    if (
      story &&
      backgroundMusicEnabled &&
      isStoryNarrationFromXaiGrok(story) &&
      s.master_volume_linear > 0
    ) {
      s = {
        ...s,
        master_volume_linear: Math.max(
          0,
          Math.min(1, s.master_volume_linear * GROK_XAI_MOTHER_VOLUME_MULTIPLIER_WHEN_NARRATION),
        ),
      };
    }
    return s;
  }, [activeMotherSnapshot, backgroundMusicEnabled, story]);

  const prevActiveRef = useRef(-1);
  useEffect(() => {
    if (!narrationTextSyncEnabled || activeSentenceIndex < 0 || activeSentenceIndex === prevActiveRef.current) {
      return;
    }
    prevActiveRef.current = activeSentenceIndex;
    const y = sentenceYPositions.current.get(activeSentenceIndex);
    if (y != null && scrollViewRef.current) {
      scrollViewRef.current.scrollTo({ y: Math.max(0, y - 40), animated: true });
    }
  }, [activeSentenceIndex, narrationTextSyncEnabled]);

  const onSentenceLayout = useCallback((index: number, e: LayoutChangeEvent) => {
    sentenceYPositions.current.set(index, e.nativeEvent.layout.y);
  }, []);

  useEffect(() => {
    isSeekingRef.current = isSeeking;
  }, [isSeeking]);

  useEffect(() => {
    if (params.storyId === 'quota') return;
    if (params.story) {
      const hydrated = hydrateReadyStory(params.story);
      if (isBundledReadyStory(hydrated.story_id)) {
        void loadReadyStoryFavorites().then((favs) => {
          const isFav = isReadyStoryFavorite(hydrated.story_id, hydrated, favs);
          setStory({ ...hydrated, is_favorite: isFav });
        });
      } else {
        setStory(hydrated);
        // #region agent log
        if (__DEV__) console.log('[DBG-73127b]', JSON.stringify({runId:'post-fix',hypothesisId:'H1-H3-H7',location:'storyFromParams',storyId:hydrated.story_id,audio_url:!!hydrated.audio_url,audio_skipped:hydrated.audio_skipped,media_status:hydrated.media_status,audio_duration_ms:hydrated.audio_duration_ms,grokWs:features.grokTtsWebSocketEnabled}));
        // #endregion
      }
      setLoading(false);
      return;
    }
    if (isBundledReadyStory(params.storyId)) {
      const ready = getReadyStoryById(params.storyId);
      if (ready) {
        noteProductionMediaTimings(ready);
        void loadReadyStoryFavorites().then((favs) => {
          const isFav = isReadyStoryFavorite(ready.story_id, ready, favs);
          setStory({ ...ready, is_favorite: isFav });
        });
      }
      setLoading(false);
      return;
    }
    if (!params.story) {
      setLoading(true);
      fetchStory(params.storyId).then((s) => {
        if (s) noteProductionMediaTimings(s);
        setStory(s);
        setLoading(false);
      });
    }
  }, [params.storyId, params.story, fetchStory, noteProductionMediaTimings]);

  useEffect(() => {
    if (story) noteProductionMediaTimings(story);
  }, [story, noteProductionMediaTimings]);

  useEffect(() => {
    if (params.storyId === 'quota' || !story?.story_id) return;
    if (isBundledReadyStory(story.story_id)) return;
    if (
      story.cover_image_url &&
      story.audio_url &&
      story.audio_timeline &&
      !streamingPlaybackUriRef.current &&
      isSubstantialRemoteNarration(story, streamPreviewBufferSecondsRef.current)
    ) {
      return;
    }

    let stopped = false;
    let attempts = 0;
    const startedAt = Date.now();

    const hasTimedOut = () =>
      attempts >= MEDIA_POLL_MAX_ATTEMPTS || Date.now() - startedAt >= MEDIA_POLL_MAX_DURATION_MS;

    const interval = setInterval(() => {
      if (hasTimedOut()) {
        stopped = true;
        clearInterval(interval);
        if (
          !fallbackKickRef.current &&
          !storyAudioUrlRef.current?.trim() &&
          !streamingPlaybackUriRef.current
        ) {
          fallbackKickRef.current = true;
          setBatchAudioFallbackActive(true);
          // #region agent log
          if (__DEV__) console.log('[DBG-73127b]', JSON.stringify({runId:'post-fix',hypothesisId:'H8',location:'pollTimeoutFallback',storyId:story.story_id,attempts}));
          // #endregion
          void invokeGenerateAudioLowFallback(story.story_id);
        }
        return;
      }
      attempts += 1;
      fetchStory(story.story_id).then((latest) => {
        if (stopped || !latest) return;
        noteProductionMediaTimings(latest);
        const remoteNarrationReady = isRemoteNarrationHandoffReady(
          latest,
          streamPreviewBufferSecondsRef.current,
          Boolean(streamingPlaybackUriRef.current),
        );
        if (remoteNarrationReady && streamingPlaybackUriRef.current) {
          void applyArchivedNarrationFromServer(story.story_id);
          return;
        }
        setStory((prev) => {
          if (!prev) return latest;
          return {
            ...prev,
            ...latest,
            // Keep stable signed URL during playback so setupAudio does not reload every poll.
            audio_url: streamingPlaybackUriRef.current
              ? prev.audio_url
              : prev.audio_url && latest.audio_url
                ? prev.audio_url
                : latest.audio_url,
          };
        });
      });
    }, MEDIA_POLL_INTERVAL_MS);

    return () => {
      stopped = true;
      clearInterval(interval);
    };
  }, [
    params.storyId,
    story?.story_id,
    story?.cover_image_url,
    story?.audio_url,
    story?.audio_timeline,
    fetchStory,
    noteProductionMediaTimings,
    applyArchivedNarrationFromServer,
  ]);

  /** WS stalled or never became playable — kick batch fallback. */
  useEffect(() => {
    if (!features.grokTtsWebSocketEnabled) return;
    if (!story?.story_id || story.audio_skipped) return;
    if (streamingPlaybackUri || story.audio_url?.trim()) return;

    const storyId = story.story_id;
    const kickFallback = (reason: string, delayMs: number) =>
      setTimeout(() => {
        if (streamingPlaybackUriRef.current || storyAudioUrlRef.current?.trim() || fallbackKickRef.current) {
          return;
        }
        fallbackKickRef.current = true;
        setBatchAudioFallbackActive(true);
        // #region agent log
        if (__DEV__) console.log('[DBG-73127b]', JSON.stringify({runId:'post-fix',hypothesisId:'H3-H8',location:'previewStallTimeout',storyId,reason,bytesReceived:streamBytesReceivedRef.current,streamTtsInputChars,delayMs}));
        // #endregion
        void invokeGenerateAudioLowFallback(storyId).then((res) => {
          if (__DEV__) console.log('[DBG-73127b]', JSON.stringify({runId:'post-fix',hypothesisId:'H8',location:'batchFallbackResult',storyId,ok:res.ok,error:res.error}));
        });
      }, delayMs);

    // #region agent log
    if (__DEV__) console.log('[DBG-73127b]', JSON.stringify({runId:'post-fix',hypothesisId:'H8',location:'stallEffect:scheduled',storyId,streamTtsInputChars}));
    // #endregion
    const timers =
      streamTtsInputChars == null
        ? [kickFallback('ws_never_ready', 8_000)]
        : [
            kickFallback('no_bytes_after_ready', 8_000),
            kickFallback('preview_never_started', 30_000),
          ];

    return () => {
      timers.forEach(clearTimeout);
    };
  }, [
    story?.story_id,
    story?.audio_skipped,
    story?.audio_url,
    streamingPlaybackUri,
    streamTtsInputChars,
  ]);

  /** Reader opened without narration — kick batch TTS in parallel with WS (WS often stalls). */
  useEffect(() => {
    if (!features.grokTtsWebSocketEnabled) return;
    if (!story?.story_id || story.audio_skipped) return;
    if (isBundledReadyStory(story.story_id)) return;
    if (story.audio_url?.trim() || streamingPlaybackUri) return;
    if (isStoryNarrationFishClone(story)) return;

    const storyId = story.story_id;
    const timer = setTimeout(() => {
      if (fallbackKickRef.current || storyAudioUrlRef.current?.trim() || streamingPlaybackUriRef.current) {
        return;
      }
      fallbackKickRef.current = true;
      setBatchAudioFallbackActive(true);
      // #region agent log
      if (__DEV__) console.log('[DBG-73127b]', JSON.stringify({runId:'post-fix',hypothesisId:'H8',location:'readerWatchdog:kick',storyId}));
      // #endregion
      void invokeGenerateAudioLowFallback(storyId).then((res) => {
        if (__DEV__) console.log('[DBG-73127b]', JSON.stringify({runId:'post-fix',hypothesisId:'H8',location:'batchFallbackResult',storyId,reason:'reader_watchdog',ok:res.ok,error:res.error}));
      });
    }, 4_000);

    return () => clearTimeout(timer);
  }, [
    story?.story_id,
    story?.audio_skipped,
    story?.audio_url,
    streamingPlaybackUri,
  ]);

  // WebSocket TTS: attach to in-flight stream, flush partial MP3 for early play, then
  // swap to signed `audio_url` after archive.
  useEffect(() => {
    if (!features.grokTtsWebSocketEnabled) return;
    if (params.storyId === 'quota' || !story?.story_id) return;
    if (isBundledReadyStory(story.story_id)) return;
    if (story.audio_skipped) return;
    if (isSubstantialRemoteNarration(story, streamPreviewBufferSecondsRef.current)) return;
    if (isStoryNarrationFishClone(story)) return;

    let cancelled = false;
    const storyId = story.story_id;

    const onStreamProgress = (p: GrokTtsStreamProgress) => {
      if (cancelled) return;
      if (p.bytesReceived != null) {
        streamBytesReceivedRef.current = p.bytesReceived;
      }
      if (p.ttsInputChars != null) {
        setStreamTtsInputChars(p.ttsInputChars);
        setStreamPreviewBufferSeconds(grokStreamPlayStartSeconds(p.ttsInputChars));
      }
      if (p.playStartBufferSeconds != null) {
        setStreamPreviewBufferSeconds(p.playStartBufferSeconds);
      } else if (p.previewBufferSeconds != null) {
        setStreamPreviewBufferSeconds(
          Math.min(p.previewBufferSeconds, grokStreamPlayStartSeconds(p.ttsInputChars)),
        );
      }
      if (p.canPlay && p.cachedFileUri && p.previewEligible && !streamPreviewStartedRef.current) {
        streamPreviewStartedRef.current = true;
        streamingPlaybackUriRef.current = p.cachedFileUri;
        setStreamingPlaybackUri(p.cachedFileUri);
        // #region agent log
        if (__DEV__) console.log('[DBG-73127b]', JSON.stringify({runId:'post-fix',hypothesisId:'H3',location:'onStreamProgress',storyId,bytesReceived:p.bytesReceived,previewEligible:p.previewEligible}));
        // #endregion
      }
      if (
        p.fullStreamCached &&
        p.cachedFileUri &&
        streamingPlaybackUriRef.current &&
        !streamFullCacheReloadedRef.current
      ) {
        narrationResumePlayingRef.current = true;
        setIsWaitingForStreamTail(false);
        void reloadStreamNarrationFromCacheRef.current?.(p.cachedFileUri, p.bytesReceived);
      }
    };

    const unsubProgress = subscribeGrokTtsStreamProgress(storyId, onStreamProgress);

    const kickBatchFallback = (reason: string) => {
      if (fallbackKickRef.current) return;
      fallbackKickRef.current = true;
      setBatchAudioFallbackActive(true);
      void invokeGenerateAudioLowFallback(storyId).then((res) => {
        if (__DEV__) console.log('[DBG-73127b]', JSON.stringify({runId:'post-fix',hypothesisId:'H8',location:'batchFallbackResult',storyId,reason,ok:res.ok,error:res.error}));
      });
    };

    const existing = getActiveGrokTtsStream(storyId);
    // #region agent log
    if (__DEV__) console.log('[DBG-73127b]', JSON.stringify({runId:'post-fix',hypothesisId:'H3-H9',location:'wsEffect:start',storyId,hasExisting:!!existing,streamPreviewStarted:streamPreviewStartedRef.current}));
    // #endregion
    if (!existing && streamPreviewStartedRef.current) {
      kickBatchFallback('preview_active_without_stream_handle');
      return () => {
        cancelled = true;
        unsubProgress();
      };
    }

    const handle =
      existing ?? ensureGrokTtsStream({ storyId, onProgress: onStreamProgress });

    handle.result
      .then(async (streamResult) => {
        if (params.storyId !== storyId) return;
        const previewThreshold =
          grokStreamPreviewThresholdBytes(streamTtsInputChars) ?? 480_000;
        if (
          streamResult.cachedFileUri &&
          streamResult.bytesTotal > previewThreshold &&
          !streamFullCacheReloadedRef.current
        ) {
          streamingPlaybackUriRef.current = streamResult.cachedFileUri;
          setStreamingPlaybackUri(streamResult.cachedFileUri);
          narrationResumePlayingRef.current = true;
          await reloadStreamNarrationFromCacheRef.current?.(
            streamResult.cachedFileUri,
            streamResult.bytesTotal,
          );
        }
        const applied = await applyArchivedNarrationFromServer(storyId);
        if (!applied && !fallbackKickRef.current && !streamResult.audioPath?.trim()) {
          kickBatchFallback('server_archive_pending_after_local_stream');
        }
      })
      .catch((err: { code?: string; message?: string }) => {
        if (params.storyId !== storyId) return;
        if (__DEV__) console.warn('[StoryReader] WS stream failed, invoking fallback', err);
        kickBatchFallback('stream_result_rejected');
      });

    return () => {
      cancelled = true;
      unsubProgress();
      // Do not clear streamingPlaybackUri here — poll updates to audio_timeline used to
      // re-run this effect and wipe preview playback before archive.
    };
  }, [
    params.storyId,
    story?.story_id,
    story?.audio_skipped,
    story?.story_text_fish_tts,
    story?.audio_url,
    story?.audio_timeline,
    applyArchivedNarrationFromServer,
  ]);

  /** Recover full narration if preview ended but stream handoff was dropped (effect cleanup race). */
  useEffect(() => {
    if (!features.grokTtsWebSocketEnabled) return;
    if (!isWaitingForStreamTail || !story?.story_id) return;
    if (isBundledReadyStory(story.story_id)) return;

    const targetId = story.story_id;
    let stopped = false;
    let polls = 0;

    const tryApply = async () => {
      if (stopped) return;
      polls += 1;
      const ok = await applyArchivedNarrationFromServer(targetId);
      if (!ok && polls >= 3 && !fallbackKickRef.current) {
        fallbackKickRef.current = true;
        void invokeGenerateAudioLowFallback(targetId).catch(() => {});
      }
    };

    void tryApply();
    const interval = setInterval(() => {
      void tryApply();
    }, 2500);
    return () => {
      stopped = true;
      clearInterval(interval);
    };
  }, [isWaitingForStreamTail, story?.story_id, applyArchivedNarrationFromServer]);

  useEffect(() => {
    setCoverDecodeFailed(false);
  }, [story?.story_id, story?.cover_image_url]);

  const handleFavorite = async () => {
    if (!story) return;
    if (isBundledReadyStory(story.story_id)) {
      const favs = await loadReadyStoryFavorites();
      const nextFav = !isReadyStoryFavorite(story.story_id, story, favs);
      const next = new Set(favs);
      if (nextFav) next.add(story.story_id);
      else next.delete(story.story_id);
      await persistReadyStoryFavorites(next);
      setStory((s) => (s ? { ...s, is_favorite: nextFav } : s));
      return;
    }
    const fav = await toggleFavorite(story.story_id);
    if (fav === null) return;
    setStory((s) => (s ? { ...s, is_favorite: fav } : s));
  };

  const onSeek = async (next: number) => {
    if (!isNarrationSeekEnabled) return;
    if (introTimerRef.current) {
      clearTimeout(introTimerRef.current);
      introTimerRef.current = null;
      setIsIntroDelayActive(false);
    }
    setCurrentTime(next);
    if (!soundRef.current) return;
    try {
      await soundRef.current.setPositionAsync(Math.max(0, Math.floor(next * 1000)));
    } catch {
      // no-op
    }
  };
  const jumpBy = (delta: number) => {
    if (!isNarrationSeekEnabled) return;
    const next = Math.min(duration || 0, Math.max(0, currentTime + delta));
    onSeek(next).catch(() => {});
  };

  const resolveMotherTracks = useCallback((): { fullSource: AVPlaybackSource; minimalSource: AVPlaybackSource } | null => {
    let fullFile = musicCuePlan?.full_file;
    let minimalFile = musicCuePlan?.minimal_file;
    if (!fullFile || !minimalFile) {
      const pack = pickMotherTrackPackForMainPurpose(story?.preference_snapshot?.main_purpose);
      const names = motherTrackFilenamesForPack(pack);
      fullFile = names.full_file;
      minimalFile = names.minimal_file;
    }

    const bundledFull = resolveBundledTrack(fullFile);
    const bundledMinimal = resolveBundledTrack(minimalFile);
    if (bundledFull && bundledMinimal) {
      return { fullSource: bundledFull, minimalSource: bundledMinimal };
    }

    const base = MUSIC_BASE_URL.trim();
    if (!base) return null;
    const root = base.replace(/\/+$/, '');
    return {
      fullSource: { uri: `${root}/${fullFile}` },
      minimalSource: { uri: `${root}/${minimalFile}` },
    };
  }, [musicCuePlan, story?.preference_snapshot?.main_purpose]);

  const ensureMotherTracksLoaded = useCallback(async (): Promise<boolean> => {
    if (musicStemsLoadedRef.current && motherEngineRef.current) return true;
    const tracks = resolveMotherTracks();
    if (!tracks) return false;
    if (!motherEngineRef.current) motherEngineRef.current = new MotherTrackEngine();
    const ok = await motherEngineRef.current.loadTracks(tracks);
    musicStemsLoadedRef.current = ok;
    return ok;
  }, [resolveMotherTracks]);

  /** Start background stems in sync with narration (no intro lead-in delay). */
  const startMotherTracksWithNarration = useCallback(async (): Promise<boolean> => {
    const stemsOk = await ensureMotherTracksLoaded();
    if (!stemsOk || !motherEngineRef.current) return false;
    introAlreadyPlayedRef.current = true;
    setIsIntroDelayActive(false);
    if (introTimerRef.current) {
      clearTimeout(introTimerRef.current);
      introTimerRef.current = null;
    }
    const snap =
      motherSnapshotForEngine ??
      playbackSnapshotForMood({ mood: 'opening', dialogueLineActive: false });
    await motherEngineRef.current.applySnapshot(
      withMotherMute(snap, backgroundMusicEnabled),
    );
    await motherEngineRef.current.resume();
    return true;
  }, [
    ensureMotherTracksLoaded,
    motherSnapshotForEngine,
    backgroundMusicEnabled,
    musicCuePlan?.scenes?.length,
    story?.preference_snapshot?.main_purpose,
  ]);

  const stopAndUnloadMusic = useCallback(async () => {
    if (introTimerRef.current) {
      clearTimeout(introTimerRef.current);
      introTimerRef.current = null;
    }
    if (outroTimerRef.current) {
      clearTimeout(outroTimerRef.current);
      outroTimerRef.current = null;
    }
    setIsIntroDelayActive(false);
    musicStemsLoadedRef.current = false;
    if (motherEngineRef.current) {
      await motherEngineRef.current.dispose().catch(() => {});
      motherEngineRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!motherSnapshotForEngine) return;
    if (!musicStemsLoadedRef.current || !motherEngineRef.current) return;
    void motherEngineRef.current.applySnapshot(motherSnapshotForEngine);
  }, [motherSnapshotForEngine]);

  const stopStoryPlayback = useCallback(async () => {
    await stopAndUnloadMusic();
    const s = soundRef.current;
    soundRef.current = null;
    if (!s) {
      setIsPlaying(false);
      setIsAudioReady(false);
      return;
    }
    try {
      await s.stopAsync();
    } catch {
      /* already stopped / unloaded */
    }
    try {
      await s.unloadAsync();
    } catch {
      /* no-op */
    }
    setIsPlaying(false);
    setIsAudioReady(false);
    introAlreadyPlayedRef.current = false;
    await releaseStoryReaderBackgroundPlayback();
  }, [stopAndUnloadMusic]);

  const stopReaderAudioOnLeave = useCallback(async () => {
    const sid = story?.story_id ?? params.storyId;
    if (sid && sid !== 'quota') cancelActiveGrokTtsStream(sid);
    await stopStoryPlayback();
  }, [story?.story_id, params.storyId, stopStoryPlayback]);

  useStopAudioOnBlur(() => {
    // #region agent log
    fetch('http://127.0.0.1:7615/ingest/afc1d6ae-103a-4e1d-b040-a0ff00959ed5', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Debug-Session-Id': 'de0e91' },
      body: JSON.stringify({
        sessionId: 'de0e91',
        location: 'StoryReaderScreen.tsx:stopReaderAudioOnLeave',
        message: 'reader blur stop',
        data: { storyId: story?.story_id ?? params.storyId },
        timestamp: Date.now(),
        hypothesisId: 'H1',
        runId: 'blur-stop',
      }),
    }).catch(() => {});
    // #endregion
    void stopReaderAudioOnLeave();
  });

  const handleBackToLibrary = useCallback(() => {
    void (async () => {
      useStoryAutoplayStore.getState().clearSession();
      await stopStoryPlayback();
      const tabNav = navigation.getParent?.() as { navigate?: (name: string, params?: object) => void } | undefined;
      if (tabNav?.navigate) {
        tabNav.navigate('LibraryTab', { screen: 'Library' });
        return;
      }
      const names = (navigation.getState?.()?.routeNames ?? []) as string[];
      if (names.includes('Library')) {
        (navigation as NavigationProp<LibraryStackParamList>).navigate('Library');
      }
    })();
  }, [navigation, stopStoryPlayback]);

  /** Replace the reader with the next autoplay story (fresh mount → auto-plays). */
  const navigateToAutoplayStory = useCallback(
    (nextId: string) => {
      const ready = READY_STORIES.find((s) => s.story_id === nextId);
      navigation.replace('StoryReader', {
        storyId: nextId,
        story: ready ? hydrateReadyStory(ready) : undefined,
      });
    },
    [navigation],
  );

  /** Autoplay session finished its 5 stories: hop to Sounds and play a lullaby. */
  const navigateToLullabyEnd = useCallback(async () => {
    const lullabyId = await pickAutoplayLullaby();
    const rootNav = navigation.getParent?.()?.getParent?.() ?? navigation.getParent?.() ?? navigation;
    (rootNav as NavigationProp<Record<string, object | undefined>>).navigate('Sounds', {
      autoplayLullabyId: lullabyId ?? undefined,
    });
  }, [navigation]);

  const handleNarrationFinished = useCallback(() => {
    setIsPlaying(false);
    const tailMs = musicCuePlan?.outro?.music_tail_ms ?? 4500;
    const fadeMs = musicCuePlan?.outro?.fade_out_ms ?? 3000;
    const autoplay = useStoryAutoplayStore.getState();
    const canAdvance =
      autoplay.enabled &&
      autoplay.session != null &&
      !isStreamPreviewPlaybackRef.current &&
      Boolean(storyAudioUrlRef.current);
    if (outroTimerRef.current) clearTimeout(outroTimerRef.current);
    outroTimerRef.current = setTimeout(() => {
      void (async () => {
        await motherEngineRef.current?.fadeBothOut(fadeMs);
        await stopAndUnloadMusic();
        if (!canAdvance) return;
        const next = useStoryAutoplayStore.getState().advance();
        if (next) {
          await stopStoryPlayback();
          navigateToAutoplayStory(next);
        } else {
          useStoryAutoplayStore.getState().clearSession();
          await stopStoryPlayback();
          await navigateToLullabyEnd();
        }
      })();
    }, tailMs);
  }, [
    musicCuePlan?.outro?.fade_out_ms,
    musicCuePlan?.outro?.music_tail_ms,
    stopAndUnloadMusic,
    stopStoryPlayback,
    navigateToAutoplayStory,
    navigateToLullabyEnd,
  ]);

  const assembleAutoplayQueue = useCallback(async (currentStoryId: string): Promise<string[]> => {
    let createdStories: Story[] = [];
    const favoriteIds = new Set<string>();
    try {
      const [favRes, genRes] = await Promise.all([
        storiesApi.list({ is_favorite: true, limit: 50 }),
        storiesApi.list({ limit: 50 }),
      ]);
      const map = new Map<string, Story>();
      favRes.stories.forEach((s) => {
        favoriteIds.add(s.story_id);
        map.set(s.story_id, s);
      });
      genRes.stories.forEach((s) => {
        if (!map.has(s.story_id)) map.set(s.story_id, s);
      });
      createdStories = [...map.values()];
    } catch {
      createdStories = useStoryStore.getState().stories;
      createdStories.forEach((s) => {
        if (s.is_favorite) favoriteIds.add(s.story_id);
      });
    }
    const readyFavorites = await loadReadyStoryFavorites();
    return buildStoryAutoplayQueue({
      currentStoryId,
      createdStories,
      readyStories: READY_STORIES,
      isCreatedFavorite: (id) => favoriteIds.has(id),
      isReadyFavorite: (id) => readyFavorites.has(id),
    });
  }, []);

  useEffect(() => {
    void useStoryAutoplayStore.getState().hydrate();
  }, []);

  useEffect(() => {
    if (!autoplayEnabled) return;
    if (params.storyId === 'quota') return;
    const sid = story?.story_id;
    if (!sid) return;
    if (useStoryAutoplayStore.getState().session) return;
    let cancelled = false;
    void (async () => {
      const queue = await assembleAutoplayQueue(sid);
      if (cancelled) return;
      if (useStoryAutoplayStore.getState().session) return;
      useStoryAutoplayStore.getState().startSession(queue);
    })();
    return () => {
      cancelled = true;
    };
  }, [autoplayEnabled, story?.story_id, params.storyId, assembleAutoplayQueue]);

  const syncPlaybackUiFromStatus = useCallback(async (sound: Audio.Sound) => {
    try {
      const status = await sound.getStatusAsync();
      if (!status.isLoaded) return;
      setIsPlaying(Boolean(status.isPlaying));
      if (!isSeekingRef.current) {
        setCurrentTime((status.positionMillis ?? 0) / 1000);
      }
      if (status.durationMillis != null && status.durationMillis > 0) {
        setDuration(status.durationMillis / 1000);
      }
    } catch {
      // no-op
    }
  }, []);

  const attachNarrationPlaybackListener = useCallback(
    (sound: Audio.Sound) => {
      const epoch = narrationPlaybackListenerEpochRef.current;
      sound.setOnPlaybackStatusUpdate((status: AVPlaybackStatus) => {
        if (!status.isLoaded || epoch !== narrationPlaybackListenerEpochRef.current) return;
        if (soundRef.current !== sound) return;
        setIsPlaying(Boolean(status.isPlaying));
        if (!isSeekingRef.current) {
          const posMs = status.positionMillis ?? 0;
          setCurrentTime(posMs / 1000);
          if (narrationSourceRef.current === 'stream') {
            narrationResumeMsRef.current = posMs;
            narrationResumePlayingRef.current = Boolean(status.isPlaying);
          }
        }
        if (status.durationMillis != null) {
          setDuration(status.durationMillis / 1000);
        }
        if (status.didJustFinish) {
          if (isStreamPreviewPlaybackRef.current && !streamFullCacheReloadedRef.current) {
            narrationResumePlayingRef.current = true;
            setIsWaitingForStreamTail(true);
            setIsPlaying(false);
            if (story?.story_id && !fallbackKickRef.current && isStreamPreviewPlaybackRef.current) {
              fallbackKickRef.current = true;
              void invokeGenerateAudioLowFallback(story.story_id).catch(() => {});
            }
            return;
          }
          handleNarrationFinished();
        }
      });
    },
    [handleNarrationFinished, story?.story_id],
  );

  /** Reload narration from the full WS cache file without bumping setupAudio epoch (avoids abort race). */
  const reloadStreamNarrationFromCache = useCallback(
    async (uri: string, bytesReceived: number) => {
      if (streamFullCacheReloadedRef.current) {
        return;
      }
      let resumeMs = narrationResumeMsRef.current;
      let resumePlaying = narrationResumePlayingRef.current;
      try {
        const prevSound = soundRef.current;
        if (prevSound) {
          try {
            const prev = await prevSound.getStatusAsync();
            if (prev.isLoaded) {
              resumeMs = prev.positionMillis ?? resumeMs;
              resumePlaying = Boolean(prev.isPlaying) || resumePlaying;
            }
          } catch {
            // no-op
          }
          try {
            await prevSound.unloadAsync();
          } catch {
            // no-op
          }
          if (soundRef.current === prevSound) {
            soundRef.current = null;
          }
        }
        await enableStoryReaderBackgroundPlayback();
        const sound = new Audio.Sound();
        await sound.loadAsync(
          { uri },
          {
            shouldPlay: resumePlaying,
            positionMillis: resumeMs,
            progressUpdateIntervalMillis: 400,
          },
        );
        if (resumeMs > 0) {
          await sound.setPositionAsync(resumeMs).catch(() => {});
        }
        soundRef.current = sound;
        narrationSourceRef.current = 'stream';
        streamFullCacheReloadedRef.current = true;
        setStreamFullPlaybackActive(true);
        attachNarrationPlaybackListener(sound);
        const loaded = await sound.getStatusAsync();
        const estDurationSec = bytesReceived / GROK_STREAM_BYTES_PER_SECOND;
        if (loaded.isLoaded && loaded.durationMillis != null && loaded.durationMillis > 0) {
          setDuration(loaded.durationMillis / 1000);
        } else if (estDurationSec > 0) {
          setDuration(estDurationSec);
        }
        setCurrentTime(resumeMs / 1000);
        setIsWaitingForStreamTail(false);
        setIsAudioReady(true);
        if (resumePlaying) {
          if (!musicStemsLoadedRef.current) {
            await startMotherTracksWithNarration();
          }
          if (!loaded.isPlaying) {
            await sound.playAsync();
          }
          setIsPlaying(true);
        } else {
          setIsPlaying(Boolean(loaded.isLoaded && loaded.isPlaying));
        }
      } catch (err) {
        streamFullCacheReloadedRef.current = false;
      }
    },
    [attachNarrationPlaybackListener, startMotherTracksWithNarration, story?.story_id],
  );
  reloadStreamNarrationFromCacheRef.current = reloadStreamNarrationFromCache;

  const attachNarrationPlaybackListenerRef = useRef(attachNarrationPlaybackListener);
  attachNarrationPlaybackListenerRef.current = attachNarrationPlaybackListener;
  const syncPlaybackUiFromStatusRef = useRef(syncPlaybackUiFromStatus);
  syncPlaybackUiFromStatusRef.current = syncPlaybackUiFromStatus;
  const stopAndUnloadMusicRef = useRef(stopAndUnloadMusic);
  stopAndUnloadMusicRef.current = stopAndUnloadMusic;
  const startMotherTracksWithNarrationRef = useRef(startMotherTracksWithNarration);
  startMotherTracksWithNarrationRef.current = startMotherTracksWithNarration;
  const prevNarrationSetupKeyForEpochRef = useRef<string | null>(null);

  useEffect(() => {
    const sub = navigation.addListener('beforeRemove', (e) => {
      const type = (e.data?.action as { type?: string } | undefined)?.type;
      if (type !== 'GO_BACK' && type !== 'POP') return;
      e.preventDefault();
      handleBackToLibrary();
    });
    return sub;
  }, [navigation, handleBackToLibrary]);

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        handleBackToLibrary();
        return true;
      });
      return () => sub.remove();
    }, [handleBackToLibrary])
  );

  useEffect(() => {
    if (prevNarrationSetupKeyForEpochRef.current !== narrationSetupKey) {
      narrationPlaybackListenerEpochRef.current += 1;
      prevNarrationSetupKeyForEpochRef.current = narrationSetupKey;
    }
    const setupEpoch = narrationPlaybackListenerEpochRef.current;
    const currentStory = storyRef.current;

    const setupAudio = async () => {
      if (narrationSetupInFlightRef.current) return;
      narrationSetupInFlightRef.current = true;
      try {
      const streamUri = streamingPlaybackUriRef.current;
      const remoteHandoffReady = currentStory
        ? isRemoteNarrationHandoffReady(
            currentStory,
            streamPreviewBufferSecondsRef.current,
            Boolean(streamUri),
          )
        : false;
      const playbackUri = remoteHandoffReady
        ? currentStory?.audio_url ?? null
        : streamUri ?? currentStory?.audio_url ?? null;
      if (remoteHandoffReady && streamUri) {
        streamingPlaybackUriRef.current = null;
        setStreamFullPlaybackActive(true);
      }
      // #region agent log
      if (__DEV__) console.log('[DBG-73127b]', JSON.stringify({runId:'post-fix',hypothesisId:'H1-H5-H6',location:'setupAudio:entry',storyId:currentStory?.story_id,playbackUri:!!playbackUri,streamUri:!!streamUri,remoteHandoffReady,remoteUrl:!!currentStory?.audio_url,media_status:currentStory?.media_status,narrationSetupKey,prevSetupKey:narrationSetupKeyRef.current,hasSound:!!soundRef.current,autoPlayedStream:autoPlayedStreamRef.current}));
      // #endregion
      if (!playbackUri) {
        narrationSetupKeyRef.current = null;
        await stopAndUnloadMusicRef.current();
        setIsAudioReady(false);
        setIsPlaying(false);
        setCurrentTime(0);
        setDuration(0);
        if (soundRef.current) {
          await soundRef.current.unloadAsync().catch(() => {});
          soundRef.current = null;
        }
        return;
      }

      if (narrationSetupKey && narrationSetupKey === narrationSetupKeyRef.current && soundRef.current) {
        attachNarrationPlaybackListenerRef.current(soundRef.current);
        await syncPlaybackUiFromStatusRef.current(soundRef.current);
        if (currentStory?.audio_duration_ms != null && currentStory.audio_duration_ms > 0) {
          setDuration(currentStory.audio_duration_ms / 1000);
        }
        setIsAudioReady(true);
        return;
      }

      const useRemote = remoteHandoffReady || Boolean(currentStory?.audio_url && !streamUri);
      const switchingFromStreamPreview =
        useRemote && narrationSourceRef.current === 'stream';
      let resumeMs = 0;
      let resumePlaying = false;
      if (soundRef.current) {
        try {
          const prev = await soundRef.current.getStatusAsync();
          if (prev.isLoaded) {
            resumeMs = prev.positionMillis ?? 0;
            resumePlaying = Boolean(prev.isPlaying);
          }
        } catch {
          // no-op
        }
      }
      if (switchingFromStreamPreview) {
        resumeMs = Math.max(resumeMs, narrationResumeMsRef.current);
        resumePlaying = resumePlaying || narrationResumePlayingRef.current;
      }
      const reloadingFullStreamCache =
        !useRemote && narrationSourceRef.current === 'stream' && narrationResumeMsRef.current > 0;
      if (reloadingFullStreamCache) {
        resumeMs = Math.max(resumeMs, narrationResumeMsRef.current);
        resumePlaying = resumePlaying || narrationResumePlayingRef.current;
      }
      let startMs = resumeMs;
      if (useRemote && !switchingFromStreamPreview && resumeMs <= 0) {
        startMs = 0;
      }

      const willResumePlayback =
        switchingFromStreamPreview || reloadingFullStreamCache
          ? resumePlaying || isWaitingForStreamTailRef.current || narrationResumePlayingRef.current
          : resumePlaying || isWaitingForStreamTailRef.current || !autoPlayedStreamRef.current;

      try {
        if (!switchingFromStreamPreview) {
          await stopAndUnloadMusicRef.current();
          if (!useRemote) {
            introAlreadyPlayedRef.current = false;
          }
        }
        if (soundRef.current) {
          setIsAudioReady(false);
          await soundRef.current.unloadAsync().catch(() => {});
          soundRef.current = null;
        }

        await enableStoryReaderBackgroundPlayback();

        const sound = new Audio.Sound();

        await sound.loadAsync(
          { uri: playbackUri },
          {
            shouldPlay: willResumePlayback,
            positionMillis: startMs,
            progressUpdateIntervalMillis: 400,
          },
        );
        if (startMs > 0) {
          await sound.setPositionAsync(startMs).catch(() => {});
        }
        if (setupEpoch !== narrationPlaybackListenerEpochRef.current) {
          // #region agent log
          if (__DEV__) console.log('[DBG-73127b]', JSON.stringify({runId:'post-fix',hypothesisId:'H6',location:'setupAudio:epochAbort',storyId:currentStory?.story_id,setupEpoch,currentEpoch:narrationPlaybackListenerEpochRef.current}));
          // #endregion
          await sound.unloadAsync().catch(() => {});
          return;
        }
        soundRef.current = sound;
        attachNarrationPlaybackListenerRef.current(sound);
        narrationSourceRef.current = useRemote ? 'remote' : 'stream';

        const loaded = await sound.getStatusAsync();
        if (loaded.isLoaded) {
          const durMs =
            loaded.durationMillis ??
            (currentStory?.audio_duration_ms != null && currentStory.audio_duration_ms > 0
              ? currentStory.audio_duration_ms
              : null);
          if (durMs != null && durMs > 0) {
            setDuration(durMs / 1000);
          }
        } else if (currentStory?.audio_duration_ms != null && currentStory.audio_duration_ms > 0) {
          setDuration(currentStory.audio_duration_ms / 1000);
        }

        if (!useRemote && !autoPlayedStreamRef.current) autoPlayedStreamRef.current = true;

        if (willResumePlayback) {
          if (!musicStemsLoadedRef.current) {
            await startMotherTracksWithNarrationRef.current();
          } else if (!loaded.isPlaying) {
            await motherEngineRef.current?.resume();
          }
          if (!loaded.isPlaying) {
            await sound.playAsync();
          }
          setIsPlaying(true);
          if (useRemote) setIsWaitingForStreamTail(false);
        } else {
          setIsPlaying(Boolean(loaded.isLoaded && loaded.isPlaying));
        }
        setCurrentTime(startMs / 1000);
        setIsAudioReady(true);
        narrationSetupKeyRef.current = narrationSetupKey;
        if (remoteHandoffReady && streamUri) {
          setStreamingPlaybackUri(null);
        }
        setBatchAudioFallbackActive(false);
        // #region agent log
        if (__DEV__) console.log('[DBG-73127b]', JSON.stringify({runId:'post-fix',hypothesisId:'H2-H5',location:'setupAudio:success',storyId:currentStory?.story_id,useRemote,willResumePlayback,isPlayingAfter:willResumePlayback,durationMs:loaded.isLoaded?loaded.durationMillis:null,hasSoundAfter:!!soundRef.current,isAudioReadyAfter:true}));
        // #endregion
        if (useRemote) {
          narrationResumeMsRef.current = 0;
          narrationResumePlayingRef.current = false;
        }
      } catch (err) {
        // #region agent log
        if (__DEV__) console.log('[DBG-73127b]', JSON.stringify({runId:'post-fix',hypothesisId:'H2',location:'setupAudio:error',storyId:currentStory?.story_id,err:String(err)}));
        // #endregion
        setIsAudioReady(false);
        await releaseStoryReaderBackgroundPlayback();
      }
      } finally {
        narrationSetupInFlightRef.current = false;
      }
    };

    setupAudio().catch(() => {});
  }, [narrationSetupKey]);

  useEffect(() => {
    return () => {
      void stopAndUnloadMusicRef.current();
      if (soundRef.current) {
        soundRef.current.unloadAsync().catch(() => {});
        soundRef.current = null;
      }
      void releaseStoryReaderBackgroundPlayback();
    };
  }, []);

  const togglePlay = async () => {
    const sound = soundRef.current;
    // #region agent log
    if (__DEV__) console.log('[DBG-73127b]', JSON.stringify({runId:'post-fix',hypothesisId:'H4',location:'togglePlay',storyId:story?.story_id,hasSound:!!sound,isAudioReady,streamingUri:!!streamingPlaybackUri,audioUrl:!!story?.audio_url,isWaitingForStreamTail}));
    // #endregion
    if (!sound) return;
    try {
      const status = await sound.getStatusAsync();
      if (!status.isLoaded) return;
      if (!isAudioReady) setIsAudioReady(true);
      const nativePlaying = status.isPlaying;
      if (nativePlaying) {
        if (introTimerRef.current) {
          clearTimeout(introTimerRef.current);
          introTimerRef.current = null;
          setIsIntroDelayActive(false);
        }
        await motherEngineRef.current?.pause();
        await sound.pauseAsync();
      } else {
        if (isWaitingForStreamTail) setIsWaitingForStreamTail(false);
        const pos = status.positionMillis ?? 0;
        const dur = status.durationMillis ?? 0;
        const atEnd = dur > 0 && pos >= Math.max(0, dur - 500);
        if (atEnd) {
          await sound.setPositionAsync(0).catch(() => {});
        }
        await startMotherTracksWithNarration();
        attachNarrationPlaybackListener(sound);
        await sound.playAsync();
        setIsPlaying(true);
        await syncPlaybackUiFromStatus(sound);
      }
    } catch {
      // no-op
    }
  };

  useEffect(() => {
    if (isLandscape) {
      setShowLandscapePlayer(false);
    }
  }, [isLandscape]);

  const hasImageError =
    coverDecodeFailed ||
    Boolean((story as any)?.image_error) ||
    (story as any)?.media_status === 'failed';

  if (params.storyId === 'quota' || quotaExceeded) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.quotaContainer}>
          <Text style={styles.quotaEmoji}>⭐</Text>
          <Text style={styles.quotaTitle}>{t('storyReader.quotaTitle')}</Text>
          <Text style={styles.quotaText}>{t('storyReader.quotaBody')}</Text>
          <AnimatedPillLgButton
            title={t('storyReader.premiumCta')}
            onPress={() => {
              clearError();
              handleBackToLibrary();
            }}
            variant="yellow"
            style={{ marginTop: spacing.xl }}
          />
          <AnimatedPillLgButton
            title={t('storyReader.goBack')}
            onPress={() => {
              clearError();
              handleBackToLibrary();
            }}
            variant="outline"
            style={{ marginTop: spacing.sm }}
          />
        </View>
      </SafeAreaView>
    );
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={PLAYER_COLORS.primary} />
          <Text style={styles.loadingText}>{t('storyReader.loading')}</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!story) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>{t('storyReader.notFound')}</Text>
        </View>
      </SafeAreaView>
    );
  }

  const storyPreview = story.story_text.replace(/\s+/g, ' ').trim();
  const coverUri = story.cover_image_url?.trim() ? story.cover_image_url : null;
  const showStoryCover = Boolean(coverUri && !coverDecodeFailed);
  const imageFailedText = t('storyReader.imageFailed');
  const imageLoadingText = t('storyReader.imageLoading');
  /** Seslendirme URL’i yoksa göster; sadece `media_status === processing` değil — müzik/görsel hazır olsa da TTS bitene kadar banner kalsın. */
  const isAudioGenerating =
    !story.audio_skipped &&
    !story.audio_url &&
    !streamingPlaybackUri &&
    story.media_status !== 'failed';
  const isAudioStreamBuffering =
    !story.audio_skipped &&
    !story.audio_url &&
    !streamingPlaybackUri &&
    !isWaitingForStreamTail &&
    !batchAudioFallbackActive &&
    features.grokTtsWebSocketEnabled &&
    !isStoryNarrationFishClone(story) &&
    story.media_status !== 'failed' &&
    (streamTtsInputChars == null || isStreamPreviewEligible);
  const isIntroMusicLeadIn = isIntroDelayActive && !isPlaying;

  const showBackgroundMusicToggle = Boolean(
    musicCuePlan?.scenes?.length && (isAudioReady || isNarrationFinalized),
  );

  if (isLandscape) {
  return (
      <SafeAreaView style={styles.safe} edges={[]}>
        <View style={styles.landscapeRoot}>
          <View style={styles.landscapeMediaPaneOuter}>
            <View style={styles.landscapeMediaPane}>
              {showStoryCover && coverUri ? (
                <ExpoImage
                  source={{ uri: coverUri }}
                  style={styles.landscapeImage}
                  contentFit="cover"
                  recyclingKey={story.story_id}
                  onError={() => setCoverDecodeFailed(true)}
                />
              ) : (
                <View style={[styles.landscapeImage, styles.imagePlaceholder]}>
                  {hasImageError ? (
                    <Text style={styles.imagePlaceholderText}>{imageFailedText}</Text>
                  ) : (
                    <View style={styles.imagePlaceholderContent}>
                      <ActivityIndicator size="large" color={PLAYER_COLORS.accent} />
                      <Text style={styles.imagePlaceholderText}>{imageLoadingText}</Text>
                    </View>
                  )}
                </View>
              )}
              <Pressable
                style={styles.landscapeTapToShow}
                onPress={() => setShowLandscapePlayer((p) => !p)}
              />

              <TouchableOpacity
                onPress={handleBackToLibrary}
                activeOpacity={0.85}
                style={[styles.overlayBackBtn, styles.landscapeBackBtn]}
              >
                <BackChevronIcon />
              </TouchableOpacity>

              {showBackgroundMusicToggle ? (
                <TouchableOpacity
                  onPress={() => setBackgroundMusicEnabled((v) => !v)}
                  activeOpacity={0.85}
                  style={styles.landscapeMusicBtn}
                  accessibilityRole="button"
                  accessibilityLabel={
                    backgroundMusicEnabled
                      ? t('storyReader.backgroundMusicA11yMute')
                      : t('storyReader.backgroundMusicA11yUnmute')
                  }
                >
                  {backgroundMusicEnabled ? <BgMusicOnGlyph /> : <BgMusicOffGlyph />}
                </TouchableOpacity>
              ) : null}

              {showLandscapePlayer && (
                <View style={styles.landscapeOverlay}>
                  <View style={styles.overlayTimelineWrap}>
                    <Text style={styles.overlayTimeText}>{formatTime(currentTime)}</Text>
                    <Slider
                      style={styles.overlaySlider}
                      minimumValue={0}
                      maximumValue={duration || 1}
                      value={currentTime}
                      disabled={!isNarrationSeekEnabled}
                      onSlidingStart={() => setIsSeeking(true)}
                      onValueChange={(v) => setCurrentTime(v)}
                      onSlidingComplete={(v) => {
                        onSeek(v).finally(() => setIsSeeking(false));
                      }}
                      minimumTrackTintColor={PLAYER_COLORS.accent}
                      maximumTrackTintColor="rgba(255,255,255,0.45)"
                      thumbTintColor={PLAYER_COLORS.accent}
                    />
                    <Text style={styles.overlayTimeText}>
                      {isNarrationSeekEnabled ? formatTime(duration) : '—:—'}
                    </Text>
                  </View>
                </View>
              )}

              <View style={styles.landscapeSubtitleWrap} pointerEvents="none">
                <Text numberOfLines={2} style={styles.landscapeSubtitleText}>
                  {narrationTextSyncEnabled &&
                  timeline &&
                  timeline.length > 0 &&
                  activeSentenceIndex >= 0
                    ? timeline[activeSentenceIndex].text
                    : storyPreview}
                </Text>
              </View>
            </View>
          </View>

          {showLandscapePlayer && (
            <View style={styles.landscapeControlsRow}>
              <NeoCirclePlayerButton
                size={40}
                onPress={() => jumpBy(-15)}
                style={styles.landscapePrevBtn}
                bgColor="#FAFBF7"
              >
                <NextButtonIcon />
              </NeoCirclePlayerButton>
              <NeoCirclePlayerButton
                size={56}
                onPress={() => {
                  togglePlay().catch(() => {});
                }}
                style={styles.landscapePlayBtn}
                bgColor="#FAFBF7"
              >
                {isPlaying ? <PauseButtonIcon /> : <PlayButtonIcon />}
              </NeoCirclePlayerButton>
              <NeoCirclePlayerButton
                size={40}
                onPress={() => jumpBy(15)}
                style={styles.landscapeNextBtn}
                bgColor="#FAFBF7"
              >
                <PrevButtonIcon />
              </NeoCirclePlayerButton>
          </View>
        )}
          {isAudioGenerating || isAudioStreamBuffering || isWaitingForStreamTail ? (
            <AudioGeneratingBanner
              message={
                isWaitingForStreamTail
                  ? t('storyReader.audioStreamContinuing')
                  : isAudioStreamBuffering
                    ? t('storyReader.audioStreamBuffering', { seconds: streamPreviewBufferSeconds })
                    : t('storyReader.audioGenerating')
              }
              style={styles.audioGeneratingBannerLandscape}
            />
          ) : isIntroMusicLeadIn ? (
            <AudioGeneratingBanner
              message={t('storyReader.audioGenerating')}
              style={styles.audioGeneratingBannerLandscape}
            />
          ) : null}
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.portraitTopFixed}>
        <View style={styles.portraitImageWrapOuter}>
          <View style={styles.portraitImageWrap}>
            {showStoryCover && coverUri ? (
              <ExpoImage
                source={{ uri: coverUri }}
                style={styles.portraitImage}
                contentFit="cover"
                recyclingKey={story.story_id}
                onError={() => setCoverDecodeFailed(true)}
              />
            ) : (
              <View style={[styles.portraitImage, styles.imagePlaceholder]}>
                {hasImageError ? (
                  <Text style={styles.imagePlaceholderText}>{imageFailedText}</Text>
                ) : (
                  <View style={styles.imagePlaceholderContent}>
                    <ActivityIndicator size="large" color={PLAYER_COLORS.accent} />
                    <Text style={styles.imagePlaceholderText}>{imageLoadingText}</Text>
                  </View>
                )}
              </View>
            )}
            <TouchableOpacity onPress={handleBackToLibrary} activeOpacity={0.85} style={styles.overlayBackBtn}>
              <BackChevronIcon />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.timelineSvgWrap}>
          <View style={styles.timelineLabels}>
            <Text style={styles.timelineLabelText}>{formatTime(currentTime)}</Text>
            <Text style={styles.timelineLabelText}>
              {isNarrationSeekEnabled ? formatTime(duration) : '—:—'}
            </Text>
          </View>
          <Slider
            style={styles.timelineSlider}
            minimumValue={0}
            maximumValue={duration || 1}
            value={currentTime}
            disabled={!isNarrationSeekEnabled}
            onSlidingStart={() => setIsSeeking(true)}
            onValueChange={(v) => setCurrentTime(v)}
            onSlidingComplete={(v) => {
              onSeek(v).finally(() => setIsSeeking(false));
            }}
            minimumTrackTintColor={PLAYER_COLORS.primary}
            maximumTrackTintColor="#BFC7C4"
            thumbTintColor={PLAYER_COLORS.accent}
          />
        </View>

        <View style={styles.playerSvgWrap}>
          <PlayerBarSvg />
          <NeoCirclePlayerButton size={22} onPress={() => jumpBy(-15)} style={styles.prevBtn}>
            <NextButtonIcon />
          </NeoCirclePlayerButton>
          <NeoCirclePlayerButton size={22} onPress={() => jumpBy(15)} style={styles.nextBtn}>
            <PrevButtonIcon />
          </NeoCirclePlayerButton>
          {showBackgroundMusicToggle ? (
            <NeoCirclePlayerButton
              size={26}
              onPress={() => setBackgroundMusicEnabled((v) => !v)}
              style={styles.musicTogglePortrait}
              bgColor="#FAFBF7"
              accessibilityLabel={
                backgroundMusicEnabled
                  ? t('storyReader.backgroundMusicA11yMute')
                  : t('storyReader.backgroundMusicA11yUnmute')
              }
            >
              {backgroundMusicEnabled ? <BgMusicOnGlyph /> : <BgMusicOffGlyph />}
            </NeoCirclePlayerButton>
          ) : null}
          <NeoCirclePlayerButton
            size={30}
            onPress={() => {
              togglePlay().catch(() => {});
            }}
            style={styles.playBtn}
          >
            {isPlaying ? <PauseButtonIcon /> : <PlayButtonIcon opticalNudgeX={1.1} />}
          </NeoCirclePlayerButton>
          <TouchableOpacity onPress={handleFavorite} activeOpacity={0.85} style={styles.favoriteTap} />
          <View pointerEvents="none" style={styles.favoriteGlyph}>
            <FavoriteIcon filled={story.is_favorite} />
          </View>
        </View>

        <View style={styles.autoplayRow}>
          <StoryAutoplayToggle
            enabled={autoplayEnabled}
            onChange={(next) => useStoryAutoplayStore.getState().setEnabled(next)}
            toggleA11y={t('storyReader.autoplayLabel')}
            infoText={t('storyReader.autoplayInfoText')}
            infoA11y={t('storyReader.autoplayInfoA11y')}
          />
        </View>
      </View>

      {isAudioGenerating || isAudioStreamBuffering || isWaitingForStreamTail ? (
        <AudioGeneratingBanner
          message={
            isWaitingForStreamTail
              ? t('storyReader.audioStreamContinuing')
              : isAudioStreamBuffering
                ? t('storyReader.audioStreamBuffering', { seconds: streamPreviewBufferSeconds })
                : t('storyReader.audioGenerating')
          }
        />
      ) : isIntroMusicLeadIn ? (
        <AudioGeneratingBanner message={t('storyReader.audioGenerating')} />
      ) : null}

      <View style={styles.storyScrollArea}>
        <ScrollView
          ref={scrollViewRef}
          contentContainerStyle={{ paddingBottom: insets.bottom + 18 }}
        >
          <View style={styles.storyCard}>
            {displayStory?.title && displayStory.title !== '{' ? (
              <Text style={styles.storyTitle} numberOfLines={5}>
                {displayStory.title}
              </Text>
            ) : null}
            {narrationTextSyncEnabled && timeline && timeline.length > 0 ? (
              timeline.map((entry, i) => (
                <Text
                  key={i}
                  onLayout={(e) => onSentenceLayout(i, e)}
                  onPress={() => {
                    onSeek(entry.startMs / 1000).catch(() => {});
                  }}
                  style={[
                    styles.storyText,
                    i === activeSentenceIndex && styles.storyTextActive,
                    i < activeSentenceIndex && styles.storyTextPast,
                  ]}
                >
                  {entry.text}{' '}
                </Text>
              ))
            ) : (
              <Text style={styles.storyText}>{displayStory?.story_text ?? ''}</Text>
            )}
          </View>
        </ScrollView>
        </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: PLAYER_COLORS.bg,
  },
  loadingContainer: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  loadingText: {
    marginTop: 12,
    color: PLAYER_COLORS.primary,
    fontFamily: 'MontserratAlternates_500Medium',
    fontSize: 14,
  },
  portraitImageWrapOuter: {
    padding: 0,
    paddingHorizontal: 5,
    marginBottom: 10,
    borderRadius: 8,
    ...Platform.select({
      ios: {
        shadowColor: '#03594D',
        shadowOffset: { width: 0, height: 5 },
        shadowOpacity: 0.3,
        shadowRadius: 12,
      },
      android: {
        elevation: 8,
      },
      default: {},
    }),
  },
  portraitTopFixed: {
    paddingTop: 0,
    paddingBottom: 2,
  },
  portraitImageWrap: {
    width: '100%',
    aspectRatio: 389 / 212,
    borderWidth: 0,
    borderColor: PLAYER_COLORS.primary,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: PLAYER_COLORS.bg,
  },
  portraitImage: { width: '100%', height: '100%' },
  imagePlaceholder: {
    backgroundColor: '#F2F2F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  imagePlaceholderContent: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    gap: 12,
  },
  imagePlaceholderText: {
    color: 'rgba(3,89,77,0.58)',
    fontFamily: 'MontserratAlternates_500Medium',
    fontSize: 12,
  },
  placeholderMoon: { fontSize: 36 },
  overlayBackBtn: {
    position: 'absolute',
    top: 14,
    left: 14,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.65)',
    borderWidth: 1,
    borderColor: PLAYER_COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  landscapeBackBtn: {
    left: 24,
    top: 24,
    width: 34,
    height: 34,
    borderRadius: 17,
  },
  /** Geri tuşu sol üstte — müzik aç/kapa sağ üstte aynı boyut */
  landscapeMusicBtn: {
    position: 'absolute',
    right: 24,
    top: 24,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.65)',
    borderWidth: 1,
    borderColor: PLAYER_COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  overlayBackText: {
    color: PLAYER_COLORS.primary,
    fontFamily: 'MontserratAlternates_700Bold',
    fontSize: 18,
    marginTop: -1,
  },
  timelineSvgWrap: {
    width: 351,
    alignSelf: 'center',
    marginTop: 4,
    marginBottom: 10,
  },
  timelineLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: -2,
  },
  timelineLabelText: {
    color: PLAYER_COLORS.primary,
    fontFamily: 'MontserratAlternates_500Medium',
    fontSize: 13,
  },
  timelinePressZone: {
    width: 351,
    height: 21,
  },
  timelineSlider: {
    width: 351,
    height: 26,
  },
  playerSvgWrap: {
    width: 351,
    height: 59,
    alignSelf: 'center',
    position: 'relative',
    marginBottom: 8,
  },
  autoplayRow: {
    width: 351,
    alignSelf: 'center',
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: -2,
    marginBottom: 8,
  },
  prevBtn: { left: 28, top: 14 },
  nextBtn: { left: 68, top: 14 },
  /** Play (165) solunda — önce müzik, sonra play */
  musicTogglePortrait: { left: 115, top: 12 },
  playBtn: { left: 165, top: 10 },
  speedTap: {
    position: 'absolute',
    left: 53,
    top: 20,
    width: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  speedTapText: {
    color: PLAYER_COLORS.primary,
    fontFamily: 'MontserratAlternates_500Medium',
    fontSize: 12,
  },
  speedText: {
    color: PLAYER_COLORS.primary,
    fontFamily: 'MontserratAlternates_500Medium',
    fontSize: 12,
  },
  favoriteTap: {
    position: 'absolute',
    left: 300,
    top: 9,
    width: 28,
    height: 30,
  },
  favoriteGlyph: {
    position: 'absolute',
    left: 302,
    top: 14,
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  storyCard: {
    marginHorizontal: 18,
    borderRadius: 16,
    backgroundColor: '#FAFBF7',
    paddingHorizontal: 20,
    paddingVertical: 14,
    marginBottom: 14,
  },
  storyTitle: {
    color: PLAYER_COLORS.primary,
    fontFamily: 'MontserratAlternates_700Bold',
    fontSize: 19,
    lineHeight: 26,
    marginBottom: 14,
    textAlign: 'center',
    width: '100%',
  },
  storyScrollArea: {
    flex: 1,
  },
  audioGeneratingBanner: {
    paddingHorizontal: 18,
    paddingTop: 6,
    paddingBottom: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  audioGeneratingBannerLandscape: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    width: '100%',
  },
  audioGeneratingText: {
    color: PLAYER_COLORS.accent,
    fontFamily: 'MontserratAlternates_600SemiBold',
    fontSize: 13,
    textAlign: 'center',
  },
  storyText: {
    color: PLAYER_COLORS.text,
    fontFamily: 'MontserratAlternates_500Medium',
    fontSize: 32 / 2,
    lineHeight: 24 / 2 * 2,
  },
  storyTextActive: {
    backgroundColor: 'rgba(254,192,103,0.30)',
    color: '#03594D',
    borderRadius: 4,
  },
  storyTextPast: {
    color: 'rgba(3,89,77,0.45)',
  },
  landscapeRoot: {
    flex: 1,
    paddingTop: 0,
    paddingBottom: 0,
  },
  landscapeMediaPane: {
    flex: 1,
    borderWidth: 0,
    borderRadius: 0,
    overflow: 'hidden',
    backgroundColor: '#FAFBF7',
  },
  landscapeMediaPaneOuter: {
    flex: 1,
    padding: 0,
  },
  landscapeImage: { width: '100%', height: '100%' },
  landscapeTapToShow: {
    ...StyleSheet.absoluteFillObject,
  },
  landscapeSubtitleWrap: {
    position: 'absolute',
    left: 24,
    right: 24,
    bottom: 58,
    alignItems: 'center',
  },
  landscapeSubtitleText: {
    color: '#FFFFFF',
    fontFamily: 'MontserratAlternates_600SemiBold',
    fontSize: 17,
    lineHeight: 26,
    textAlign: 'center',
    backgroundColor: 'rgba(0,0,0,0.45)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 8,
    overflow: 'hidden',
    textShadowColor: 'rgba(0,0,0,0.7)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  landscapeOverlay: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 10,
  },
  overlayTimelineWrap: {
    backgroundColor: 'rgba(255,255,255,0.45)',
    borderRadius: 26,
    paddingHorizontal: 12,
    paddingVertical: 0,
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
  },
  overlayTimeText: {
    color: '#0B6D60',
    fontFamily: 'MontserratAlternates_500Medium',
    fontSize: 11,
    minWidth: 32,
    textAlign: 'center',
  },
  overlaySlider: {
    flex: 1,
    height: 44,
    marginHorizontal: 4,
  },
  landscapeControlsRow: {
    position: 'absolute',
    left: '50%',
    top: '50%',
    width: 360,
    height: 90,
    marginLeft: -180,
    marginTop: -45,
    opacity: 0.5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
  },
  landscapePrevBtn: {
    left: 8,
    top: 25,
  },
  landscapePlayBtn: {
    left: 152,
    top: 17,
  },
  landscapeNextBtn: {
    left: 304,
    top: 25,
  },
  quotaContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  quotaEmoji: { fontSize: 54, marginBottom: 12 },
  quotaTitle: {
    color: PLAYER_COLORS.primary,
    fontFamily: 'MontserratAlternates_800ExtraBold',
    fontSize: 24,
    textAlign: 'center',
    marginBottom: 10,
  },
  quotaText: {
    color: PLAYER_COLORS.text,
    fontFamily: 'MontserratAlternates_500Medium',
    fontSize: 14,
    lineHeight: 22,
    textAlign: 'center',
  },
});
