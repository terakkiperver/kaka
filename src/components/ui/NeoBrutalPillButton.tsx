import React, { useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  ActivityIndicator,
  type ViewStyle,
  type TextStyle,
} from 'react-native';

export const NEO_BRUTAL_GREEN = '#03594D';
export const NEO_BRUTAL_YELLOW = '#FFFF95';

export type NeoBrutalPillButtonProps = {
  label: string;
  onPress: () => void;
  accessibilityLabel?: string;
  /** Fixed width; omit for full width in parent */
  width?: number;
  style?: ViewStyle;
  leftSlot?: React.ReactNode;
  numberOfLines?: number;
  fontSize?: number;
  lineHeight?: number;
  minHeight?: number;
  paddingVertical?: number;
  textStyle?: TextStyle;
  /** Pill face fill; default yellow */
  backgroundColor?: string;
  disabled?: boolean;
  /** Shows spinner; blocks press */
  loading?: boolean;
  /** Fades label + leftSlot only; pill chrome stays solid */
  contentOpacity?: Animated.Value;
};

export default function NeoBrutalPillButton({
  label,
  onPress,
  accessibilityLabel,
  width,
  style,
  leftSlot,
  numberOfLines = 1,
  fontSize = 12,
  lineHeight,
  minHeight = 40,
  paddingVertical = 8,
  textStyle,
  backgroundColor = NEO_BRUTAL_YELLOW,
  disabled = false,
  loading = false,
  contentOpacity,
}: NeoBrutalPillButtonProps) {
  const anim = useRef(new Animated.Value(0)).current;
  const tx = anim.interpolate({ inputRange: [0, 1], outputRange: [0, -2] });
  const ty = anim.interpolate({ inputRange: [0, 1], outputRange: [0, 4] });
  const blocked = disabled || loading;
  const showDisabledLook = disabled && !loading;
  const onPressIn = () => {
    if (blocked) return;
    Animated.timing(anim, { toValue: 1, duration: 90, useNativeDriver: true }).start();
  };
  const onPressOut = () => {
    if (blocked) return;
    Animated.spring(anim, { toValue: 0, useNativeDriver: true, speed: 22, bounciness: 9 }).start();
  };

  return (
    <TouchableOpacity
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      activeOpacity={1}
      disabled={blocked}
      style={[
        styles.outer,
        width != null ? { width } : styles.outerStretch,
        showDisabledLook && styles.outerDisabled,
        style,
      ]}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: blocked }}
    >
      <View style={styles.shadow} />
      <Animated.View
        style={[
          styles.front,
          leftSlot && !loading ? styles.frontRow : null,
          {
            minHeight,
            paddingVertical,
            backgroundColor,
            transform: [{ translateX: tx }, { translateY: ty }],
          },
        ]}
      >
        {loading ? (
          <ActivityIndicator color={NEO_BRUTAL_GREEN} />
        ) : contentOpacity != null ? (
          <Animated.View
            style={[
              leftSlot ? styles.frontRow : null,
              { opacity: contentOpacity },
              !leftSlot ? styles.contentOpacityCenter : null,
            ]}
          >
            {leftSlot}
            <Text
              style={[
                styles.label,
                leftSlot ? styles.labelWithIcon : null,
                { fontSize, lineHeight: lineHeight ?? Math.round(fontSize * 1.2) },
                textStyle,
              ]}
              numberOfLines={numberOfLines}
            >
              {label}
            </Text>
          </Animated.View>
        ) : (
          <>
            {leftSlot}
            <Text
              style={[
                styles.label,
                leftSlot ? styles.labelWithIcon : null,
                { fontSize, lineHeight: lineHeight ?? Math.round(fontSize * 1.2) },
                textStyle,
              ]}
              numberOfLines={numberOfLines}
            >
              {label}
            </Text>
          </>
        )}
      </Animated.View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  outer: {
    paddingLeft: 2,
    paddingBottom: 4,
  },
  outerStretch: {
    alignSelf: 'stretch',
  },
  outerDisabled: {
    opacity: 0.48,
  },
  shadow: {
    position: 'absolute',
    top: 4,
    left: 0,
    right: 2,
    bottom: 0,
    borderRadius: 999,
    backgroundColor: NEO_BRUTAL_GREEN,
  },
  front: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: NEO_BRUTAL_GREEN,
  },
  frontRow: {
    flexDirection: 'row',
    gap: 8,
  },
  label: {
    fontFamily: 'MontserratAlternates_600SemiBold',
    color: NEO_BRUTAL_GREEN,
    textAlign: 'center',
    flexShrink: 1,
  },
  labelWithIcon: {
    textAlign: 'left',
  },
  contentOpacityCenter: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
