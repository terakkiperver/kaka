import React, { forwardRef, useCallback } from 'react';
import { View, Pressable, StyleSheet, Alert } from 'react-native';
import Svg, { Text as SvgText } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { CommonActions, useNavigation } from '@react-navigation/native';
import VeniToken from './VeniToken';
import { useTokenStore } from '../../store/tokenStore';

const TOKEN_BALANCE_FONT = 'MontserratAlternates_700Bold';

function TokenBalanceDisplay({ value }: { value: number }) {
  const s = String(value);
  const w = Math.max(28, s.length * 15 + 6);
  const h = 32;
  return (
    <Svg width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
      <SvgText
        x={1}
        y={24}
        fontSize={20}
        fontWeight="700"
        fill="#FEC067"
        stroke="#03594D"
        strokeWidth={0.5}
        fontFamily={TOKEN_BALANCE_FONT}
      >
        {s}
      </SvgText>
    </Svg>
  );
}

export type VeniTokenHeaderButtonProps = {
  /** Distance from top of parent (use with SafeAreaView `edges={['top']}` like Home). Default 88. */
  absoluteTop?: number;
  /** Default 12; use higher e.g. 30 on StoryReader so the chip stays above the player chrome. */
  zIndex?: number;
  /** When false, same layout as header chip but not pressable (e.g. Token Purchase screen). */
  interactive?: boolean;
};

/**
 * Home ile aynı konumda Veni token + bakiye; TokenPurchase’a gider.
 * Ekran RootStack’te (VoiceClone / ana akış ile aynı fade, tab bar yok).
 */
const VeniTokenHeaderButton = forwardRef<View, VeniTokenHeaderButtonProps>(function VeniTokenHeaderButton(
  { absoluteTop = 88, zIndex = 12, interactive = true },
  ref,
) {
  const { t } = useTranslation();
  const navigation = useNavigation();
  const tokenBalance = useTokenStore((s) => s.tokenBalance);
  const addTokens = useTokenStore((s) => s.addTokens);
  const hydrate = useTokenStore((s) => s.hydrate);

  const onPress = useCallback(() => {
    navigation.dispatch(CommonActions.navigate({ name: 'TokenPurchase' }));
  }, [navigation]);

  const onLongPress = useCallback(() => {
    if (!__DEV__) return;
    void (async () => {
      await addTokens(50);
      await hydrate();
      Alert.alert('Dev', `Added 50 Veni tokens. Balance: ${useTokenStore.getState().tokenBalance}`);
    })();
  }, [addTokens, hydrate]);

  const row = (
    <>
      <VeniToken />
      <TokenBalanceDisplay value={tokenBalance} />
    </>
  );

  return (
    <View
      style={[styles.veniTokenWrap, { top: absoluteTop, zIndex }]}
      pointerEvents="box-none"
    >
      {interactive ? (
        <Pressable
          ref={ref}
          collapsable={false}
          style={styles.veniTokenRow}
          onPress={onPress}
          onLongPress={onLongPress}
          delayLongPress={500}
          accessibilityRole="button"
          accessibilityLabel={`${t('home.veniTokenA11y')} ${tokenBalance}`}
          hitSlop={12}
        >
          {row}
        </Pressable>
      ) : (
        <View
          ref={ref}
          collapsable={false}
          style={styles.veniTokenRow}
          accessibilityRole="text"
          accessibilityLabel={`${tokenBalance}`}
        >
          {row}
        </View>
      )}
    </View>
  );
});

export default VeniTokenHeaderButton;

const styles = StyleSheet.create({
  veniTokenWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    overflow: 'visible',
  },
  veniTokenRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    /** Matches home header layout; on row so tour `measureInWindow` aligns with visuals. */
    transform: [{ translateX: 22 }],
  },
});
