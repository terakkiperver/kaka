import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, SafeAreaView, ScrollView, Image,
  TouchableOpacity, Alert, ActivityIndicator, TextInput,
} from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { useStoryStore } from '../../store/storyStore';
import KakaButton from '../../components/ui/KakaButton';
import { colors, spacing, typography, borderRadius } from '../../config/designSystem';
import { HomeStackParamList } from '../../types';

type Nav = StackNavigationProp<HomeStackParamList>;
type Route = RouteProp<HomeStackParamList, 'StoryReader'>;

export default function StoryReaderScreen() {
  const navigation = useNavigation<Nav>();
  const { params } = useRoute<Route>();
  const { fetchStory, toggleFavorite, deleteStory, quotaExceeded, clearError } = useStoryStore();

  const [story, setStory] = useState(params.story ?? null);
  const [loading, setLoading] = useState(!params.story);
  const [deleting, setDeleting] = useState(false);
  const [showDeleteInput, setShowDeleteInput] = useState(false);
  const [deletePasscode, setDeletePasscode] = useState('');

  useEffect(() => {
    if (params.storyId === 'quota') return;
    if (!params.story) {
      setLoading(true);
      fetchStory(params.storyId).then((s) => {
        setStory(s);
        setLoading(false);
      });
    }
  }, [params.storyId]);

  const handleFavorite = async () => {
    if (!story) return;
    await toggleFavorite(story.story_id);
    setStory((s) => s ? { ...s, is_favorite: !s.is_favorite } : s);
  };

  const handleDeleteConfirm = async () => {
    if (!deletePasscode.trim() || !story) return;
    setDeleting(true);
    const ok = await deleteStory(story.story_id, deletePasscode.trim());
    setDeleting(false);
    setDeletePasscode('');
    setShowDeleteInput(false);
    if (ok) {
      navigation.goBack();
    } else {
      Alert.alert('Hata', 'Silme başarısız. Şifreyi kontrol edin.');
    }
  };

  // Quota exceeded screen
  if (params.storyId === 'quota' || quotaExceeded) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.quotaContainer}>
          <Text style={styles.quotaEmoji}>⭐</Text>
          <Text style={styles.quotaTitle}>Hikaye Limitine Ulaştınız</Text>
          <Text style={styles.quotaText}>
            Ücretsiz planda aylık 5 hikaye oluşturabilirsiniz.
            Sınırsız hikaye için Premium'a geçin!
          </Text>
          <KakaButton
            title="Premium'a Geç"
            onPress={() => {
              clearError();
              navigation.navigate('Home' as any);
            }}
            variant="yellow"
            size="lg"
            style={{ marginTop: spacing.xl }}
          />
          <KakaButton
            title="Geri Dön"
            onPress={() => { clearError(); navigation.goBack(); }}
            variant="outline"
            size="md"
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
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Hikaye yükleniyor...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!story) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Hikaye bulunamadı</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Header row */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>📚 Hikayeniz</Text>
          <TouchableOpacity onPress={handleFavorite} style={styles.favBtn}>
            <Text style={styles.favBtnText}>
              {story.is_favorite ? '❤️' : '🤍'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Cover Image */}
        {story.cover_image_url ? (
          <View style={styles.imageContainer}>
            <Image
              source={{ uri: story.cover_image_url }}
              style={styles.coverImage}
              resizeMode="cover"
            />
          </View>
        ) : (
          <View style={[styles.imageContainer, styles.imagePlaceholder]}>
            <Text style={styles.imagePlaceholderEmoji}>🌙</Text>
            <Text style={styles.imagePlaceholderText}>Kapak resmi oluşturuluyor...</Text>
          </View>
        )}

        {/* Audio Player */}
        {story.audio_url && (
          <View style={styles.audioCard}>
            <Text style={styles.audioTitle}>🎧 Hikayenizi Dinleyin</Text>
            <Text style={styles.audioHint}>Ses oynatıcı yakında eklenecek</Text>
          </View>
        )}

        {/* Story Text */}
        <View style={styles.storyTextContainer}>
          <Text style={styles.storyText}>{story.story_text}</Text>
        </View>

        {/* Actions */}
        <View style={styles.actions}>
          <KakaButton
            title="Yeni Hikaye Oluştur"
            onPress={() => navigation.navigate('Home')}
            variant="yellow"
            size="md"
            style={{ flex: 1 }}
          />
          <KakaButton
            title={story.is_favorite ? '❤️ Favoride' : '🤍 Favori'}
            onPress={handleFavorite}
            variant="accent"
            size="md"
            style={{ flex: 1 }}
          />
        </View>

        {showDeleteInput ? (
          <View style={styles.deleteCard}>
            <Text style={styles.deleteCardTitle}>Hikayeyi Sil</Text>
            <Text style={styles.deleteCardSub}>Silmek için ebeveyn şifrenizi girin</Text>
            <TextInput
              style={styles.deletePasscodeInput}
              value={deletePasscode}
              onChangeText={setDeletePasscode}
              placeholder="Şifre"
              placeholderTextColor={colors.textTertiary}
              secureTextEntry
              autoFocus
            />
            <View style={styles.deleteActions}>
              <KakaButton
                title="İptal"
                onPress={() => { setShowDeleteInput(false); setDeletePasscode(''); }}
                variant="outline"
                size="sm"
                style={{ flex: 1 }}
              />
              <KakaButton
                title={deleting ? 'Siliniyor...' : 'Sil'}
                onPress={handleDeleteConfirm}
                variant="outline"
                size="sm"
                loading={deleting}
                style={{ flex: 1, borderColor: colors.error }}
                textStyle={{ color: colors.error }}
              />
            </View>
          </View>
        ) : (
          <KakaButton
            title="🗑 Hikayeyi Sil"
            onPress={() => setShowDeleteInput(true)}
            variant="outline"
            size="sm"
            style={{ alignSelf: 'center', borderColor: colors.error }}
            textStyle={{ color: colors.error }}
          />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bgPink },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  headerTitle: {
    fontSize: typography.fontSize['2xl'],
    fontWeight: '900',
    color: colors.primary,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  favBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  favBtnText: { fontSize: 22 },
  imageContainer: {
    width: '100%',
    height: 220,
    borderRadius: borderRadius['2xl'],
    borderWidth: 2.5,
    borderColor: colors.primary,
    overflow: 'hidden',
    marginBottom: spacing.lg,
    shadowColor: colors.primary,
    shadowOffset: { width: 4, height: 5 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 5,
  },
  coverImage: { width: '100%', height: '100%' },
  imagePlaceholder: {
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  imagePlaceholderEmoji: { fontSize: 48, marginBottom: spacing.sm },
  imagePlaceholderText: {
    fontSize: typography.fontSize.sm,
    color: colors.textSecondary,
    fontStyle: 'italic',
  },
  audioCard: {
    backgroundColor: colors.primary,
    borderRadius: borderRadius['2xl'],
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  audioTitle: {
    fontSize: typography.fontSize.lg,
    fontWeight: '700',
    color: colors.bgPink,
    marginBottom: spacing.xs,
  },
  audioHint: { fontSize: typography.fontSize.sm, color: 'rgba(252,205,220,0.7)' },
  storyTextContainer: {
    backgroundColor: 'rgba(130,237,166,0.2)',
    borderRadius: borderRadius['2xl'],
    borderLeftWidth: 4,
    borderLeftColor: colors.primary,
    padding: spacing.xl,
    marginBottom: spacing.xl,
  },
  storyText: {
    fontSize: typography.fontSize.base,
    lineHeight: 26,
    color: colors.textPrimary,
  },
  actions: { flexDirection: 'row', gap: spacing.md, marginBottom: spacing.md },
  deleteCard: {
    backgroundColor: '#FEE2E2',
    borderRadius: borderRadius.xl,
    borderWidth: 1.5,
    borderColor: colors.error,
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  deleteCardTitle: {
    fontSize: typography.fontSize.base,
    fontWeight: '700',
    color: colors.error,
    marginBottom: spacing.xs,
  },
  deleteCardSub: {
    fontSize: typography.fontSize.sm,
    color: colors.textSecondary,
    marginBottom: spacing.md,
  },
  deletePasscodeInput: {
    backgroundColor: '#FFFFFF',
    borderRadius: borderRadius.md,
    borderWidth: 1.5,
    borderColor: colors.error,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: typography.fontSize.base,
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },
  deleteActions: { flexDirection: 'row', gap: spacing.sm },
  loadingContainer: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  loadingText: {
    fontSize: typography.fontSize.base,
    color: colors.textSecondary,
    marginTop: spacing.md,
  },
  quotaContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  quotaEmoji: { fontSize: 64, marginBottom: spacing.lg },
  quotaTitle: {
    fontSize: typography.fontSize['2xl'],
    fontWeight: '800',
    color: colors.primary,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  quotaText: {
    fontSize: typography.fontSize.base,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 24,
  },
});
