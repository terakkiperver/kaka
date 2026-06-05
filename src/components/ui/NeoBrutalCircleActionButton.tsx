import React, { useRef } from 'react';
import { Animated, StyleSheet, TouchableOpacity, View, type ViewStyle } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

const TEAL = '#03594D';
const PLAY_FACE = '#FEC067';
const STOP_FACE = '#83EEA6';

/** Small neo two-layer play/stop; press shift stays within the drawn shadow offset. */
export type NeoBrutalCircleActionButtonProps = {
  variant: 'play' | 'stop';
  onPress: () => void;
  disabled?: boolean;
  style?: ViewStyle;
  accessibilityLabel?: string;
};

export default function NeoBrutalCircleActionButton({
  variant,
  onPress,
  disabled = false,
  style,
  accessibilityLabel,
}: NeoBrutalCircleActionButtonProps) {
  const anim = useRef(new Animated.Value(0)).current;

  const translateX = anim.interpolate({ inputRange: [0, 1], outputRange: [0, -1] });
  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [0, 1] });

  const onPressIn = () => {
    if (disabled) return;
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

  const faceFill = variant === 'play' ? PLAY_FACE : STOP_FACE;

  return (
    <TouchableOpacity
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      activeOpacity={1}
      disabled={disabled}
      accessibilityRole="button"
      {...(accessibilityLabel != null ? { accessibilityLabel } : {})}
      style={[styles.outer, style]}
    >
      <View style={styles.inner}>
        <Svg width={20} height={20} viewBox="0 0 20 20" style={StyleSheet.absoluteFill} pointerEvents="none">
          <Circle cx="9.375" cy="10.625" r="9.375" fill={TEAL} />
        </Svg>
        <Animated.View
          style={[
            styles.face,
            { transform: [{ translateX }, { translateY }] },
          ]}
          pointerEvents="none"
        >
          <Svg width={20} height={20} viewBox="0 0 20 20">
            <Circle cx="10.625" cy="9.375" r="8.875" fill={faceFill} stroke={TEAL} />
            {variant === 'play' ? (
              <Path
                d="M8.125 6.1376V12.6126C8.125 13.1063 8.66875 13.4063 9.0875 13.1376L14.175 9.9001C14.5625 9.65635 14.5625 9.09385 14.175 8.84385L9.0875 5.6126C8.66875 5.34385 8.125 5.64385 8.125 6.1376Z"
                fill={TEAL}
              />
            ) : (
              <Path d="M7.5 7H13V14H7.5V7Z" fill={TEAL} />
            )}
          </Svg>
        </Animated.View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  outer: {
    paddingLeft: 2,
    paddingBottom: 2,
    minWidth: 24,
    minHeight: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inner: {
    width: 20,
    height: 20,
    position: 'relative',
  },
  face: {
    ...StyleSheet.absoluteFillObject,
  },
});
