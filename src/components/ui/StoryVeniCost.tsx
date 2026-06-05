import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet } from 'react-native';
import Svg, { Text as SvgText } from 'react-native-svg';
import VeniToken from './VeniToken';

const DIGIT_FONT = 'MontserratAlternates_700Bold';

function CostDigits({ value }: { value: number }) {
  const s = String(Math.max(0, Math.floor(value)));
  const w = Math.max(22, s.length * 16 + 4);
  const h = 36;
  return (
    <Svg width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
      <SvgText
        x={2}
        y={26}
        fontSize={22}
        fontWeight="700"
        fill="#FEC067"
        stroke="#03594D"
        strokeWidth={0.5}
        fontFamily={DIGIT_FONT}
      >
        {s}
      </SvgText>
    </Svg>
  );
}

/** Masal formu: ileri/geri FAB’larının arasında — sayı + Veni ikonu (header ile aynı görsel dil). */
export default function StoryVeniCost({ amount }: { amount: number }) {
  const scale = useRef(new Animated.Value(1)).current;
  const opacity = useRef(new Animated.Value(1)).current;
  const didMount = useRef(false);

  useEffect(() => {
    if (!didMount.current) {
      didMount.current = true;
      return;
    }
    scale.stopAnimation();
    opacity.stopAnimation();
    scale.setValue(1);
    opacity.setValue(1);
    Animated.sequence([
      Animated.parallel([
        Animated.timing(scale, {
          toValue: 0.88,
          duration: 85,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.55,
          duration: 70,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
      Animated.parallel([
        Animated.spring(scale, {
          toValue: 1,
          friction: 6,
          tension: 120,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 130,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
    ]).start();
  }, [amount, scale, opacity]);

  return (
    <Animated.View
      style={[
        styles.row,
        {
          opacity,
          transform: [{ scale }],
        },
      ]}
      pointerEvents="none"
      accessibilityLabel={`${amount} Veni`}
    >
      <CostDigits value={amount} />
      <VeniToken width={30} height={36} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',

  },
});
