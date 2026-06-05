import React, { useRef } from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  StyleSheet,
  Text,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { colors } from '../../config/designSystem';

type Variant = 'primary' | 'accent' | 'yellow' | 'purple' | 'outline' | 'ghost';

type Props = {
  title: string;
  onPress: () => void;
  variant?: Variant;
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
  textStyle?: TextStyle;
  fullWidth?: boolean;
};

const variantStyles: Record<Variant, { bg: string; text: string; border?: string }> = {
  primary: { bg: colors.primary, text: '#FFFFFF' },
  accent: { bg: colors.accent, text: colors.primary },
  yellow: { bg: colors.yellow, text: colors.primary },
  purple: { bg: colors.purple, text: colors.primary },
  outline: { bg: 'transparent', text: colors.primary, border: colors.primary },
  ghost: { bg: 'transparent', text: colors.primary },
};

/**
 * Large neo-brutal pill button variant for CTA rows.
 * Typography is fixed to 15px / 600 as requested.
 */
export default function AnimatedPillLgButton({
  title,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  style,
  textStyle,
  fullWidth = false,
}: Props) {
  const vs = variantStyles[variant];
  const blocked = disabled || loading;
  const anim = useRef(new Animated.Value(0)).current;

  const onPressIn = () => {
    if (blocked) return;
    Animated.timing(anim, { toValue: 1, duration: 90, useNativeDriver: true }).start();
  };
  const onPressOut = () => {
    Animated.spring(anim, {
      toValue: 0,
      useNativeDriver: true,
      speed: 22,
      bounciness: 9,
    }).start();
  };

  const tx = anim.interpolate({ inputRange: [0, 1], outputRange: [0, -2] });
  const ty = anim.interpolate({ inputRange: [0, 1], outputRange: [0, 4] });

  return (
    <Pressable
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      disabled={blocked}
      style={[
        styles.outer,
        fullWidth ? styles.outerStretch : null,
        disabled ? styles.outerDisabled : null,
        style,
      ]}
    >
      <Animated.View style={styles.shadow} />
      <Animated.View
        style={[
          styles.front,
          {
            backgroundColor: disabled ? colors.gray300 : vs.bg,
            borderColor: vs.border ?? colors.primary,
            borderWidth: vs.border ? 2 : 1,
            transform: [{ translateX: tx }, { translateY: ty }],
          },
        ]}
      >
        {loading ? (
          <ActivityIndicator size="small" color={vs.text} />
        ) : (
          <Text
            style={[
              styles.label,
              { color: disabled ? colors.gray500 : vs.text },
              textStyle,
            ]}
          >
            {title}
          </Text>
        )}
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  outer: {
    paddingLeft: 2,
    paddingBottom: 4,
    alignSelf: 'flex-start',
  },
  outerStretch: {
    alignSelf: 'stretch',
  },
  outerDisabled: {
    opacity: 0.75,
  },
  shadow: {
    position: 'absolute',
    top: 4,
    left: 0,
    right: 2,
    bottom: 0,
    borderRadius: 999,
    backgroundColor: colors.primary,
  },
  front: {
    minHeight: 44,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontFamily: 'MontserratAlternates_600SemiBold',
    fontSize: 15,
    textAlign: 'center',
  },
});

