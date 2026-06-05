import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, TouchableOpacity, ViewStyle } from 'react-native';
import Svg, { Rect, Line } from 'react-native-svg';

// Neo-brutalist menu button with a spring press animation.
// Resting: front face offset +4 right and -3 up from the shadow.
// Pressed:  front face shifts (-4, +3) to sit flush on the shadow.

interface Props {
  onPress: () => void;
  style?: ViewStyle;
  selected?: boolean;
  accessibilityLabel?: string;
}

export default function AnimatedMenuButton({
  onPress,
  style,
  selected = false,
  accessibilityLabel,
}: Props) {
  const anim = useRef(new Animated.Value(selected ? 1 : 0)).current;

  useEffect(() => {
    Animated.spring(anim, {
      toValue: selected ? 1 : 0,
      useNativeDriver: true,
      speed: 22,
      bounciness: 9,
    }).start();
  }, [anim, selected]);

  const handlePressIn = () => {
    Animated.timing(anim, { toValue: 1, duration: 90, useNativeDriver: true }).start();
  };

  const handlePressOut = () => {
    Animated.spring(anim, {
      toValue: selected ? 1 : 0,
      useNativeDriver: true,
      speed: 22,
      bounciness: 9,
    }).start();
  };

  const translateX = anim.interpolate({ inputRange: [0, 1], outputRange: [0, -4] });
  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [0, 3] });

  return (
    <TouchableOpacity
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      activeOpacity={1}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={[styles.container, style]}
    >
      {/* Shadow layer — fixed */}
      <Svg width={44} height={53} viewBox="0 0 44 53" fill="none" style={StyleSheet.absoluteFill}>
        <Rect y={3} width={40} height={50} rx={20} fill="#03594D" />
      </Svg>

      {/* Front face — animated */}
      <Animated.View
        style={[StyleSheet.absoluteFill, { transform: [{ translateX }, { translateY }] }]}
      >
        <Svg width={44} height={53} viewBox="0 0 44 53" fill="none">
          <Rect x={4.5} y={0.5} width={39} height={49} rx={19.5} fill="#83EEA6" stroke="#03594D" />
          <Line x1={16} y1={21} x2={31} y2={21} stroke="#03594D" strokeWidth={2} />
          <Line x1={16} y1={25} x2={31} y2={25} stroke="#03594D" strokeWidth={2} />
          <Line x1={16} y1={29} x2={31} y2={29} stroke="#03594D" strokeWidth={2} />
        </Svg>
      </Animated.View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    width: 44,
    height: 53,
  },
});
