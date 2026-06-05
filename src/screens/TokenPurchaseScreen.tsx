import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Animated,
  Easing,
  Platform,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import VeniTokenHeaderButton from '../components/ui/VeniTokenHeaderButton';
import VeniToken from '../components/ui/VeniToken';
import PackIconSvg from '../components/tokenPurchase/PackIconSvg';
import NeoBrutalPillButton, { NEO_BRUTAL_GREEN } from '../components/ui/NeoBrutalPillButton';
import BottomSheetModal from '../components/ui/BottomSheetModal';
import { voiceCloneTheme as VC } from '../screens/account/voiceClone/voiceCloneTheme';
import { RootStackParamList } from '../types';
import { useTokenStore } from '../store/tokenStore';
import {
  creditProductIdForTokenAmount,
  storeProductForCreditId,
  useSubscriptionStore,
  type CreditProductId,
} from '../store/subscriptionStore';
import { getStoryGenerationTokenCost } from '../utils/storyTokenCost';

type Nav = NativeStackNavigationProp<RootStackParamList, 'TokenPurchase'>;

const C = {
  bg: '#FAFBF7',
  primary: '#03594D',
  mint: '#83EEA6',
  amber: '#FEC067',
  primaryAlpha8: 'rgba(3,89,77,0.08)',
  primaryAlpha12: 'rgba(3,89,77,0.12)',
  primaryAlpha25: 'rgba(3,89,77,0.25)',
  primaryAlpha40: 'rgba(3,89,77,0.40)',
  primaryAlpha50: 'rgba(3,89,77,0.50)',
  primaryAlpha75: 'rgba(3,89,77,0.75)',
  white: '#FFFFFF',
  border: 'rgba(3,89,77,0.10)',
};

function CloseIcon({ size = 20, color = C.primary }: { size?: number; color?: string }) {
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

interface Pack {
  id: number;
  productId: CreditProductId;
  name: string;
  tokens: number;
  price: string;
  priceNum: number;
  popular?: boolean;
  savePct?: number;
}

interface UsageItemDef {
  icon: string;
  usageKey: string;
  tokens: number;
  iconBg: string;
}

/** Voice clone create — must match `VoiceCloneScreen` `VOICE_CLONE_VENI_COST`. */
const VOICE_CLONE_TOKEN_COST = 1;

const USAGE_DEFS: UsageItemDef[] = [
  { icon: '🎙️', usageKey: 'voiceClone', tokens: VOICE_CLONE_TOKEN_COST, iconBg: 'rgba(131,238,166,0.20)' },
  { icon: '📖', usageKey: 'shortSilent', tokens: getStoryGenerationTokenCost('short', false), iconBg: 'rgba(131,238,166,0.25)' },
  { icon: '📖', usageKey: 'midSilent', tokens: getStoryGenerationTokenCost('medium', false), iconBg: 'rgba(131,238,166,0.40)' },
  { icon: '📖', usageKey: 'longSilent', tokens: getStoryGenerationTokenCost('long', false), iconBg: 'rgba(131,238,166,0.60)' },
  { icon: '🔊', usageKey: 'shortVoice', tokens: getStoryGenerationTokenCost('short', true), iconBg: 'rgba(254,192,103,0.25)' },
  { icon: '🔊', usageKey: 'midVoice', tokens: getStoryGenerationTokenCost('medium', true), iconBg: 'rgba(254,192,103,0.50)' },
  { icon: '🔊', usageKey: 'longVoice', tokens: getStoryGenerationTokenCost('long', true), iconBg: 'rgba(254,192,103,0.75)' },
  { icon: '🗣️', usageKey: 'shortClone', tokens: getStoryGenerationTokenCost('short', true, 'low', true), iconBg: 'rgba(3,89,77,0.12)' },
  { icon: '🗣️', usageKey: 'midClone', tokens: getStoryGenerationTokenCost('medium', true, 'low', true), iconBg: 'rgba(3,89,77,0.20)' },
  { icon: '🗣️', usageKey: 'longClone', tokens: getStoryGenerationTokenCost('long', true, 'low', true), iconBg: 'rgba(3,89,77,0.30)' },
];

/** Masal uzunluğu ≈ süre — locale’den bağımsız (token info popup’ta kesin 3 / 6 / 9 dk) */
const USAGE_APPROX_MINUTES: Record<string, 3 | 6 | 9> = {
  shortSilent: 3,
  midSilent: 6,
  longSilent: 9,
  shortVoice: 3,
  midVoice: 6,
  longVoice: 9,
  shortClone: 3,
  midClone: 6,
  longClone: 9,
};

function tokenUsageRowDescription(t: TFunction, language: string | undefined, usageKey: string): string {
  const mins = USAGE_APPROX_MINUTES[usageKey];
  if (mins == null) {
    return t(`tokenPurchase.usage.${usageKey}.desc`);
  }
  const isTr = (language ?? 'en').toLowerCase().startsWith('tr');
  const time = isTr ? `~${mins} dk` : `~${mins} min`;
  const silent = usageKey.endsWith('Silent');
  const cloneNarration = usageKey.endsWith('Clone') && usageKey !== 'voiceClone';
  const prefix = silent
    ? t('tokenPurchase.usagePrefixNoNarration')
    : cloneNarration
      ? t('tokenPurchase.usagePrefixWithCloneNarration')
      : t('tokenPurchase.usagePrefixWithNarration');
  return `${prefix} · ${time}`;
}

const VENI_TOP_W = 15;
const VENI_TOP_H = Math.round((VENI_TOP_W * 41) / 34);
const VENI_BADGE_W = 14;
const VENI_BADGE_H = Math.round((VENI_BADGE_W * 41) / 34);

const PACK_CARD_VENI_W = 20;
const PACK_CARD_VENI_H = Math.round((PACK_CARD_VENI_W * 41) / 34);

/** Kapat (36px) ile Veni satırı (~41px token yüksekliği) dikey ortada */
const TOKEN_PURCHASE_CLOSE_TOP = 40;
/** Orta hizalama: close merkezi − satır yarısı */
const TOKEN_PURCHASE_VENI_TOP = TOKEN_PURCHASE_CLOSE_TOP + 18 - Math.round(41 / 2);

/** Paket seçimi değişince seçili kart + CTA içi hafif fade (ilk mount hariç). */
const PACK_SWITCH_FADE_OUT_MS = 110;
const PACK_SWITCH_FADE_IN_MS = 200;
/** Daha az sönme (daha yüksek taban = opacity “daha az” düşer). */
const PACK_SWITCH_FADE_MIN_OPACITY = 0.82;

const PACK_DEFS: {
  id: number;
  productId: CreditProductId;
  tokens: number;
  nameKey: 'pack1Name' | 'pack2Name' | 'pack3Name';
  priceKey: 'pack1Price' | 'pack2Price' | 'pack3Price';
  priceNumKey: 'pack1PriceNum' | 'pack2PriceNum' | 'pack3PriceNum';
  popular?: boolean;
}[] = [
  {
    id: 1,
    productId: 'venipack_30',
    tokens: 30,
    nameKey: 'pack1Name',
    priceKey: 'pack1Price',
    priceNumKey: 'pack1PriceNum',
  },
  {
    id: 2,
    productId: 'venipack_80',
    tokens: 80,
    nameKey: 'pack2Name',
    priceKey: 'pack2Price',
    priceNumKey: 'pack2PriceNum',
    popular: true,
  },
  {
    id: 3,
    productId: 'venipack_200',
    tokens: 200,
    nameKey: 'pack3Name',
    priceKey: 'pack3Price',
    priceNumKey: 'pack3PriceNum',
  },
];

function usePacks(t: TFunction, creditProducts: ReturnType<typeof useSubscriptionStore.getState>['creditProducts']): Pack[] {
  return useMemo(() => {
    const rows: Pack[] = PACK_DEFS.map((def) => {
      const storeProduct = storeProductForCreditId(def.productId, creditProducts);
      const fallbackNum = Number(t(`tokenPurchase.${def.priceNumKey}`));
      const priceNum =
        storeProduct && typeof storeProduct.price === 'number' && storeProduct.price > 0
          ? storeProduct.price
          : fallbackNum;
      return {
        id: def.id,
        productId: def.productId,
        name: t(`tokenPurchase.${def.nameKey}`),
        tokens: def.tokens,
        price: storeProduct?.priceString ?? t(`tokenPurchase.${def.priceKey}`),
        priceNum,
        popular: def.popular,
      };
    });

    const basePerToken = rows[0] ? rows[0].priceNum / rows[0].tokens : 0;
    return rows.map((pack, index) => {
      if (index === 0 || basePerToken <= 0) return pack;
      const perToken = pack.priceNum / pack.tokens;
      const savePct = Math.max(0, Math.round((1 - perToken / basePerToken) * 100));
      return savePct > 0 ? { ...pack, savePct } : pack;
    });
  }, [creditProducts, t]);
}

export default function TokenPurchaseScreen() {
  const { t, i18n } = useTranslation();
  const navigation = useNavigation<Nav>();
  const tokenBalance = useTokenStore((s) => s.tokenBalance);
  const purchaseCreditProductById = useSubscriptionStore((s) => s.purchaseCreditProductById);
  const restorePurchases = useSubscriptionStore((s) => s.restorePurchases);
  const refreshCreditProducts = useSubscriptionStore((s) => s.refreshCreditProducts);
  const creditProducts = useSubscriptionStore((s) => s.creditProducts);
  const rcLoading = useSubscriptionStore((s) => s.loading);
  const rcError = useSubscriptionStore((s) => s.error);

  const PACKS = usePacks(t, creditProducts);

  useEffect(() => {
    void refreshCreditProducts();
  }, [refreshCreditProducts]);
  const [selectedId, setSelectedId] = useState<number>(2);
  const [popupVisible, setPopupVisible] = useState(false);

  const packSwitchFade = useRef(new Animated.Value(1)).current;
  const skipPackSwitchFade = useRef(true);

  useEffect(() => {
    if (skipPackSwitchFade.current) {
      skipPackSwitchFade.current = false;
      return;
    }
    packSwitchFade.stopAnimation();
    packSwitchFade.setValue(1);
    Animated.sequence([
      Animated.timing(packSwitchFade, {
        toValue: PACK_SWITCH_FADE_MIN_OPACITY,
        duration: PACK_SWITCH_FADE_OUT_MS,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(packSwitchFade, {
        toValue: 1,
        duration: PACK_SWITCH_FADE_IN_MS,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [selectedId, packSwitchFade]);

  const selectedPack = PACKS.find((p) => p.id === selectedId) ?? PACKS[1];
  const afterBalance = tokenBalance + selectedPack.tokens;

  const onClose = useCallback(() => {
    navigation.goBack();
  }, [navigation]);

  const onPurchase = useCallback(async () => {
    if (Platform.OS === 'web') {
      Alert.alert(t('subscription.webUnsupportedTitle'), t('subscription.webUnsupportedBody'));
      return;
    }
    const productId =
      selectedPack.productId ?? creditProductIdForTokenAmount(selectedPack.tokens);
    if (!productId) {
      Alert.alert(t('storyReader.errorTitle'), t('subscription.errorGeneric'));
      return;
    }
    const result = await purchaseCreditProductById(productId);
    if (result.ok) {
      Alert.alert(
        t('tokenPurchase.addedTitle'),
        t('tokenPurchase.addedMessage', { count: selectedPack.tokens }),
        [{ text: t('tokenPurchase.addedOk'), onPress: () => navigation.goBack() }],
      );
      return;
    }
    const detail =
      result.errorMessage === 'WEB_IAP_UNSUPPORTED'
        ? t('subscription.webUnsupportedBody')
        : result.errorMessage?.trim() ||
          useSubscriptionStore.getState().error?.trim() ||
          rcError?.trim() ||
          t('subscription.errorGeneric');
    Alert.alert(
      result.errorMessage === 'WEB_IAP_UNSUPPORTED'
        ? t('subscription.webUnsupportedTitle')
        : t('storyReader.errorTitle'),
      detail,
    );
  }, [navigation, purchaseCreditProductById, rcError, selectedPack.productId, selectedPack.tokens, t]);

  const onRestore = useCallback(async () => {
    if (Platform.OS === 'web') {
      Alert.alert(t('subscription.webUnsupportedTitle'), t('subscription.webUnsupportedBody'));
      return;
    }
    const result = await restorePurchases();
    if (!result.ok) {
      Alert.alert(
        t('tokenPurchase.restoreTitle'),
        result.errorMessage?.trim() || t('tokenPurchase.restoreFailed'),
        [{ text: t('tokenPurchase.restoreOk') }],
      );
      return;
    }
    if (result.isPremium) {
      Alert.alert(t('subscription.activeTitle'), t('subscription.activeBody'), [
        { text: t('tokenPurchase.restoreOk') },
      ]);
      return;
    }
    Alert.alert(t('tokenPurchase.restoreTitle'), t('tokenPurchase.restoreSuccess'), [
      { text: t('tokenPurchase.restoreOk') },
    ]);
  }, [restorePurchases, t]);

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <VeniTokenHeaderButton interactive={false} absoluteTop={TOKEN_PURCHASE_VENI_TOP} zIndex={11} />
      <TouchableOpacity
        onPress={onClose}
        activeOpacity={0.75}
        accessibilityRole="button"
        accessibilityLabel={t('tokenPurchase.closeA11y')}
        style={[styles.closeBtn, { top: TOKEN_PURCHASE_CLOSE_TOP }]}
      >
        <CloseIcon size={20} />
      </TouchableOpacity>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.hero}>
          <Text style={styles.heroTitle}>{t('tokenPurchase.heroTitle')}</Text>
          <View style={styles.heroRow}>
            <Text style={styles.heroSub}>{t('tokenPurchase.heroSub')}</Text>
            <TouchableOpacity
              style={styles.infoBtn}
              onPress={() => setPopupVisible(true)}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={t('tokenPurchase.usageInfoA11y')}
            >
              <Text style={styles.infoBtnText}>i</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.packs}>
          {PACKS.map((pack) => (
            <PackCard
              key={pack.id}
              pack={pack}
              selected={selectedId === pack.id}
              onSelect={() => setSelectedId(pack.id)}
              contentOpacity={selectedId === pack.id ? packSwitchFade : undefined}
              t={t}
            />
          ))}
        </View>

        <View style={styles.summary}>
          <SummaryRow
            label={t('tokenPurchase.summaryCurrent')}
            value={t('tokenPurchase.summaryTokens', { count: tokenBalance })}
          />
          <SummaryRow
            label={t('tokenPurchase.summaryAdding')}
            value={t('tokenPurchase.summaryPlusTokens', { count: selectedPack.tokens })}
          />
          <SummaryRow
            label={t('tokenPurchase.summaryAfter')}
            value={t('tokenPurchase.summaryTokens', { count: afterBalance })}
            highlight
          />
        </View>

        <View style={styles.ctaWrap}>
          <NeoBrutalPillButton
            label={t('tokenPurchase.ctaBuy', { price: selectedPack.price })}
            onPress={() => void onPurchase()}
            disabled={rcLoading}
            loading={rcLoading}
            contentOpacity={packSwitchFade}
            leftSlot={
              <View style={styles.ctaLockWrap}>
                <View style={styles.ctaLockShackle} />
                <View style={styles.ctaLockBody} />
              </View>
            }
            fontSize={15}
            lineHeight={19}
            minHeight={52}
            paddingVertical={14}
            accessibilityLabel={t('tokenPurchase.ctaBuy', { price: selectedPack.price })}
          />
          <TouchableOpacity onPress={() => void onRestore()} activeOpacity={0.6}>
            <Animated.Text style={[styles.restoreLink, { opacity: packSwitchFade }]}>
              {t('tokenPurchase.restore')}
            </Animated.Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <TokenUsagePopup
        visible={popupVisible}
        onClose={() => setPopupVisible(false)}
        t={t}
        language={i18n.language}
      />
    </SafeAreaView>
  );
}

function PackCard({
  pack,
  selected,
  onSelect,
  contentOpacity,
  t,
}: {
  pack: Pack;
  selected: boolean;
  onSelect: () => void;
  /** Sadece seçili kartta animasyon; diğerlerinde sabit opaklık. */
  contentOpacity?: Animated.Value;
  t: TFunction;
}) {
  const perToken = (pack.priceNum / pack.tokens).toFixed(2);
  const fade = contentOpacity;

  return (
    <TouchableOpacity
      style={[
        styles.packCard,
        selected && styles.packCardSelected,
        pack.popular && !selected && styles.packCardPopular,
      ]}
      onPress={onSelect}
      activeOpacity={0.8}
    >
      {pack.popular && (
        <View style={styles.popularBadge}>
          {fade != null ? (
            <Animated.Text style={[styles.popularBadgeText, { opacity: fade }]}>
              {t('tokenPurchase.mostPopular')}
            </Animated.Text>
          ) : (
            <Text style={styles.popularBadgeText}>{t('tokenPurchase.mostPopular')}</Text>
          )}
        </View>
      )}

      <View style={[styles.radio, selected && styles.radioChecked]}>
        {selected && <View style={styles.radioInner} />}
      </View>

      <View
        style={[
          styles.packIconWrap,
          pack.id === 1 && { backgroundColor: 'rgba(252,205,220,0.5)' },
          pack.id === 2 && { backgroundColor: 'rgba(131,238,166,0.35)' },
          pack.id === 3 && { backgroundColor: 'rgba(254,192,103,0.35)' },
        ]}
      >
        {fade != null ? (
          <Animated.View style={{ opacity: fade }}>
            <PackIconSvg packId={pack.id} size={40} />
          </Animated.View>
        ) : (
          <PackIconSvg packId={pack.id} size={40} />
        )}
      </View>

      <View style={styles.packInfo}>
        {fade != null ? (
          <Animated.View style={{ opacity: fade }}>
            <Text style={styles.packName}>{pack.name}</Text>
            <View
              style={styles.packTokenRow}
              accessibilityRole="text"
              accessibilityLabel={t('tokenPurchase.packTokenA11y', { count: pack.tokens })}
            >
              <VeniToken width={PACK_CARD_VENI_W} height={PACK_CARD_VENI_H} />
              <Text style={styles.packTokenCount}>{pack.tokens}</Text>
            </View>
          </Animated.View>
        ) : (
          <>
            <Text style={styles.packName}>{pack.name}</Text>
            <View
              style={styles.packTokenRow}
              accessibilityRole="text"
              accessibilityLabel={t('tokenPurchase.packTokenA11y', { count: pack.tokens })}
            >
              <VeniToken width={PACK_CARD_VENI_W} height={PACK_CARD_VENI_H} />
              <Text style={styles.packTokenCount}>{pack.tokens}</Text>
            </View>
          </>
        )}
      </View>

      <View style={styles.packRight}>
        {fade != null ? (
          <Animated.View style={[styles.packRightFadeCol, { opacity: fade }]}>
            <Text style={styles.packPrice}>{pack.price}</Text>
            <Text style={styles.packPer}>{t('tokenPurchase.perToken', { amount: perToken })}</Text>
          </Animated.View>
        ) : (
          <View style={styles.packRightFadeCol}>
            <Text style={styles.packPrice}>{pack.price}</Text>
            <Text style={styles.packPer}>{t('tokenPurchase.perToken', { amount: perToken })}</Text>
          </View>
        )}
        {pack.savePct != null && pack.savePct > 0 ? (
          <View style={styles.saveBadge}>
            {fade != null ? (
              <Animated.Text style={[styles.saveBadgeText, { opacity: fade }]}>
                {t('tokenPurchase.savePct', { pct: pack.savePct })}
              </Animated.Text>
            ) : (
              <Text style={styles.saveBadgeText}>{t('tokenPurchase.savePct', { pct: pack.savePct })}</Text>
            )}
          </View>
        ) : null}
      </View>
    </TouchableOpacity>
  );
}

function SummaryRow({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <View style={styles.summaryRow}>
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={[styles.summaryValue, highlight && styles.summaryValueHl]}>{value}</Text>
    </View>
  );
}

function TokenUsagePopup({
  visible,
  onClose,
  t,
  language,
}: {
  visible: boolean;
  onClose: () => void;
  t: TFunction;
  language: string;
}) {
  return (
    <BottomSheetModal visible={visible} onClose={onClose} sheetStyle={styles.tokenPopupSheet}>
      <View style={styles.popupHeader}>
        <Text style={styles.popupTitle}>{t('tokenPurchase.popupTitle')}</Text>
        <TouchableOpacity style={styles.popupCloseBtn} onPress={onClose} activeOpacity={0.7}>
          <Text style={styles.popupCloseBtnText}>✕</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.popupSub}>{t('tokenPurchase.popupSub')}</Text>

      {USAGE_DEFS.map((item, index) => (
        <View
          key={item.usageKey}
          style={[styles.usageItem, index === USAGE_DEFS.length - 1 && { borderBottomWidth: 0 }]}
        >
          <View style={[styles.usageIconWrap, { backgroundColor: item.iconBg }]}>
            <Text style={styles.usageEmoji}>{item.icon}</Text>
          </View>
          <View style={styles.usageInfo}>
            <Text style={styles.usageName}>{t(`tokenPurchase.usage.${item.usageKey}.name`)}</Text>
            <Text style={styles.usageDesc}>{tokenUsageRowDescription(t, language, item.usageKey)}</Text>
          </View>
          <View style={styles.tokenBadge}>
            <VeniToken width={VENI_BADGE_W} height={VENI_BADGE_H} />
            <Text style={styles.tokenBadgeNum}>{item.tokens}</Text>
            <Text style={styles.tokenBadgeLabel}>{t('tokenPurchase.tokenWord')}</Text>
          </View>
        </View>
      ))}

      <View style={{ height: Platform.OS === 'ios' ? 24 : 16 }} />
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: VC.bg,
  },
  closeBtn: {
    position: 'absolute',
    right: 24,
    zIndex: 99,
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: { flex: 1 },
  /** Üst şerit (Veni + kapat) altında hero */
  scrollContent: {
    paddingTop: TOKEN_PURCHASE_VENI_TOP + 41 + 20,
    paddingBottom: 32,
  },

  hero: {
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 40,
    /** Alt satır (token kullanımı) ile paket listesi arası */
    paddingBottom: 40,
  },
  heroTitle: {
    fontSize: 22,
    fontFamily: 'MontserratAlternates_600SemiBold',
    color: C.primary,
    marginBottom: 6,
  },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  heroSub: {
    fontSize: 13,
    fontFamily: 'MontserratAlternates_400Regular',
    color: C.primaryAlpha50,
  },
  infoBtn: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: C.primaryAlpha8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoBtnText: {
    fontSize: 12,
    fontFamily: 'MontserratAlternates_500Medium',
    color: C.primary,
    lineHeight: 14,
  },

  packs: { paddingHorizontal: 16, gap: 8, marginBottom: 16 },

  packCard: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 12,
    /** Rozetsiz paket ile aynı yükseklik (fiyat + birim + tasarruf alanı). */
    minHeight: 90,
    backgroundColor: C.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.border,
    padding: 13,
    paddingHorizontal: 10,
    position: 'relative',
    overflow: 'hidden',
  },
  packCardSelected: {
    borderColor: C.primary,
    backgroundColor: 'rgba(3,89,77,0.04)',
  },
  packCardPopular: { borderColor: C.primaryAlpha25 },
  popularBadge: {
    position: 'absolute',
    top: 0,
    right: 14,
    backgroundColor: C.primary,
    borderBottomLeftRadius: 8,
    borderBottomRightRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  popularBadgeText: {
    fontSize: 10,
    fontFamily: 'MontserratAlternates_500Medium',
    color: C.mint,
    letterSpacing: 0.4,
  },
  radio: {
    alignSelf: 'center',
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: C.primaryAlpha25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioChecked: { borderColor: C.primary, backgroundColor: C.primaryAlpha8 },
  radioInner: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.primary },
  packIconWrap: {
    alignSelf: 'center',
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  packInfo: { flex: 1, justifyContent: 'center' },
  packName: {
    fontSize: 14,
    fontFamily: 'MontserratAlternates_500Medium',
    color: C.primary,
    marginBottom: 4,
  },
  packTokenRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  packTokenCount: {
    fontSize: 13,
    fontFamily: 'MontserratAlternates_600SemiBold',
    color: C.primaryAlpha75,
  },
  saveBadge: {
    marginTop: 6,
    alignSelf: 'flex-end',
    backgroundColor: 'rgba(131,238,166,0.35)',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  saveBadgeText: {
    fontSize: 10,
    fontFamily: 'MontserratAlternates_500Medium',
    color: C.primary,
  },
  packRight: { alignItems: 'flex-end', justifyContent: 'center' },
  packRightFadeCol: { alignItems: 'flex-end' },
  packPrice: {
    fontSize: 16,
    fontFamily: 'MontserratAlternates_500Medium',
    color: C.primary,
  },
  packPer: {
    marginTop: 2,
    fontSize: 11,
    fontFamily: 'MontserratAlternates_400Regular',
    color: C.primaryAlpha40,
  },

  summary: {
    marginHorizontal: 16,
    marginBottom: 16,
    backgroundColor: 'rgba(3,89,77,0.04)',
    borderWidth: 0.5,
    borderColor: 'rgba(3,89,77,0.10)',
    borderRadius: 12,
    padding: 12,
    paddingHorizontal: 14,
    gap: 6,
  },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  summaryLabel: {
    fontSize: 12,
    fontFamily: 'MontserratAlternates_400Regular',
    color: C.primaryAlpha50,
  },
  summaryValue: {
    fontSize: 12,
    fontFamily: 'MontserratAlternates_500Medium',
    color: C.primaryAlpha75,
  },
  summaryValueHl: { color: C.primary, fontFamily: 'MontserratAlternates_600SemiBold' },

  ctaWrap: { paddingHorizontal: 16 },
  ctaLockWrap: {
    width: 16,
    height: 18,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  ctaLockShackle: {
    width: 9,
    height: 7,
    borderWidth: 1.5,
    borderColor: NEO_BRUTAL_GREEN,
    borderBottomWidth: 0,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
  },
  ctaLockBody: {
    width: 15,
    height: 9,
    marginTop: -1,
    backgroundColor: NEO_BRUTAL_GREEN,
    borderRadius: 2,
  },
  restoreLink: {
    textAlign: 'center',
    marginTop: 12,
    fontSize: 12,
    fontFamily: 'MontserratAlternates_400Regular',
    color: C.primaryAlpha40,
  },

  tokenPopupSheet: {
    backgroundColor: C.bg,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  popupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 0.5,
    borderBottomColor: 'rgba(3,89,77,0.10)',
  },
  popupTitle: {
    fontSize: 15,
    fontFamily: 'MontserratAlternates_500Medium',
    color: C.primary,
  },
  popupCloseBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: C.primaryAlpha8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  popupCloseBtnText: {
    fontSize: 13,
    fontFamily: 'MontserratAlternates_500Medium',
    color: C.primary,
    lineHeight: 16,
  },
  popupSub: {
    fontSize: 12,
    fontFamily: 'MontserratAlternates_400Regular',
    color: C.primaryAlpha50,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 4,
    lineHeight: 18,
  },

  usageItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderBottomWidth: 0.5,
    borderBottomColor: 'rgba(3,89,77,0.07)',
  },
  usageIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  usageEmoji: { fontSize: 18 },
  usageInfo: { flex: 1 },
  usageName: {
    fontSize: 13,
    fontFamily: 'MontserratAlternates_500Medium',
    color: C.primary,
    marginBottom: 1,
  },
  usageDesc: {
    fontSize: 11,
    fontFamily: 'MontserratAlternates_400Regular',
    color: C.primaryAlpha50,
  },
  tokenBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: C.primaryAlpha8,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  tokenBadgeNum: {
    fontSize: 14,
    fontFamily: 'MontserratAlternates_500Medium',
    color: C.primary,
  },
  tokenBadgeLabel: {
    fontSize: 10,
    fontFamily: 'MontserratAlternates_400Regular',
    color: C.primaryAlpha50,
  },
});
