import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';

import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useIsFocused, useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import Svg, { Path } from 'react-native-svg';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Audio, ResizeMode, Video } from 'expo-av';

import LibrarySourceToggle, {
  LibrarySourceDivider,
} from '../components/library/LibrarySourceToggle';
import NeoBrutalCircleActionButton from '../components/ui/NeoBrutalCircleActionButton';
import AnimatedMenuButton from '../components/ui/AnimatedMenuButton';
import AnimatedPillButton from '../components/ui/AnimatedPillButton';
import FavoriteIcon from '../components/ui/FavoriteIcon';
import type { RootStackParamList } from '../types';
import {
  SOUND_CATALOG,
  type LullabyLanguage,
  type NoiseCategory,
  type SoundItem,
  type SoundKind,
} from '../data/sounds';
import { soundItemDisplayTitle } from '../utils/soundItemTitle';
import { spacing } from '../config/designSystem';
import { voiceCloneTheme as VC } from './account/voiceClone/voiceCloneTheme';

const FAV_STORAGE_KEY = 'sounds.favorites.v1';
/** Kütüphane `list` yatay padding ile aynı — sütun genişliği hesabı */
const SOUNDS_LIST_H_PAD = 18;
const TEAL = '#03594D';
const MINT_HILITE = '#83EEA6';

// ─── Icons ──────────────────────────────────────────────────────────────────

function BackChevron({ size = 22, color = TEAL }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size * 1.1} viewBox="0 0 24 26" fill="none">
      <Path
        d="M16 5L8 13L16 21"
        stroke={color}
        strokeWidth={2.4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** VoiceCloneScreen `ChevronLeft` ile birebir (header geri) */
function VoiceCloneHeaderChevron() {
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

// ─── Card ────────────────────────────────────────────────────────────────────

type SoundRowLayout = {
  imageW: number;
  imageH: number;
  metaW: number;
  gap: number;
};

type CardProps = {
  item: SoundItem;
  layout: SoundRowLayout;
  isFavorite: boolean;
  isPlaying: boolean;
  /** Muted loop thumb: when Sounds tab focused and this row’s mp3 is not playing. */
  thumbShouldPlay: boolean;
  onPlay: () => void;
  onToggleFavorite: () => void;
  badgeText: { category: string; secondary?: string };
  unavailableText: string;
};

/**
 * Kütüphane masal satırı ile aynı gölge/kapak dili; kare kapak tabandan %20 küçük.
 */
function SoundCard({
  item,
  layout,
  isFavorite,
  isPlaying,
  thumbShouldPlay,
  onPlay,
  onToggleFavorite,
  badgeText,
  unavailableText,
}: CardProps) {
  const { t } = useTranslation();
  const playable = item.asset != null;
  const { imageW, imageH, metaW, gap: colGap } = layout;
  const displayTitle = soundItemDisplayTitle(item);

  return (
    <>
      <View style={rowStyles.soundRow}>
        <TouchableOpacity
          onPress={playable ? onPlay : undefined}
          disabled={!playable}
          activeOpacity={playable ? 0.85 : 1}
          style={{ marginRight: colGap }}
          accessibilityRole="button"
          accessibilityLabel={displayTitle}
          accessibilityState={{ disabled: !playable }}
        >
          <View style={[rowStyles.soundImageShadowWrap, { width: imageW }]}>
            <View
              style={[
                rowStyles.soundImageCol,
                {
                  width: imageW,
                  height: imageH,
                  maxWidth: imageW,
                  backgroundColor: item.tile.bg,
                  opacity: playable ? 1 : 0.55,
                },
              ]}
            >
              {item.thumbVideo != null ? (
                <Video
                  key={item.id}
                  source={item.thumbVideo}
                  style={StyleSheet.absoluteFillObject}
                  resizeMode={ResizeMode.COVER}
                  isLooping
                  isMuted
                  shouldPlay={thumbShouldPlay}
                  useNativeControls={false}
                  pointerEvents="none"
                />
              ) : null}
              {!playable ? (
                <View style={rowStyles.soonOverlay}>
                  <Text style={rowStyles.soonOverlayText}>{unavailableText}</Text>
                </View>
              ) : null}
            </View>
          </View>
        </TouchableOpacity>
        <View style={[rowStyles.soundMetaCol, { width: metaW }]}>
          <View style={rowStyles.titleActionRow}>
            <Pressable
              onPress={playable ? onPlay : undefined}
              disabled={!playable}
              style={({ pressed }) => [
                rowStyles.titleTouch,
                playable && pressed && rowStyles.titleTouchPressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel={displayTitle}
              accessibilityState={{ disabled: !playable }}
            >
              <Text style={rowStyles.soundTitle} numberOfLines={2}>
                {displayTitle}
              </Text>
            </Pressable>
            <View style={rowStyles.actionsRow}>
              <NeoBrutalCircleActionButton
                variant={isPlaying ? 'stop' : 'play'}
                onPress={onPlay}
                disabled={!playable}
                style={rowStyles.actionBtn}
                accessibilityLabel={isPlaying ? t('sounds.a11yStop') : t('sounds.a11yPlay')}
              />
              <TouchableOpacity
                onPress={onToggleFavorite}
                activeOpacity={0.8}
                style={rowStyles.actionBtn}
                accessibilityRole="button"
                accessibilityLabel={t('sounds.a11yFavorite')}
              >
                <FavoriteIcon filled={isFavorite} />
              </TouchableOpacity>
            </View>
          </View>
          <Pressable
            onPress={playable ? onPlay : undefined}
            disabled={!playable}
            style={({ pressed }) => [
              rowStyles.tagRowPressable,
              playable && pressed && rowStyles.tagRowPressablePressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel={displayTitle}
            accessibilityState={{ disabled: !playable }}
          >
            <View style={rowStyles.tagRow}>
              <View style={[rowStyles.tagWrap, rowStyles.tagCategoryYellow]}>
                <Text style={rowStyles.tagText}>{badgeText.category}</Text>
              </View>
              {badgeText.secondary ? (
                <View style={[rowStyles.tagWrap, rowStyles.tagCategoryYellow]}>
                  <Text style={rowStyles.tagText}>{badgeText.secondary}</Text>
                </View>
              ) : null}
            </View>
          </Pressable>
        </View>
      </View>
      <View style={rowStyles.soundDivider} />
    </>
  );
}

const rowStyles = StyleSheet.create({
  soundRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    paddingVertical: 8,
    paddingHorizontal: 0,
    backgroundColor: '#FAFBF7',
  },
  soundImageShadowWrap: {
    alignSelf: 'flex-start',
    borderRadius: 8,
    backgroundColor: '#FAFBF7',
    shadowColor: '#03594D',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
    elevation: 6,
  },
  soundImageCol: {
    minWidth: 0,
    flexShrink: 0,
    overflow: 'hidden',
    borderRadius: 8,
    justifyContent: 'flex-end',
  },
  soonOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(3,89,77,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  soonOverlayText: {
    fontFamily: 'MontserratAlternates_600SemiBold',
    fontSize: 9,
    color: '#FFFFFF',
    textAlign: 'center',
  },
  soundMetaCol: {
    minWidth: 0,
    flexShrink: 0,
    gap: 8,
    justifyContent: 'center',
  },
  titleActionRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    width: '100%',
    gap: 8,
  },
  titleTouch: {
    flex: 1,
    minWidth: 0,
    paddingRight: 2,
    justifyContent: 'center',
  },
  titleTouchPressed: {
    opacity: 0.88,
  },
  soundTitle: {
    fontFamily: 'MontserratAlternates_500Medium',
    fontSize: 13,
    color: '#03594D',
    lineHeight: 18,
  },
  tagRowPressable: {
    alignSelf: 'stretch',
  },
  tagRowPressablePressed: {
    opacity: 0.88,
  },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  tagWrap: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: '#03594D',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 1,
  },
  /** nature / brown / pink / white + lullaby dil etiketleri — kütüphane `tagWrapDefault` sarısı */
  tagCategoryYellow: {
    backgroundColor: '#FDF998',
  },
  tagText: {
    fontFamily: 'MontserratAlternates_500Medium',
    fontSize: 10,
    color: '#03594D',
    lineHeight: 16,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexShrink: 0,
    paddingTop: 1,
  },
  actionBtn: {
    padding: 0,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 24,
    minHeight: 24,
  },
  soundDivider: {
    height: 1,
    backgroundColor: 'rgba(3,89,77,0.14)',
    marginHorizontal: 8,
    marginBottom: 8,
  },
});

// ─── Fullscreen player modal ─────────────────────────────────────────────────

/**
 * Immersive overlay shown while a noise/lullaby is playing. If the item has a
 * silent `thumbVideo`, it fills the screen (`COVER`, looping, muted); otherwise
 * the tile color fills the backdrop. Audio is managed by the parent.
 */
function FullscreenPlayer({
  item,
  visible,
  onStop,
}: {
  item: SoundItem | null;
  visible: boolean;
  onStop: () => void;
}) {
  const { t } = useTranslation();
  if (!item) return null;
  const displayTitle = soundItemDisplayTitle(item);
  return (
    <Modal
      key={item.id}
      visible={visible}
      animationType="fade"
      presentationStyle="fullScreen"
      onRequestClose={onStop}
      statusBarTranslucent
    >
      <StatusBar barStyle="light-content" />
      <View style={[playerStyles.root, { backgroundColor: item.tile.bg }]}>
        {item.thumbVideo != null ? (
          <Video
            key={item.id}
            source={item.thumbVideo}
            style={StyleSheet.absoluteFillObject}
            resizeMode={ResizeMode.COVER}
            isLooping
            isMuted
            shouldPlay={visible}
            useNativeControls={false}
            pointerEvents="none"
          />
        ) : null}
        <View style={playerStyles.scrim} pointerEvents="none" />
        <SafeAreaView style={playerStyles.safe} edges={['top', 'bottom']}>
          <View style={playerStyles.topBar}>
            <TouchableOpacity
              onPress={onStop}
              style={playerStyles.closeBtn}
              hitSlop={14}
              accessibilityRole="button"
              accessibilityLabel={t('sounds.a11yStop')}
            >
              <BackChevron size={22} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
          <View style={playerStyles.centerCol}>
            <Text style={playerStyles.title} numberOfLines={2}>
              {displayTitle}
            </Text>
          </View>
          <View style={playerStyles.bottomCol}>
            <TouchableOpacity
              onPress={onStop}
              activeOpacity={0.85}
              style={playerStyles.stopBtn}
              accessibilityRole="button"
              accessibilityLabel={t('sounds.a11yStop')}
            >
              <Text style={playerStyles.stopLabel}>{t('sounds.a11yStop')}</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const playerStyles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(3,89,77,0.28)',
  },
  safe: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  closeBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  title: {
    fontFamily: 'MontserratAlternates_700Bold',
    fontSize: 28,
    lineHeight: 34,
    color: '#FFFFFF',
    textAlign: 'center',
    textShadowColor: 'rgba(0,0,0,0.35)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 6,
  },
  bottomCol: {
    alignItems: 'center',
    paddingBottom: 32,
  },
  stopBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 999,
    backgroundColor: '#FAFBF7',
    shadowColor: '#03594D',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 6,
  },
  stopLabel: {
    fontFamily: 'MontserratAlternates_700Bold',
    fontSize: 15,
    color: TEAL,
  },
});

// ─── Screen ──────────────────────────────────────────────────────────────────

type NoiseFilter = 'all' | 'favorite' | NoiseCategory;
type LullabyFilter = 'all' | 'favorite' | LullabyLanguage;

export default function SoundsScreen() {
  const { width: windowWidth } = useWindowDimensions();
  const { t, i18n } = useTranslation();
  const navigation = useNavigation();
  const rootNav = useNavigation<any>();
  const route = useRoute<RouteProp<RootStackParamList, 'Sounds'>>();
  const autoplayLullabyId = route.params?.autoplayLullabyId;
  const isFocused = useIsFocused();

  const [kind, setKind] = useState<SoundKind>('lullaby');
  const [noiseFilter, setNoiseFilter] = useState<NoiseFilter>('all');
  const [lullabyFilter, setLullabyFilter] = useState<LullabyFilter>('all');
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [playerItem, setPlayerItem] = useState<SoundItem | null>(null);

  const soundRef = useRef<Audio.Sound | null>(null);
  /**
   * `setPlayingId` re-render gecikmesi olmadan, aynı karta tıkla / dur
   * ve kuyruğa giren oynatıcı işlerini güvenle ayırt etmek için.
   */
  const playingIdRef = useRef<string | null>(null);
  /** Story-autoplay session end → play this specific lullaby once. */
  const handledAutoplayParamRef = useRef<string | null>(null);
  /** Tüm oynat/dur işlemlerini ardışık çalıştır — çakışan load / çift Audio.Sound önlenir. */
  const audioQueueRef = useRef<Promise<unknown>>(Promise.resolve());
  const withAudio = useCallback((work: () => Promise<void>) => {
    const run = work();
    const p = audioQueueRef.current
      .then(() => run)
      .catch(() => undefined);
    audioQueueRef.current = p;
    return p;
  }, []);
  /** Toggle ile ninnilere geçilince, liste güncellendikten sonra ilk parçayı çal. */
  const shouldAutoplayLullabyRef = useRef(false);

  /**
   * Kare kapak: taban kenar = önceki 2/3 × 4:11 yüksekliği, sonra %20 küçültülür.
   * Meta kalan yatay alanı kaplar.
   */
  const soundRowColWidths = useMemo(() => {
    const inner = Math.max(0, windowWidth - SOUNDS_LIST_H_PAD * 2);
    const g = spacing.md;
    const share = Math.max(0, inner - g);
    const refThumbW = Math.floor((share * 2) / 3);
    const baseSide = Math.floor((refThumbW * 4) / 11);
    const side = Math.max(1, Math.floor(baseSide * 0.8));
    const imageW = side;
    const imageH = side;
    const metaW = Math.max(0, share - imageW - g);
    return {
      imageW,
      imageH,
      metaW,
      gap: g,
    };
  }, [windowWidth]);

  // ── Persisted favorites ──────────────────────────────────────────────────
  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(FAV_STORAGE_KEY);
        if (raw) {
          const arr: string[] = JSON.parse(raw);
          if (Array.isArray(arr)) setFavorites(new Set(arr));
        }
      } catch {
        // ignore
      }
    })();
  }, []);

  const persistFavorites = useCallback(async (next: Set<string>) => {
    try {
      await AsyncStorage.setItem(FAV_STORAGE_KEY, JSON.stringify([...next]));
    } catch {
      // ignore
    }
  }, []);

  const toggleFavorite = useCallback(
    (id: string) => {
      setFavorites((prev) => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        void persistFavorites(next);
        return next;
      });
    },
    [persistFavorites]
  );

  // ── Audio lifecycle ──────────────────────────────────────────────────────
  const performStopPlayback = useCallback(async () => {
    const s = soundRef.current;
    soundRef.current = null;
    playingIdRef.current = null;
    setPlayingId(null);
    setPlayerItem(null);
    if (s) {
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
    // Release background-audio session so other flows (e.g. StoryReader)
    // aren't left with `staysActiveInBackground: true`.
    try {
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
        playsInSilentModeIOS: true,
        staysActiveInBackground: false,
        shouldDuckAndroid: true,
        playThroughEarpieceAndroid: false,
      });
    } catch {
      /* noop */
    }
  }, []);

  const stopPlayback = useCallback(
    () => withAudio(performStopPlayback),
    [withAudio, performStopPlayback]
  );

  useFocusEffect(
    useCallback(() => {
      return () => {
        void withAudio(performStopPlayback);
      };
    }, [withAudio, performStopPlayback])
  );

  useEffect(() => {
    return () => {
      void withAudio(performStopPlayback);
    };
  }, [withAudio, performStopPlayback]);

  const handlePlay = useCallback(
    (item: SoundItem) => {
      void withAudio(async () => {
        if (item.asset == null) return;

        if (playingIdRef.current === item.id) {
          await performStopPlayback();
          return;
        }

        await performStopPlayback();

        try {
          await Audio.setAudioModeAsync({
            allowsRecordingIOS: false,
            playsInSilentModeIOS: true,
            staysActiveInBackground: true,
            shouldDuckAndroid: true,
            playThroughEarpieceAndroid: false,
          });
          const startMs = item.startOffsetMs ?? 0;
          const trimLoop = startMs > 0;
          const nativeSeamlessLoop = !trimLoop;

          const sound = new Audio.Sound();
          sound.setOnPlaybackStatusUpdate((status) => {
            if (!status.isLoaded) return;
            if (status.didJustFinish) {
              if (trimLoop && soundRef.current === sound) {
                void sound
                  .setPositionAsync(startMs)
                  .then(() => {
                    if (soundRef.current !== sound) return;
                    return sound.playAsync();
                  })
                  .catch(() => {});
                return;
              }
              /**
               * `loadAsync` ile `isLooping: true` açıkken birtakım cihaz/OS sürümlerinde
               * döngü sarmalında yine de `didJustFinish` gelir; UI (modal + liste)
               * temizlenir oysa natif ses tekrar çalmaya devam eder.
               */
              if (nativeSeamlessLoop) {
                return;
              }
              if (
                'isLooping' in status &&
                (status as { isLooping?: boolean }).isLooping
              ) {
                return;
              }
              if (soundRef.current !== sound) {
                return;
              }
              playingIdRef.current = null;
              setPlayingId((current) => (current === item.id ? null : current));
              setPlayerItem((current) => (current?.id === item.id ? null : current));
            }
          });
          await sound.loadAsync(item.asset, {
            shouldPlay: true,
            isLooping: !trimLoop,
            positionMillis: startMs,
          });
          soundRef.current = sound;
          playingIdRef.current = item.id;
          setPlayingId(item.id);
          setPlayerItem(item);
        } catch {
          soundRef.current = null;
          playingIdRef.current = null;
          setPlayingId(null);
          setPlayerItem(null);
        }
      });
    },
    [withAudio, performStopPlayback]
  );

  // ── Back navigation ──────────────────────────────────────────────────────
  const handleBack = useCallback(() => {
    void (async () => {
      await stopPlayback();
      navigation.goBack();
    })();
  }, [navigation, stopPlayback]);

  // ── Filtering ────────────────────────────────────────────────────────────
  const noiseFilters = useMemo(
    () =>
      [
        { key: 'all', label: t('sounds.filterAll') },
        { key: 'favorite', label: t('sounds.filterFavorites') },
        { key: 'white', label: t('sounds.noiseWhite') },
        { key: 'pink', label: t('sounds.noisePink') },
        { key: 'brown', label: t('sounds.noiseBrown') },
        { key: 'nature', label: t('sounds.noiseNature') },
      ] as { key: NoiseFilter; label: string }[],
    [t]
  );

  const lullabyFilters = useMemo(() => {
    const isTr = i18n.language?.startsWith('tr') ?? false;
    /** After All / Favorites: EN UI → instrumental, EN, ES, DE, TR; TR UI → instrumental, TR, EN, ES, DE */
    const langOrder: LullabyLanguage[] = isTr
      ? ['classical', 'tr', 'en', 'es', 'de']
      : ['classical', 'en', 'es', 'de', 'tr'];
    const labelKey: Record<LullabyLanguage, string> = {
      classical: 'sounds.lullabyClassical',
      tr: 'sounds.lullabyTurkish',
      de: 'sounds.lullabyDeutsch',
      en: 'sounds.lullabyEnglish',
      es: 'sounds.lullabyEspanol',
    };
    return [
      { key: 'all' as const, label: t('sounds.filterAll') },
      { key: 'favorite' as const, label: t('sounds.filterFavorites') },
      ...langOrder.map((key) => ({ key, label: t(labelKey[key]) })),
    ] as { key: LullabyFilter; label: string }[];
  }, [t, i18n.language]);

  const items = useMemo(() => {
    const base = SOUND_CATALOG.filter((s) => s.kind === kind);
    const filter = kind === 'noise' ? noiseFilter : lullabyFilter;
    const filtered = base.filter((s) => {
      if (filter === 'all') return true;
      if (filter === 'favorite') return favorites.has(s.id);
      if (s.category === filter) return true;
      if (s.kind === 'noise' && s.secondaryCategory === filter) return true;
      return false;
    });
    return filtered;
  }, [kind, noiseFilter, lullabyFilter, favorites]);

  useEffect(() => {
    if (kind !== 'lullaby' || !shouldAutoplayLullabyRef.current) return;
    shouldAutoplayLullabyRef.current = false;
    const first = items[0];
    if (first?.asset != null) {
      void handlePlay(first);
    }
  }, [kind, items, handlePlay]);

  useEffect(() => {
    if (!autoplayLullabyId) return;
    if (handledAutoplayParamRef.current === autoplayLullabyId) return;
    const item = SOUND_CATALOG.find(
      (s) => s.id === autoplayLullabyId && s.kind === 'lullaby' && s.asset != null
    );
    if (!item) return;
    handledAutoplayParamRef.current = autoplayLullabyId;
    if (kind !== 'lullaby') setKind('lullaby');
    void handlePlay(item);
  }, [autoplayLullabyId, kind, handlePlay]);

  const badgeKeyFor = (cat: NoiseCategory | LullabyLanguage): string => {
    const key: Record<NoiseCategory | LullabyLanguage, string> = {
      white: 'sounds.badgeWhite',
      pink: 'sounds.badgePink',
      brown: 'sounds.badgeBrown',
      nature: 'sounds.badgeNature',
      classical: 'sounds.badgeClassical',
      tr: 'sounds.badgeTurkish',
      de: 'sounds.badgeDeutsch',
      en: 'sounds.badgeEnglish',
      es: 'sounds.badgeEspanol',
    };
    return key[cat];
  };

  const categoryBadge = useCallback(
    (item: SoundItem): string => t(badgeKeyFor(item.category)),
    [t]
  );

  const secondaryBadge = useCallback(
    (item: SoundItem): string | undefined =>
      item.secondaryCategory ? t(badgeKeyFor(item.secondaryCategory)) : undefined,
    [t]
  );

  const renderItem = ({ item }: { item: SoundItem }) => (
    <SoundCard
      item={item}
      layout={soundRowColWidths}
      isFavorite={favorites.has(item.id)}
      isPlaying={playingId === item.id}
      thumbShouldPlay={
        isFocused && playingId !== item.id && item.thumbVideo != null
      }
      onPlay={() => void handlePlay(item)}
      onToggleFavorite={() => toggleFavorite(item.id)}
      badgeText={{
        category: categoryBadge(item),
        secondary: secondaryBadge(item),
      }}
      unavailableText={t('sounds.itemUnavailable')}
    />
  );

  const currentFilter = kind === 'noise' ? noiseFilter : lullabyFilter;
  const setCurrentFilter = (key: NoiseFilter | LullabyFilter) => {
    if (kind === 'noise') setNoiseFilter(key as NoiseFilter);
    else setLullabyFilter(key as LullabyFilter);
  };

  const filters = kind === 'noise' ? noiseFilters : lullabyFilters;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <TouchableOpacity
        onPress={handleBack}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel={t('common.back')}
        style={styles.backBtn}
      >
        <VoiceCloneHeaderChevron />
      </TouchableOpacity>

      <AnimatedMenuButton
        onPress={() => rootNav.navigate('AccountTab')}
        accessibilityLabel={t('sounds.menuA11y')}
        style={styles.menuBtn}
      />

      <View style={styles.soundsContainer}>
        <LibrarySourceToggle
          value={kind === 'lullaby' ? 'created' : 'ready'}
          onChange={(next) => {
            void stopPlayback();
            const nextKind = next === 'created' ? 'lullaby' : 'noise';
            if (nextKind === 'lullaby') {
              shouldAutoplayLullabyRef.current = true;
            }
            setKind(nextKind);
          }}
          sectionTitle={
            kind === 'noise' ? t('sounds.headingNoise') : t('sounds.headingLullabies')
          }
          layout="inline"
          accessibilityCheckedValue="created"
        />

        <LibrarySourceDivider />

        <ScrollView
          horizontal
          style={styles.filterScroll}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {filters.map((f) => (
            <AnimatedPillButton
              key={f.key}
              label={f.label}
              selected={currentFilter === f.key}
              onPress={() => setCurrentFilter(f.key)}
              shadowSide="left"
              compact
              unselectedBackgroundColor={
                f.key === 'favorite' ? '#FCCDDC' : '#83EEA6'
              }
            />
          ))}
        </ScrollView>

        <View style={styles.listWrap}>
          {/*
            FlatList must stay mounted (use ListEmptyComponent) so we never toggle
            `onViewableItemsChanged` nullability — see RN VirtualizedList invariant.
          */}
          <FlatList
            data={items}
            keyExtractor={(i) => i.id}
            renderItem={renderItem}
            ListEmptyComponent={
              <View style={styles.emptyWrap}>
                <Text style={styles.emptyTitle}>{t('sounds.emptyTitle')}</Text>
                <Text style={styles.emptySub}>{t('sounds.emptySub')}</Text>
              </View>
            }
            contentContainerStyle={[
              styles.listContent,
              items.length === 0 ? styles.listContentEmpty : null,
            ]}
            showsVerticalScrollIndicator={false}
            removeClippedSubviews={false}
            extraData={{
              isFocused,
              playingId,
              favorites,
              kind,
            }}
          />
        </View>
      </View>

      <FullscreenPlayer
        item={playerItem}
        visible={playerItem != null}
        onStop={() => void stopPlayback()}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#FAFBF7',
  },
  /** VoiceCloneScreen `backBtn` ile aynı */
  backBtn: {
    position: 'absolute',
    left: 24,
    top: 87,
    opacity: 0.8,
    zIndex: 10,
  },
  /** StoryLibraryScreen / HomeScreen ile aynı — sağ üst */
  menuBtn: {
    position: 'absolute',
    right: 24,
    top: 80,
    zIndex: 10,
    width: 44,
    height: 53,
  },
  /** Kütüphane (`StoryLibraryScreen`) ile aynı: `container.paddingTop` + toggle + `LibrarySourceDivider` */
  soundsContainer: {
    flex: 1,
    paddingTop: 92,
  },
  /** Yatay ScrollView sütunda bazen dikeyde `flex` ile şişer; toggle↔filtre boşluğu bundan. */
  filterScroll: {
    flexGrow: 0,
    flexShrink: 0,
  },
  /** Kütüphane `filterRow` ile aynı yatay padding + alt boşluk (`marginBottom` divider sonrası) */
  filterRow: {
    flexDirection: 'row',
    flexGrow: 0,
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 26,
    paddingVertical: 10,
    marginBottom: 24,
  },
  listWrap: {
    flex: 1,
    paddingHorizontal: 0,
  },
  /** Kütüphane `list`: yatay 18 + alt boşluk */
  listContent: {
    paddingHorizontal: SOUNDS_LIST_H_PAD,
    paddingTop: 4,
    paddingBottom: spacing.xxxl,
  },
  /** Let `ListEmptyComponent` fill the list area vertically */
  listContentEmpty: {
    flexGrow: 1,
  },
  emptyWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 80,
  },
  emptyTitle: {
    fontFamily: 'MontserratAlternates_800ExtraBold',
    fontSize: 16,
    color: TEAL,
  },
  emptySub: {
    fontFamily: 'MontserratAlternates_400Regular',
    fontSize: 13,
    color: TEAL,
    marginTop: 4,
    opacity: 0.7,
  },
});
