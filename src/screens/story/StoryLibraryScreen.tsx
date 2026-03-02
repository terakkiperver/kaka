import React, { useEffect, useState, useRef } from 'react';
import {
  View, Text, StyleSheet, SafeAreaView, FlatList, TouchableOpacity,
  Image, ActivityIndicator, RefreshControl, Animated,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { useStoryStore } from '../../store/storyStore';
import { useProfileStore } from '../../store/profileStore';
import { colors, spacing, typography, borderRadius } from '../../config/designSystem';
import { LibraryStackParamList, Story } from '../../types';
import AnimatedMenuButton from '../../components/ui/AnimatedMenuButton';

type Nav = StackNavigationProp<LibraryStackParamList>;

const FILTERS = [
  { key: 'all', label: 'Tümü' },
  { key: 'favorite', label: 'Favoriler' },
];

// ─── AnimatedPillButton ───────────────────────────────────────────────────────
function AnimatedPillButton({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const anim = useRef(new Animated.Value(selected ? 1 : 0)).current;

  useEffect(() => {
    Animated.spring(anim, {
      toValue: selected ? 1 : 0,
      useNativeDriver: true,
      speed: 22,
      bounciness: 9,
    }).start();
  }, [anim, selected]);

  const onPressIn = () =>
    Animated.timing(anim, { toValue: 1, duration: 90, useNativeDriver: true }).start();

  const onPressOut = () =>
    Animated.spring(anim, {
      toValue: selected ? 1 : 0,
      useNativeDriver: true,
      speed: 22,
      bounciness: 9,
    }).start();

  const translateX = anim.interpolate({ inputRange: [0, 1], outputRange: [0, -2] });
  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [0, 4] });

  return (
    <TouchableOpacity
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      activeOpacity={1}
      style={styles.pillOuter}
    >
      <View style={styles.pillShadow} />
      <Animated.View
        style={[
          styles.pillFront,
          {
            backgroundColor: selected ? '#03594D' : '#FCCDDC',
            transform: [{ translateX }, { translateY }],
          },
        ]}
      >
        <Text style={[styles.pillText, { color: selected ? '#83EEA6' : '#03594D' }]}>
          {label}
        </Text>
      </Animated.View>
    </TouchableOpacity>
  );
}

export default function StoryLibraryScreen() {
  const navigation = useNavigation<Nav>();
  const rootNav = useNavigation<any>();
  const { stories, loading, total, fetchStories, loadMoreStories, toggleFavorite } = useStoryStore();
  const { profiles, fetchProfiles } = useProfileStore();

  const [filter, setFilter] = useState<'all' | 'favorite'>('all');
  const [selectedProfile, setSelectedProfile] = useState<string | undefined>(undefined);

  const loadStories = (refresh = false) => {
    const params = {
      profile_id: selectedProfile,
      is_favorite: filter === 'favorite' ? true : undefined,
    };
    fetchStories(params);
  };

  useEffect(() => {
    if (profiles.length === 0) fetchProfiles();
  }, []);

  useEffect(() => { loadStories(); }, [filter, selectedProfile]);

  const handleLoadMore = () => {
    if (stories.length < total && !loading) {
      loadMoreStories({
        profile_id: selectedProfile,
        is_favorite: filter === 'favorite' ? true : undefined,
      });
    }
  };

  const renderStory = ({ item }: { item: Story }) => (
    <TouchableOpacity
      style={styles.storyCard}
      onPress={() => navigation.navigate('StoryReader', { storyId: item.story_id, story: item })}
      activeOpacity={0.85}
    >
      {item.cover_image_url ? (
        <Image source={{ uri: item.cover_image_url }} style={styles.storyImage} />
      ) : (
        <View style={[styles.storyImage, styles.storyImagePlaceholder]}>
          <Text style={styles.storyImageEmoji}>📖</Text>
        </View>
      )}
      <View style={styles.storyInfo}>
        <Text style={styles.storyText} numberOfLines={2}>
          {item.story_text.slice(0, 80)}...
        </Text>
        <Text style={styles.storyDate}>
          {new Date(item.created_at).toLocaleDateString('tr-TR')}
        </Text>
      </View>
      <TouchableOpacity
        onPress={() => toggleFavorite(item.story_id)}
        style={styles.favBtn}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      >
        <Text style={{ fontSize: 20 }}>{item.is_favorite ? '❤️' : '🤍'}</Text>
      </TouchableOpacity>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.safe}>
      {/* Menu button — absolute positioned like HomeScreen */}
      <AnimatedMenuButton
        onPress={() => rootNav.navigate('AccountTab')}
        style={styles.menuBtn}
      />

      <View style={styles.container}>
        {/* Title — positioned lower */}
        <View style={styles.titleBlock}>
          <Text style={styles.title}>HİKAYE KÜTÜPHANESİ</Text>
        </View>

        {/* Filter bar — AnimatedPillButton */}
        <View style={styles.filterRow}>
          {FILTERS.map((f) => (
            <AnimatedPillButton
              key={f.key}
              label={f.label}
              selected={filter === f.key}
              onPress={() => setFilter(f.key as any)}
            />
          ))}
        </View>

        {/* Profile filter */}
        {profiles.length > 1 && (
          <View style={styles.profileFilterRow}>
            <TouchableOpacity
              onPress={() => setSelectedProfile(undefined)}
              style={[styles.profileBtn, !selectedProfile && styles.profileBtnActive]}
            >
              <Text style={[styles.profileBtnText, !selectedProfile && styles.profileBtnTextActive]}>
                Tümü
              </Text>
            </TouchableOpacity>
            {profiles.map((p) => (
              <TouchableOpacity
                key={p.profile_id}
                onPress={() => setSelectedProfile(p.profile_id)}
                style={[styles.profileBtn, selectedProfile === p.profile_id && styles.profileBtnActive]}
              >
                <Text style={[styles.profileBtnText, selectedProfile === p.profile_id && styles.profileBtnTextActive]}>
                  {p.child_name}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        <FlatList
          data={stories}
          keyExtractor={(item) => item.story_id}
          renderItem={renderStory}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={loading && stories.length === 0}
              onRefresh={() => loadStories(true)}
              tintColor={colors.primary}
            />
          }
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.3}
          ListFooterComponent={loading && stories.length > 0 ? (
            <ActivityIndicator color={colors.primary} style={{ marginVertical: spacing.md }} />
          ) : null}
          ListEmptyComponent={
            !loading ? (
              <View style={styles.emptyState}>

                <Text style={styles.emptyText}>Henüz hikaye yok</Text>
                <Text style={styles.emptySubText}>
                  {filter === 'favorite' ? 'Favorilediğiniz hikaye bulunmuyor' : 'İlk hikayenizi oluşturun!'}
                </Text>
              </View>
            ) : <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
          }
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#83EEA6' },
  container: { flex: 1, paddingTop: spacing.lg },

  // ── Menu button (same positioning as HomeScreen)
  menuBtn: {
    position: 'absolute',
    right: 24,
    top: 80,
    zIndex: 10,
  },

  titleBlock: {
    paddingTop: 80,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.lg,
  },
  title: {
    fontFamily: 'MontserratAlternates_900Black',
    fontSize: typography.fontSize['2xl'],
    color: colors.primary,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
    marginBottom: spacing.md,
  },

  // ── AnimatedPillButton
  pillOuter: {
    paddingLeft: 2,
    paddingBottom: 4,
  },
  pillShadow: {
    position: 'absolute',
    top: 4,
    left: 0,
    right: 2,
    bottom: 0,
    backgroundColor: '#03594D',
    borderRadius: 999,
  },
  pillFront: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#03594D',
  },
  pillText: {
    fontFamily: 'MontserratAlternates_400Regular',
    fontSize: 13,
  },
  profileFilterRow: {
    flexDirection: 'row',
    paddingHorizontal: spacing.lg,
    gap: spacing.xs,
    marginBottom: spacing.md,
    flexWrap: 'wrap',
  },
  profileBtn: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: borderRadius.full,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: '#FFFFFF',
  },
  profileBtnActive: { borderColor: colors.primary, backgroundColor: colors.primary },
  profileBtnText: { fontFamily: 'MontserratAlternates_600SemiBold', fontSize: typography.fontSize.xs, color: colors.textSecondary },
  profileBtnTextActive: { color: '#FFFFFF' },
  list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxxl },
  storyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: borderRadius.xl,
    borderWidth: 2,
    borderColor: colors.primary,
    marginBottom: spacing.md,
    overflow: 'hidden',
    shadowColor: colors.primary,
    shadowOffset: { width: 3, height: 3 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 3,
  },
  storyImage: { width: 80, height: 80 },
  storyImagePlaceholder: { backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  storyImageEmoji: { fontSize: 32 },
  storyInfo: { flex: 1, padding: spacing.md },
  storyText: {
    fontFamily: 'MontserratAlternates_400Regular',
    fontSize: typography.fontSize.sm,
    color: colors.textPrimary,
    lineHeight: 18,
    marginBottom: spacing.xs,
  },
  storyDate: { fontFamily: 'MontserratAlternates_400Regular', fontSize: typography.fontSize.xs, color: colors.textTertiary },
  favBtn: { padding: spacing.md },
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
});
