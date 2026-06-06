import React, { useEffect, useState, useRef, useMemo, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  Image, ActivityIndicator, RefreshControl, Animated,
  useWindowDimensions,
  type ImageSourcePropType,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image as ExpoImage } from 'expo-image';
import Svg, { Circle, Path } from 'react-native-svg';
import { useFocusEffect, useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { useStoryStore } from '../../store/storyStore';
import { useProfileStore } from '../../store/profileStore';
import { colors, spacing, typography } from '../../config/designSystem';
import { LibraryStackParamList, Story } from '../../types';
import AnimatedMenuButton from '../../components/ui/AnimatedMenuButton';
import VeniTokenHeaderButton from '../../components/ui/VeniTokenHeaderButton';
import FavoriteIcon from '../../components/ui/FavoriteIcon';
import AnimatedPillButton from '../../components/ui/AnimatedPillButton';
import LibrarySourceToggle, {
  LibrarySourceDivider,
  type LibrarySourceValue,
} from '../../components/library/LibrarySourceToggle';
import StoryDeleteIcon from '../../components/library/StoryDeleteIcon';
import { READY_STORIES } from '../../data/readyStories';
import { hydrateReadyStory, isBundledReadyStory, readyStoryCoverSource } from '../../data/readyStoryAssets';
import { getStoryDisplayTitle } from '../../utils/storyTitle';
import {
  loadReadyStoryFavorites,
  persistReadyStoryFavorites,
} from '../../utils/readyStoryFavorites';
import BottomSheetModal from '../../components/ui/BottomSheetModal';
import NeoBrutalConfirmModal from '../../components/ui/NeoBrutalConfirmModal';
import NeoBrutalCircleActionButton from '../../components/ui/NeoBrutalCircleActionButton';
import {
  useLibraryTourStore,
  LibraryTourTargetKey,
  TourRect,
} from '../../store/libraryTourStore';

function libraryCoverSource(story: Story): ImageSourcePropType | null {
  const bundled = readyStoryCoverSource(story.story_id);
  if (bundled) return bundled;
  return story.cover_image_url ? { uri: story.cover_image_url } : null;
}

function storyForReader(item: Story): Story {
  return isBundledReadyStory(item.story_id) ? hydrateReadyStory(item) : item;
}

function formatNarrationDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function isVisibleCreatedStory(story: Story): boolean {
  const lang = (story as Story & { content_language?: string }).content_language;
  return lang !== 'es';
}

/** Must match `list` contentContainerStyle `paddingHorizontal` */
const LIBRARY_LIST_H_PAD = 18;

type Nav = StackNavigationProp<LibraryStackParamList>;
type LibraryRoute = RouteProp<LibraryStackParamList, 'Library'>;

const MOCK_STORIES: Story[] = [
  {
    story_id: 'mock-story-1',
    story_text: 'Minik Tavşan ve Kayıp Yıldız Blablabla',
    cover_image_url: null,
    is_favorite: false,
    created_at: new Date().toISOString(),
    generation_origin: 'sifirdan',
    preference_snapshot: {
      main_purpose: 'uykuya geçiş',
      foreign_words: 'few',
      perspective: 'outside',
      length: 'short',
      favorites: ['tavşan', 'yıldız'],
    },
  },
  {
    story_id: 'mock-story-2',
    story_text: 'Deniz Altındaki Renkli Macera',
    cover_image_url: null,
    is_favorite: false,
    created_at: new Date(Date.now() - 86400000).toISOString(),
    generation_origin: 'modifiye',
    preference_snapshot: {
      main_purpose: 'duygusal gelişim',
      concept_value: 'arkadaşlık',
      foreign_words: 'none',
      perspective: 'inside',
      length: 'medium',
      favorites: ['balina', 'deniz kabuğu'],
    },
  },
];

// `AnimatedPillButton` moved to `src/components/ui/AnimatedPillButton.tsx`
// for reuse in `SoundsScreen`.

function CloseIcon({ size = 18, color = '#03594D' }: { size?: number; color?: string }) {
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

/** StoryReader yatay mod `NeoCirclePlayerButton` size=56 ile aynı görünüm (sadece gösterim). */
const MODAL_PLAY_SIZE = 56;
const MODAL_PLAY_PRIMARY = '#03594D';
const MODAL_PLAY_FACE = '#FAFBF7';

function ReaderStylePlayGlyph() {
  return (
    <Svg width={11} height={13} viewBox="0 0 11 13" fill="none">
      <Path
        d="M0 1.0014V11.3614C0 12.1514 0.87 12.6314 1.54 12.2014L9.68 7.0214C10.3 6.6314 10.3 5.7314 9.68 5.3314L1.54 0.161405C0.87 -0.268596 0 0.211405 0 1.0014Z"
        fill={MODAL_PLAY_PRIMARY}
      />
    </Svg>
  );
}

function ModalCoverPlayCue() {
  return (
    <View style={styles.modalPlayCueOuter}>
      <View
        style={[
          styles.modalPlayCueShadow,
          {
            width: MODAL_PLAY_SIZE,
            height: MODAL_PLAY_SIZE,
            borderRadius: MODAL_PLAY_SIZE / 2,
          },
        ]}
      />
      <View
        style={[
          styles.modalPlayCueFace,
          {
            width: MODAL_PLAY_SIZE,
            height: MODAL_PLAY_SIZE,
            borderRadius: MODAL_PLAY_SIZE / 2,
          },
        ]}
      >
        <ReaderStylePlayGlyph />
      </View>
    </View>
  );
}

export default function StoryLibraryScreen() {
  const { width: windowWidth } = useWindowDimensions();
  const { t, i18n } = useTranslation();
  const navigation = useNavigation<Nav>();
  const rootNav = useNavigation<any>();
  const route = useRoute<LibraryRoute>();
  const { stories, loading, total, fetchStories, loadMoreStories } = useStoryStore();
  const { profiles, fetchProfiles } = useProfileStore();

  const FILTERS = useMemo(
    () => [
      { key: 'all' as const, label: t('storyLibrary.filterAll') },
      { key: 'favorite' as const, label: t('storyLibrary.filterFavorites') },
    ],
    [t, i18n.resolvedLanguage]
  );

  const dateLocale = i18n.language?.startsWith('tr') ? 'tr-TR' : 'en-US';

  /** Exact 2/3 + gap + 1/3 of list inner width (flex+Image aspectRatio was not splitting reliably). */
  const libraryRowColWidths = useMemo(() => {
    const inner = Math.max(0, windowWidth - LIBRARY_LIST_H_PAD * 2);
    const g = spacing.md;
    const share = Math.max(0, inner - g);
    const imageW = Math.floor((share * 2) / 3);
    /** Explicit height avoids `Image` + `absoluteFill` ignoring `contain` → clipped top-left */
    const imageH = Math.floor((imageW * 9) / 16);
    return {
      imageW,
      imageH,
      metaW: Math.floor(share / 3),
      gap: g,
    };
  }, [windowWidth]);

  const getSelectionRows = useCallback(
    (story: Story) => {
      const pref = story.preference_snapshot ?? (story as any).preferences ?? null;

      const lenMap: Record<string, string> = {
        short: t('storyForm.len_short'),
        medium: t('storyForm.len_medium'),
        long: t('storyForm.len_long'),
      };

      const purposeMap: Record<string, string> = {
        'Supporting Bedtime Transition': t('storyForm.purpose_bedtime'),
        'Emotional Growth': t('storyForm.purpose_emotional'),
        'Teaching English': t('storyForm.purpose_foreign_lang'),
        'Moral Values': t('storyForm.purpose_moral'),
      };

      const conceptMap: Record<string, string> = {
        Love: t('storyForm.concept_love'),
        Sharing: t('storyForm.concept_sharing'),
        Kindness: t('storyForm.concept_kindness'),
        Patience: t('storyForm.concept_patience'),
        Courage: t('storyForm.concept_courage'),
        Honesty: t('storyForm.concept_honesty'),
        Friendship: t('storyForm.concept_friendship'),
        Responsibility: t('storyForm.concept_responsibility'),
      };

      const isModified = story.generation_origin === 'modifiye';
      const typeValue = isModified
        ? t('storyLibrary.valueCustomize')
        : t('storyLibrary.valueFromScratch');
      const goalValue = purposeMap[pref?.main_purpose ?? ''] ?? pref?.main_purpose ?? '—';
      const conceptValue =
        conceptMap[pref?.concept_value ?? ''] ?? pref?.concept_value ?? '—';
      const lengthValue = lenMap[pref?.length ?? ''] ?? pref?.length ?? '—';
      const hasNarration = story.audio_skipped !== true;
      const narrationValue = hasNarration
        ? t('storyLibrary.narrationYes')
        : t('storyLibrary.narrationNo');
      const durationMs = story.audio_duration_ms;
      const durationValue =
        !hasNarration
          ? '—'
          : durationMs != null && durationMs > 0
            ? formatNarrationDuration(durationMs)
            : '—';

      return [
        { label: t('storyLibrary.rowProductionType'), value: typeValue },
        { label: t('storyLibrary.rowPurpose'), value: goalValue },
        { label: t('storyLibrary.rowConcept'), value: conceptValue },
        { label: t('storyLibrary.rowLength'), value: lengthValue },
        { label: t('storyLibrary.rowNarration'), value: narrationValue },
        { label: t('storyLibrary.rowDuration'), value: durationValue },
      ];
    },
    [t, i18n.resolvedLanguage]
  );

  const [librarySource, setLibrarySource] = useState<LibrarySourceValue>(
    route.params?.initialSource ?? 'created',
  );

  useFocusEffect(
    useCallback(() => {
      const next = route.params?.initialSource;
      if (next) setLibrarySource(next);
    }, [route.params?.initialSource]),
  );

  /** Measure library tour targets, then start the first-visit tour once. */
  useFocusEffect(
    useCallback(() => {
      const measure = (key: LibraryTourTargetKey, node: View | null) => {
        node?.measureInWindow((x, y, width, height) => {
          if (width > 0 && height > 0) {
            registerTourTarget(key, { x, y, width, height } as TourRect);
          }
        });
      };
      const id = setTimeout(() => {
        measure('sourceToggle', sourceToggleRef.current);
        measure('favoritesFilter', favoritesFilterRef.current);
        measure('favoriteButton', cardFavoriteRef.current);
        void maybeBeginLibraryTour();
      }, 600);
      return () => clearTimeout(id);
    }, [registerTourTarget, maybeBeginLibraryTour]),
  );
  const [filterCreated, setFilterCreated] = useState<'all' | 'favorite'>('all');
  const [filterReady, setFilterReady] = useState<'all' | 'favorite'>('all');
  const [selectedProfile, setSelectedProfile] = useState<string | undefined>(undefined);
  const [selectedStory, setSelectedStory] = useState<Story | null>(null);
  const [showStoryDetailModal, setShowStoryDetailModal] = useState(false);
  const [favoriteOverridesCreated, setFavoriteOverridesCreated] = useState<Record<string, boolean>>({});
  const [readyFavorites, setReadyFavorites] = useState<Set<string>>(new Set());
  const [hiddenStoryIds, setHiddenStoryIds] = useState<Set<string>>(new Set());
  const [pendingDelete, setPendingDelete] = useState<{ storyId: string; title: string } | null>(
    null
  );

  const registerTourTarget = useLibraryTourStore((s) => s.registerTarget);
  const maybeBeginLibraryTour = useLibraryTourStore((s) => s.maybeBegin);
  const sourceToggleRef = useRef<View>(null);
  const favoritesFilterRef = useRef<View>(null);
  const cardFavoriteRef = useRef<View>(null);

  const filter = librarySource === 'created' ? filterCreated : filterReady;

  const loadStories = (refresh = false) => {
    const params = {
      profile_id: selectedProfile,
    };
    fetchStories(params);
  };

  useEffect(() => {
    if (profiles.length === 0) fetchProfiles();
  }, []);

  useEffect(() => {
    let active = true;
    void loadReadyStoryFavorites().then((set) => {
      if (active) setReadyFavorites(set);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (librarySource !== 'created') return;
    loadStories();
  }, [librarySource, selectedProfile]);

  const handleLoadMore = () => {
    if (librarySource !== 'created') return;
    if (stories.length < total && !loading) {
      loadMoreStories({
        profile_id: selectedProfile,
      });
    }
  };

  const isStoryFavorite = useCallback(
    (story: Story) => {
      if (librarySource === 'created') {
        return story.story_id in favoriteOverridesCreated
          ? favoriteOverridesCreated[story.story_id]
          : Boolean(story.is_favorite);
      }
      return readyFavorites.has(story.story_id) || Boolean(story.is_favorite);
    },
    [librarySource, favoriteOverridesCreated, readyFavorites]
  );

  const handleToggleFavoriteLocal = (story: Story) => {
    if (librarySource === 'created') {
      setFavoriteOverridesCreated((prev) => {
        const cur = story.story_id in prev ? prev[story.story_id] : Boolean(story.is_favorite);
        return { ...prev, [story.story_id]: !cur };
      });
    } else {
      setReadyFavorites((prev) => {
        const next = new Set(prev);
        if (next.has(story.story_id)) next.delete(story.story_id);
        else next.add(story.story_id);
        void persistReadyStoryFavorites(next);
        return next;
      });
    }
  };

  const handleRequestDeleteStory = (storyId: string, title: string) => {
    setPendingDelete({ storyId, title });
  };

  const handleConfirmDeleteStory = () => {
    if (!pendingDelete) return;
    const id = pendingDelete.storyId;
    setHiddenStoryIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
    setPendingDelete(null);
  };

  const listOpacityAll = useRef(new Animated.Value(1)).current;
  const listOpacityFavorite = useRef(new Animated.Value(0)).current;
  const listTranslateAll = useRef(new Animated.Value(0)).current;
  const listTranslateFavorite = useRef(new Animated.Value(0)).current;
  const listSourceOpacity = useRef(new Animated.Value(1)).current;
  const listSourceTranslateY = useRef(new Animated.Value(0)).current;
  const listSourceAnimPrimed = useRef(false);
  const prevLibrarySourceRef = useRef<LibrarySourceValue | undefined>(undefined);

  useEffect(() => {
    if (prevLibrarySourceRef.current === librarySource) {
      return;
    }
    prevLibrarySourceRef.current = librarySource;
    const f = librarySource === 'created' ? filterCreated : filterReady;
    listOpacityAll.setValue(f === 'all' ? 1 : 0);
    listOpacityFavorite.setValue(f === 'favorite' ? 1 : 0);
    listTranslateAll.setValue(0);
    listTranslateFavorite.setValue(0);
  }, [librarySource, filterCreated, filterReady]);

  /** Oluşturduklarım ↔ Hazır masallar: kart listesi fade + hafif yukarı kayma */
  useEffect(() => {
    if (!listSourceAnimPrimed.current) {
      listSourceAnimPrimed.current = true;
      return;
    }
    listSourceOpacity.setValue(0);
    listSourceTranslateY.setValue(10);
    Animated.parallel([
      Animated.spring(listSourceOpacity, {
        toValue: 1,
        friction: 7,
        tension: 120,
        useNativeDriver: true,
      }),
      Animated.spring(listSourceTranslateY, {
        toValue: 0,
        friction: 7,
        tension: 120,
        useNativeDriver: true,
      }),
    ]).start();
  }, [librarySource]);

  const { allData, favoriteData } = useMemo(() => {
    const favFor = (story: Story, source: 'created' | 'ready') => {
      if (source === 'created') {
        return story.story_id in favoriteOverridesCreated
          ? favoriteOverridesCreated[story.story_id]
          : Boolean(story.is_favorite);
      }
      return readyFavorites.has(story.story_id) || Boolean(story.is_favorite);
    };
    if (librarySource === 'created') {
      const base = stories.length > 0 ? stories : MOCK_STORIES;
      const filtered = base.filter((story) => !hiddenStoryIds.has(story.story_id) && isVisibleCreatedStory(story));
      return {
        allData: filtered,
        favoriteData: filtered.filter((s) => favFor(s, 'created')),
      };
    }
    return {
      allData: READY_STORIES,
      favoriteData: READY_STORIES.filter((s) => favFor(s, 'ready')),
    };
  }, [
    librarySource,
    stories,
    hiddenStoryIds,
    favoriteOverridesCreated,
    readyFavorites,
  ]);

  const renderStory = ({ item, index }: { item: Story; index: number }) => {
    const isMock = item.story_id.startsWith('mock-story-');
    const isReadyStory = item.story_id.startsWith('ready-');
    const isPlayableReady = isReadyStory && isBundledReadyStory(item.story_id);
    const cardImage = libraryCoverSource(item);
    const title = getStoryDisplayTitle(item, t);
    const isModified = item.generation_origin === 'modifiye';
    const tagLabel = isReadyStory
      ? t('storyLibrary.tagReady')
      : isModified
        ? t('storyLibrary.tagModified')
        : t('storyLibrary.tagNew');
    const { imageW, imageH, metaW, gap: colGap } = libraryRowColWidths;
    return (
      <>
        <TouchableOpacity
          style={styles.storyRow}
          onPress={() => {
            setSelectedStory(item);
            setShowStoryDetailModal(true);
          }}
          activeOpacity={0.85}
        >
          <View style={[styles.storyImageShadowWrap, { width: imageW, marginRight: colGap }]}>
            <View
              style={[
                styles.storyImageCol,
                {
                  width: imageW,
                  height: imageH,
                  maxWidth: imageW,
                },
              ]}
            >
              {cardImage ? (
                <Image
                  source={cardImage}
                  style={{ width: imageW, height: imageH }}
                  resizeMode="contain"
                />
              ) : null}
            </View>
          </View>
          <View style={[styles.storyMetaCol, { width: metaW }]}>
            <Text style={styles.storyTitle} numberOfLines={3}>
              {title}
            </Text>
            <View
              style={[
                styles.tagWrap,
                isReadyStory
                  ? styles.tagWrapReady
                  : isModified
                    ? styles.tagWrapModified
                    : styles.tagWrapDefault,
              ]}
            >
              <Text style={styles.tagText}>{tagLabel}</Text>
            </View>
            {!isReadyStory ? (
              <Text style={styles.storyDate}>
                {new Date(item.created_at).toLocaleDateString(dateLocale)}
              </Text>
            ) : null}
            <View style={styles.actionsRow}>
              <NeoBrutalCircleActionButton
                variant="play"
                onPress={() => {
                  if (isMock) return;
                  if (isReadyStory && !isPlayableReady) return;
                  navigation.navigate('StoryReader', {
                    storyId: item.story_id,
                    story: storyForReader(item),
                  });
                }}
                style={styles.actionBtn}
              />
              <View
                ref={index === 0 ? cardFavoriteRef : undefined}
                collapsable={false}
                style={styles.actionBtn}
              >
                <TouchableOpacity
                  onPress={() => handleToggleFavoriteLocal(item)}
                  activeOpacity={0.8}
                  hitSlop={4}
                >
                  <FavoriteIcon filled={isStoryFavorite(item)} />
                </TouchableOpacity>
              </View>
              {!isReadyStory ? (
                <TouchableOpacity
                  onPress={() => handleRequestDeleteStory(item.story_id, title)}
                  activeOpacity={0.8}
                  style={styles.actionBtn}
                >
                  <StoryDeleteIcon />
                </TouchableOpacity>
              ) : null}
            </View>
          </View>
        </TouchableOpacity>
        <View style={styles.storyDivider} />
      </>
    );
  };

  const FAVORITE_SPRING = { friction: 8, tension: 120, useNativeDriver: true as const };
  const FILTER_SLIDE = 12;

  const handleFilterPress = (key: 'all' | 'favorite') => {
    const currentFilter = librarySource === 'created' ? filterCreated : filterReady;
    if (key === currentFilter) return;
    const fromFilter = currentFilter;
    if (librarySource === 'created') {
      setFilterCreated(key);
    } else {
      setFilterReady(key);
    }
    if (fromFilter === 'all') {
      // Tümü → Favoriler: liste yukarı kayarak kaybolur, favoriler alttan gelir
      listOpacityFavorite.setValue(0);
      listTranslateFavorite.setValue(FILTER_SLIDE);
      listTranslateAll.setValue(0);
      listOpacityAll.setValue(1);
      Animated.parallel([
        Animated.spring(listOpacityAll, { ...FAVORITE_SPRING, toValue: 0 }),
        Animated.spring(listOpacityFavorite, { ...FAVORITE_SPRING, toValue: 1 }),
        Animated.spring(listTranslateAll, { ...FAVORITE_SPRING, toValue: -FILTER_SLIDE }),
        Animated.spring(listTranslateFavorite, { ...FAVORITE_SPRING, toValue: 0 }),
      ]).start();
    } else {
      // Favoriler → Tümü
      listOpacityAll.setValue(0);
      listTranslateAll.setValue(FILTER_SLIDE);
      listTranslateFavorite.setValue(0);
      listOpacityFavorite.setValue(1);
      Animated.parallel([
        Animated.spring(listOpacityAll, { ...FAVORITE_SPRING, toValue: 1 }),
        Animated.spring(listOpacityFavorite, { ...FAVORITE_SPRING, toValue: 0 }),
        Animated.spring(listTranslateAll, { ...FAVORITE_SPRING, toValue: 0 }),
        Animated.spring(listTranslateFavorite, { ...FAVORITE_SPRING, toValue: -FILTER_SLIDE }),
      ]).start();
    }
  };

  const modalStoryCover = selectedStory ? libraryCoverSource(selectedStory) : null;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Menu button — absolute positioned like HomeScreen */}
      <AnimatedMenuButton
        onPress={() => rootNav.navigate('AccountTab')}
        style={styles.menuBtn}
      />

      <VeniTokenHeaderButton />

      <View style={styles.container}>
        <LibrarySourceToggle
          value={librarySource}
          onChange={setLibrarySource}
          toggleRef={sourceToggleRef}
          sectionTitle={
            librarySource === 'created'
              ? t('storyLibrary.sectionTitleCreated')
              : t('storyLibrary.sectionTitleReady')
          }
        />

        <LibrarySourceDivider />

        {/* Filter bar — AnimatedPillButton */}
        <View style={styles.filterRow}>
          {FILTERS.map((f) => {
            const pill = (
              <AnimatedPillButton
                label={f.label}
                selected={filter === f.key}
                onPress={() => handleFilterPress(f.key as 'all' | 'favorite')}
                shadowSide="left"
                textStyle={styles.libraryFilterText}
              />
            );
            if (f.key === 'favorite') {
              return (
                <View key={f.key} ref={favoritesFilterRef} collapsable={false}>
                  {pill}
                </View>
              );
            }
            return <React.Fragment key={f.key}>{pill}</React.Fragment>;
          })}
        </View>

        <View style={styles.listWrap}>
          <Animated.View
            style={[
              styles.listSourceAnimWrap,
              {
                opacity: listSourceOpacity,
                transform: [{ translateY: listSourceTranslateY }],
              },
            ]}
          >
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              {
                opacity: listOpacityAll,
                transform: [{ translateY: listTranslateAll }],
              },
            ]}
            pointerEvents={filter === 'all' ? 'auto' : 'none'}
          >
            <FlatList
              data={allData}
              keyExtractor={(item) => `${librarySource}-all-${item.story_id}`}
              renderItem={renderStory}
              contentContainerStyle={styles.list}
              refreshControl={
                librarySource === 'created' ? (
                  <RefreshControl
                    refreshing={loading && stories.length === 0}
                    onRefresh={() => loadStories(true)}
                    tintColor={colors.primary}
                  />
                ) : undefined
              }
              onEndReached={librarySource === 'created' ? handleLoadMore : undefined}
              onEndReachedThreshold={0.3}
              ListFooterComponent={
                librarySource === 'created' && loading && stories.length > 0 ? (
                  <ActivityIndicator color={colors.primary} style={{ marginVertical: spacing.md }} />
                ) : null
              }
              ListEmptyComponent={
                librarySource === 'created' ? (
                  !loading ? (
                    <View style={styles.emptyState}>
                      <Text style={styles.emptyText}>{t('storyLibrary.emptyTitle')}</Text>
                      <Text style={styles.emptySubText}>{t('storyLibrary.emptySubCreate')}</Text>
                    </View>
                  ) : (
                    <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
                  )
                ) : (
                  <View style={styles.emptyState}>
                    <Text style={styles.emptyText}>{t('storyLibrary.emptyTitle')}</Text>
                    <Text style={styles.emptySubText}>{t('storyLibrary.emptySubCreate')}</Text>
                  </View>
                )
              }
            />
          </Animated.View>
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              {
                opacity: listOpacityFavorite,
                transform: [{ translateY: listTranslateFavorite }],
              },
            ]}
            pointerEvents={filter === 'favorite' ? 'auto' : 'none'}
          >
            <FlatList
              data={favoriteData}
              keyExtractor={(item) => `${librarySource}-fav-${item.story_id}`}
              renderItem={renderStory}
              contentContainerStyle={styles.list}
              refreshControl={
                librarySource === 'created' ? (
                  <RefreshControl
                    refreshing={loading && stories.length === 0}
                    onRefresh={() => loadStories(true)}
                    tintColor={colors.primary}
                  />
                ) : undefined
              }
              onEndReached={librarySource === 'created' ? handleLoadMore : undefined}
              onEndReachedThreshold={0.3}
              ListFooterComponent={
                librarySource === 'created' && loading && stories.length > 0 ? (
                  <ActivityIndicator color={colors.primary} style={{ marginVertical: spacing.md }} />
                ) : null
              }
              ListEmptyComponent={
                librarySource === 'created' ? (
                  !loading ? (
                    <View style={styles.emptyState}>
                      <Text style={styles.emptyText}>{t('storyLibrary.emptyTitle')}</Text>
                      <Text style={styles.emptySubText}>{t('storyLibrary.emptySubFavorite')}</Text>
                    </View>
                  ) : (
                    <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
                  )
                ) : (
                  <View style={styles.emptyState}>
                    <Text style={styles.emptyText}>{t('storyLibrary.emptyTitle')}</Text>
                    <Text style={styles.emptySubText}>{t('storyLibrary.emptyReadyFavorite')}</Text>
                  </View>
                )
              }
            />
          </Animated.View>
          </Animated.View>
        </View>
      </View>

      <NeoBrutalConfirmModal
        visible={pendingDelete !== null}
        message={
          pendingDelete
            ? t('storyLibrary.deleteStoryConfirmMessage', { title: pendingDelete.title })
            : ''
        }
        cancelLabel={t('storyForm.confirmVeniBack')}
        confirmLabel={t('profile.delete')}
        onCancel={() => setPendingDelete(null)}
        onConfirm={handleConfirmDeleteStory}
        confirmAccessibilityLabel={t('profile.delete')}
      />

      <BottomSheetModal
        visible={showStoryDetailModal}
        onClose={() => setShowStoryDetailModal(false)}
        sheetStyle={styles.modalSheet}
      >
        <TouchableOpacity
          onPress={() => setShowStoryDetailModal(false)}
          style={styles.modalCloseBtn}
          activeOpacity={0.8}
        >
          <CloseIcon size={18} />
        </TouchableOpacity>
        <Text style={styles.modalTitle}>
          {selectedStory
            ? getStoryDisplayTitle(selectedStory, t, {
                maxLen: 42,
                emptyKey: 'storyLibrary.modalFallbackTitle',
              })
            : t('storyLibrary.modalFallbackTitle')}
        </Text>
        <TouchableOpacity
          style={styles.modalImageTouchable}
          activeOpacity={0.92}
          onPress={() => {
            if (!selectedStory) return;
            setShowStoryDetailModal(false);
            if (
              selectedStory.story_id.startsWith('ready-') &&
              !isBundledReadyStory(selectedStory.story_id)
            ) {
              return;
            }
            navigation.navigate('StoryReader', {
              storyId: selectedStory.story_id,
              story: storyForReader(selectedStory),
            });
          }}
        >
          <View style={styles.modalImageFrame}>
            {modalStoryCover ? (
              <ExpoImage
                source={modalStoryCover}
                style={StyleSheet.absoluteFillObject}
                contentFit="cover"
                contentPosition="center"
              />
            ) : null}
            <View style={styles.modalPlayOverlay} pointerEvents="none">
              <ModalCoverPlayCue />
            </View>
          </View>
        </TouchableOpacity>
        <View style={styles.modalSelectionsWrap}>
          {selectedStory && getSelectionRows(selectedStory).map((row) => (
            <View key={row.label} style={styles.modalSelectionRow}>
              <Text style={styles.modalSelectionLabel}>{row.label}</Text>
              <Text style={styles.modalSelectionValue}>{row.value}</Text>
            </View>
          ))}
        </View>
      </BottomSheetModal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FAFBF7' },
  /** Below Veni token + LibrarySourceToggle — tuned for toggle + divider + filters */
  container: { flex: 1, paddingTop: 92 },

  // ── Menu button (same positioning as HomeScreen)
  menuBtn: {
    position: 'absolute',
    right: 24,
    top: 80,
    zIndex: 10,
  },
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: 26,
    gap: 22,
    marginBottom: 24,
  },
  libraryFilterText: {
    textTransform: 'capitalize',
  },

  listWrap: { flex: 1, position: 'relative' },
  listSourceAnimWrap: {
    flex: 1,
    position: 'relative',
  },
  list: { paddingHorizontal: 18, paddingBottom: spacing.xxxl },
  storyRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    width: '100%',
    paddingVertical: 10,
    paddingHorizontal: 0,
    backgroundColor: '#FAFBF7',
  },
  /** Outer shell — drop shadow (must not use `overflow: hidden` here or iOS clips the shadow) */
  storyImageShadowWrap: {
    alignSelf: 'flex-start',
    borderRadius: 8,
    backgroundColor: '#FAFBF7',
    shadowColor: '#03594D',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
    elevation: 6,
  },
  /** 16:9 frame — width + height set inline (`imageW` / `imageH`) */
  storyImageCol: {
    minWidth: 0,
    flexShrink: 0,
    overflow: 'hidden',
    backgroundColor: colors.gray100,
    borderRadius: 8,
  },
  storyDivider: {
    height: 1,
    backgroundColor: 'rgba(3,89,77,0.14)',
    marginHorizontal: 8,
    marginBottom: 8,
  },
  /** Width = (listInner - gap) * 1/3 — set inline with `libraryRowColWidths` */
  storyMetaCol: {
    minWidth: 0,
    flexShrink: 0,
    gap: 6,
    justifyContent: 'flex-start',
  },
  storyTitle: {
    fontFamily: 'MontserratAlternates_500Medium',
    fontSize: 13,
    color: '#03594D',
    lineHeight: 18,
  },
  tagWrap: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: '#03594D',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 1,
  },
  tagWrapDefault: {
    backgroundColor: '#FDF998',
  },
  tagWrapModified: {
    backgroundColor: '#FCCDDC',
  },
  tagWrapReady: {
    backgroundColor: '#FEC067',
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
    alignSelf: 'flex-start',
    marginTop: 2,
  },
  actionBtn: {
    padding: 0,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 24,
    minHeight: 24,
  },
  storyDate: {
    fontFamily: 'MontserratAlternates_400Regular',
    fontSize: 10,
    color: '#5B8F86',
  },
  emptyState: {
    alignItems: 'center',
    marginTop: spacing.xxxl,
  },
  emptyEmoji: { fontSize: 64, marginBottom: spacing.md },
  emptyText: {
    fontFamily: 'MontserratAlternates_700Bold',
    fontSize: typography.fontSize.xl,
    color: colors.primary,
    marginBottom: spacing.xs,
  },
  emptySubText: {
    fontFamily: 'MontserratAlternates_400Regular',
    fontSize: typography.fontSize.sm,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    paddingHorizontal: 22,
    paddingTop: 8,
    paddingBottom: 30,
    minHeight: 380,
    maxWidth: '100%',
    overflow: 'hidden',
  },
  modalCloseBtn: {
    alignSelf: 'flex-end',
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  modalTitle: {
    fontFamily: 'MontserratAlternates_700Bold',
    fontSize: 16,
    color: '#03594D',
    marginBottom: 12,
  },
  /** Alt seçim satırlarıyla aynı içerik genişliği (sheet `paddingHorizontal` ile hizalı) */
  modalImageTouchable: {
    width: '100%',
    marginBottom: 14,
  },
  modalImageFrame: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: colors.gray100,
  },
  modalPlayOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalPlayCueOuter: {
    paddingLeft: 2,
    paddingBottom: 2,
  },
  modalPlayCueShadow: {
    position: 'absolute',
    top: 2,
    left: 0,
    backgroundColor: MODAL_PLAY_PRIMARY,
  },
  modalPlayCueFace: {
    backgroundColor: MODAL_PLAY_FACE,
    borderWidth: 1,
    borderColor: MODAL_PLAY_PRIMARY,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSelectionsWrap: {
    gap: 8,
  },
  modalSelectionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(3,89,77,0.1)',
    paddingBottom: 6,
  },
  modalSelectionLabel: {
    fontFamily: 'MontserratAlternates_500Medium',
    fontSize: 12,
    color: '#03594D',
  },
  modalSelectionValue: {
    fontFamily: 'MontserratAlternates_400Regular',
    fontSize: 12,
    color: 'rgba(3,89,77,0.75)',
    maxWidth: '62%',
    textAlign: 'right',
  },
});
