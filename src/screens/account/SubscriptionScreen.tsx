import React, { useState } from 'react';
import {
  View, Text, StyleSheet, SafeAreaView, ScrollView, TouchableOpacity, Linking, Alert,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useStoryStore } from '../../store/storyStore';
import KakaCard from '../../components/ui/KakaCard';
import KakaButton from '../../components/ui/KakaButton';
import { colors, spacing, typography, borderRadius } from '../../config/designSystem';
import { subscriptionsApi } from '../../lib/api';

const PLANS = [
  {
    id: 'monthly',
    label: 'Aylık',
    price: '₺49',
    sub: 'aylık',
    badge: null,
  },
  {
    id: 'yearly',
    label: 'Yıllık',
    price: '₺399',
    sub: 'yıllık',
    badge: '%30 tasarruf',
  },
];

const FEATURES = [
  '✅ Sınırsız hikaye oluşturma',
  '✅ AI kapak görseli',
  '✅ Sesli okuma (TTS)',
  '✅ Hikaye paylaşımı',
  '✅ Masallara özel sayfalar',
  '✅ Öncelikli destek',
];

export default function SubscriptionScreen() {
  const navigation = useNavigation();
  const { subscription, fetchSubscription } = useStoryStore();
  const [billing, setBilling] = useState<'monthly' | 'yearly'>('yearly');
  const [loading, setLoading] = useState(false);

  const handleSubscribe = async () => {
    setLoading(true);
    try {
      const res = await subscriptionsApi.checkout('premium', billing);
      const { checkout_url } = res.data;
      const supported = await Linking.canOpenURL(checkout_url);
      if (supported) {
        await Linking.openURL(checkout_url);
        setTimeout(() => fetchSubscription(), 3000);
      } else {
        Alert.alert('Hata', 'Ödeme sayfası açılamadı');
      }
    } catch (e: any) {
      Alert.alert('Hata', e?.response?.data?.message ?? 'Bir hata oluştu');
    } finally {
      setLoading(false);
    }
  };

  const isPremium = subscription?.tier === 'premium';

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.title}>⭐ Premium</Text>
        <Text style={styles.subtitle}>Çocuğunuz için sınırsız masal dünyası</Text>

        {isPremium ? (
          <KakaCard bg={colors.accent} style={styles.card}>
            <View style={styles.premiumActiveRow}>
              <Text style={styles.premiumActiveEmoji}>🎉</Text>
              <Text style={styles.premiumActiveTitle}>Premium Aktif!</Text>
              <Text style={styles.premiumActiveText}>
                Sınırsız hikaye oluşturabilirsiniz. Teşekkürler!
              </Text>
            </View>
          </KakaCard>
        ) : (
          <>
            {/* Plan selector */}
            <View style={styles.planRow}>
              {PLANS.map((plan) => (
                <TouchableOpacity
                  key={plan.id}
                  onPress={() => setBilling(plan.id as any)}
                  style={[styles.planCard, billing === plan.id && styles.planCardActive]}
                  activeOpacity={0.8}
                >
                  {plan.badge && (
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>{plan.badge}</Text>
                    </View>
                  )}
                  <Text style={[styles.planLabel, billing === plan.id && styles.planLabelActive]}>
                    {plan.label}
                  </Text>
                  <Text style={[styles.planPrice, billing === plan.id && styles.planPriceActive]}>
                    {plan.price}
                  </Text>
                  <Text style={styles.planSub}>{plan.sub}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Features */}
            <KakaCard style={styles.card}>
              <Text style={styles.featuresTitle}>Premium özellikler</Text>
              {FEATURES.map((f) => (
                <Text key={f} style={styles.feature}>{f}</Text>
              ))}
            </KakaCard>

            <KakaButton
              title={loading ? 'Yönlendiriliyor...' : `${billing === 'monthly' ? '₺49/ay' : '₺399/yıl'} — Premium'a Geç`}
              onPress={handleSubscribe}
              variant="yellow"
              size="lg"
              fullWidth
              loading={loading}
              style={{ marginBottom: spacing.md }}
            />

            <Text style={styles.disclaimer}>
              Ödeme iyzico / PayTR güvencesiyle gerçekleştirilir. İstediğiniz zaman iptal edebilirsiniz.
            </Text>
          </>
        )}

        <KakaButton
          title="← Geri Dön"
          onPress={() => navigation.goBack()}
          variant="outline"
          size="md"
          style={{ alignSelf: 'center', marginTop: spacing.md }}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bgPink },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  title: {
    fontSize: typography.fontSize['3xl'],
    fontWeight: '900',
    color: colors.primary,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: spacing.xs,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: typography.fontSize.base,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.xl,
  },
  planRow: { flexDirection: 'row', gap: spacing.md, marginBottom: spacing.xl },
  planCard: {
    flex: 1,
    borderRadius: borderRadius['2xl'],
    borderWidth: 2.5,
    borderColor: colors.border,
    padding: spacing.lg,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    shadowColor: colors.primary,
    shadowOffset: { width: 3, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 0,
    elevation: 3,
    position: 'relative',
  },
  planCardActive: {
    borderColor: colors.primary,
    backgroundColor: colors.accent,
    shadowOpacity: 1,
  },
  badge: {
    position: 'absolute',
    top: -12,
    backgroundColor: colors.primary,
    borderRadius: borderRadius.full,
    paddingVertical: 2,
    paddingHorizontal: spacing.sm,
  },
  badgeText: { color: '#FFFFFF', fontSize: typography.fontSize.xs, fontWeight: '700' },
  planLabel: {
    fontSize: typography.fontSize.base,
    fontWeight: '700',
    color: colors.textSecondary,
    marginBottom: spacing.xs,
    marginTop: spacing.sm,
  },
  planLabelActive: { color: colors.primary },
  planPrice: {
    fontSize: typography.fontSize['3xl'],
    fontWeight: '900',
    color: colors.textSecondary,
  },
  planPriceActive: { color: colors.primary },
  planSub: { fontSize: typography.fontSize.sm, color: colors.textTertiary },
  card: { marginBottom: spacing.xl },
  featuresTitle: {
    fontSize: typography.fontSize.lg,
    fontWeight: '700',
    color: colors.primary,
    marginBottom: spacing.md,
  },
  feature: {
    fontSize: typography.fontSize.base,
    color: colors.textPrimary,
    marginBottom: spacing.sm,
    lineHeight: 22,
  },
  disclaimer: {
    fontSize: typography.fontSize.xs,
    color: colors.textTertiary,
    textAlign: 'center',
    lineHeight: 16,
  },
  premiumActiveRow: { alignItems: 'center', paddingVertical: spacing.lg },
  premiumActiveEmoji: { fontSize: 64, marginBottom: spacing.md },
  premiumActiveTitle: {
    fontSize: typography.fontSize['2xl'],
    fontWeight: '900',
    color: colors.primary,
    marginBottom: spacing.sm,
  },
  premiumActiveText: {
    fontSize: typography.fontSize.base,
    color: colors.textSecondary,
    textAlign: 'center',
  },
});
