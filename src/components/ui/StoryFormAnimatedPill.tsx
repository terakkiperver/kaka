import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Animated } from 'react-native';

const GREEN = '#03594D';
const MINT = '#83EEA6';
const PINK = '#FCCDDC';

export type StoryFormAnimatedPillProps = {
  label: string;
  selected: boolean;
  onPress: () => void;
  /** Face fill when not selected; default StoryForm pink `#FCCDDC` */
  unselectedBackgroundColor?: string;
};

/**
 * Neo-brutalist pill with bottom-left shadow — matches StoryFormScreen `AnimatedPillButton`.
 */
export default function StoryFormAnimatedPill({
  label,
  selected,
  onPress,
  unselectedBackgroundColor = PINK,
}: StoryFormAnimatedPillProps) {
  const anim = useRef(new Animated.Value(selected ? 1 : 0)).current;

  useEffect(() => {
    Animated.spring(anim, {
      toValue: selected ? 1 : 0,
      useNativeDriver: true,
      speed: 22,
      bounciness: 9,
    }).start();
  }, [anim, selected]);

  const onPressIn = () =>
    Animated.timing(anim, { toValue: 1, duration: 90, useNativeDriver: true }).start();

  const onPressOut = () =>
    Animated.spring(anim, {
      toValue: selected ? 1 : 0,
      useNativeDriver: true,
      speed: 22,
      bounciness: 9,
    }).start();

  const translateX = anim.interpolate({ inputRange: [0, 1], outputRange: [0, -2] });
  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [0, 4] });

  return (
    <TouchableOpacity
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      activeOpacity={1}
      style={styles.pillOuter}
      accessibilityRole="button"
      accessibilityState={{ selected }}
    >
      <View style={styles.pillShadow} />
      <Animated.View
        style={[
          styles.pillFront,
          {
            backgroundColor: selected ? GREEN : unselectedBackgroundColor,
            transform: [{ translateX }, { translateY }],
          },
        ]}
      >
        <Text style={[styles.pillText, { color: selected ? MINT : GREEN }]}>{label}</Text>
      </Animated.View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  pillOuter: {
    paddingLeft: 2,
    paddingBottom: 4,
  },
  pillShadow: {
    position: 'absolute',
    top: 4,
    left: 0,
    right: 2,
    bottom: 0,
    backgroundColor: GREEN,
    borderRadius: 999,
  },
  pillFront: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: GREEN,
    overflow: 'hidden',
  },
  pillText: {
    fontFamily: 'MontserratAlternates_400Regular',
    fontSize: 13,
    textAlign: 'center',
    flexShrink: 1,
  },
});
