import React, { useCallback, useMemo, useState } from 'react';
import { useTranslation, Trans } from 'react-i18next';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  Alert,
  Platform,
  Linking,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import {
  findSubscriptionPackage,
  useSubscriptionStore,
} from '../../store/subscriptionStore';
import KakaCard from '../../components/ui/KakaCard';
import AnimatedPillLgButton from '../../components/ui/AnimatedPillLgButton';
import { colors, spacing, typography, borderRadius } from '../../config/designSystem';
import { environment } from '../../config/environment';

export default function SubscriptionScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation();

  const FEATURES = useMemo(
    () => [
      t('subscription.feature1'),
      t('subscription.feature2'),
      t('subscription.feature3'),
      t('subscription.feature4'),
      t('subscription.feature5'),
      t('subscription.feature6'),
    ],
    [t],
  );

  const {
    isPremium,
    hasCreditsEntitlement,
    packages,
    fetchOfferings,
    purchasePackage,
    restorePurchases,
    presentCustomerCenter,
    loading: rcLoading,
  } = useSubscriptionStore();
  const [billing, setBilling] = useState<'monthly' | 'yearly'>('yearly');
  const [loading, setLoading] = useState(false);

  React.useEffect(() => {
    void fetchOfferings();
  }, [fetchOfferings]);

  const monthlyPkg = useMemo(() => findSubscriptionPackage(packages, 'monthly'), [packages]);
  const yearlyPkg = useMemo(() => findSubscriptionPackage(packages, 'yearly'), [packages]);

  const PLANS = useMemo(
    () =>
      [
        {
          id: 'monthly' as const,
          label: t('subscription.planMonthly'),
          price: monthlyPkg?.product.priceString ?? t('subscription.ctaMonthly'),
          sub: t('subscription.perMonth'),
          badge: null as string | null,
        },
        {
          id: 'yearly' as const,
          label: t('subscription.planYearly'),
          price: yearlyPkg?.product.priceString ?? t('subscription.ctaYearly'),
          sub: t('subscription.perYear'),
          badge: t('subscription.badgeSave'),
        },
      ],
    [monthlyPkg, t, yearlyPkg],
  );

  const selectedPkg = billing === 'yearly' ? yearlyPkg : monthlyPkg;

  const alertWebUnsupported = () =>
    Alert.alert(t('subscription.webUnsupportedTitle'), t('subscription.webUnsupportedBody'));

  const openTerms = useCallback(() => {
    void Linking.openURL(environment.legal.termsUrl);
  }, []);

  const openPrivacy = useCallback(() => {
    void Linking.openURL(environment.legal.privacyUrl);
  }, []);

  const handleSubscribe = async () => {
    if (Platform.OS === 'web') {
      alertWebUnsupported();
      return;
    }
    setLoading(true);
    try {
      const pkg = selectedPkg ?? findSubscriptionPackage(packages, billing);
      if (!pkg) {
        Alert.alert(t('storyReader.errorTitle'), t('subscription.errorGeneric'));
        return;
      }
      const ok = await purchasePackage(pkg);
      if (ok) {
        Alert.alert(t('subscription.activeTitle'), t('subscription.activeBody'));
      }
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : t('subscription.errorGeneric');
      Alert.alert(t('storyReader.errorTitle'), message);
    } finally {
      setLoading(false);
    }
  };

  const onRestore = async () => {
    if (Platform.OS === 'web') {
      alertWebUnsupported();
      return;
    }
    const result = await restorePurchases();
    if (!result.ok) {
      Alert.alert(
        t('tokenPurchase.restoreTitle'),
        result.errorMessage?.trim() || t('tokenPurchase.restoreFailed'),
      );
      return;
    }
    if (result.isPremium) {
      Alert.alert(t('subscription.activeTitle'), t('subscription.activeBody'));
    } else {
      Alert.alert(t('tokenPurchase.restoreTitle'), t('tokenPurchase.restoreSuccess'));
    }
  };

  const subscribeCta =
    selectedPkg?.product.priceString != null
      ? t('subscription.ctaBuy', { price: selectedPkg.product.priceString })
      : billing === 'monthly'
        ? t('subscription.ctaMonthly')
        : t('subscription.ctaYearly');

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.title}>{t('subscription.title')}</Text>
        <Text style={styles.subtitle}>{t('subscription.subtitle')}</Text>

        {isPremium ? (
          <KakaCard bg={colors.accent} style={styles.card}>
            <View style={styles.premiumActiveRow}>
              <Text style={styles.premiumActiveEmoji}>🎉</Text>
              <Text style={styles.premiumActiveTitle}>{t('subscription.activeTitle')}</Text>
              <Text style={styles.premiumActiveText}>{t('subscription.activeBody')}</Text>
              {__DEV__ ? (
                <Text style={styles.premiumActiveText}>
                  {hasCreditsEntitlement ? 'Credits entitlement active' : 'Credits entitlement inactive'}
                </Text>
              ) : null}
            </View>
          </KakaCard>
        ) : (
          <>
            <View style={styles.planRow}>
              {PLANS.map((plan) => (
                <TouchableOpacity
                  key={plan.id}
                  onPress={() => setBilling(plan.id)}
                  style={[styles.planCard, billing === plan.id && styles.planCardActive]}
                  activeOpacity={0.8}
                >
                  {plan.badge ? (
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>{plan.badge}</Text>
                    </View>
                  ) : null}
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

            <KakaCard style={styles.card}>
              <Text style={styles.featuresTitle}>{t('subscription.featuresTitle')}</Text>
              {FEATURES.map((f) => (
                <Text key={f} style={styles.feature}>
                  {f}
                </Text>
              ))}
            </KakaCard>

            <AnimatedPillLgButton
              title={loading || rcLoading ? t('subscription.redirecting') : subscribeCta}
              onPress={() => void handleSubscribe()}
              variant="yellow"
              fullWidth
              loading={loading || rcLoading}
              style={{ marginBottom: spacing.md }}
            />
            <AnimatedPillLgButton
              title={t('tokenPurchase.restore')}
              onPress={() => void onRestore()}
              variant="outline"
              fullWidth
              style={{ marginBottom: spacing.md }}
            />

            <Text style={styles.disclaimer}>{t('subscription.disclaimer')}</Text>
            <Trans
              parent={Text}
              style={styles.disclaimerLegal}
              i18nKey="subscription.disclaimerLegal"
              components={{
                terms: <Text style={styles.disclaimerLink} onPress={openTerms} />,
                privacy: <Text style={styles.disclaimerLink} onPress={openPrivacy} />,
              }}
            />
          </>
        )}

        {isPremium ? (
          <AnimatedPillLgButton
            title={t('subscription.manageSubscription')}
            onPress={() => {
              if (Platform.OS === 'web') {
                alertWebUnsupported();
                return;
              }
              void presentCustomerCenter();
            }}
            variant="outline"
            fullWidth
            style={{ marginBottom: spacing.md }}
          />
        ) : null}

        <AnimatedPillLgButton
          title={t('subscription.back')}
          onPress={() => navigation.goBack()}
          variant="outline"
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
    fontSize: typography.fontSize['2xl'],
    fontWeight: '900',
    color: colors.textSecondary,
    textAlign: 'center',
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
    marginBottom: spacing.sm,
  },
  disclaimerLegal: {
    fontSize: typography.fontSize.xs,
    color: colors.textTertiary,
    textAlign: 'center',
    lineHeight: 16,
    marginBottom: spacing.md,
  },
  disclaimerLink: {
    textDecorationLine: 'underline',
    color: colors.primary,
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
