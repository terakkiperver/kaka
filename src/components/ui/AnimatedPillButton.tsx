import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, TouchableOpacity, type TextStyle, type ViewStyle } from 'react-native';

/**
 * Neo-brutalist filter pill with hard-offset shadow.
 *
 * `shadowSide`: `'left'` + default size = same shell as `StoryFormAnimatedPill` (library filters);
 * `'left'` + `compact` = tighter row (Sounds). `'right'` = shadow bottom-right (default).
 */
export type AnimatedPillButtonProps = {
  label: string;
  selected: boolean;
  onPress: () => void;
  /** Optional extra wrapper style (e.g. marginRight for rows). */
  style?: ViewStyle;
  /** Slight size variant for tight rows (age chips etc.). */
  compact?: boolean;
  /** Which side the offset shadow sits on. Default `'right'`. */
  shadowSide?: 'left' | 'right';
  /** Tighter vertical padding (e.g. Sounds filter rows). */
  slim?: boolean;
  /** Face fill when not selected (idle). Default `#FCCDDC` (library / genel). */
  unselectedBackgroundColor?: string;
  /** Optional text style override for screen-specific typography. */
  textStyle?: TextStyle;
};

export default function AnimatedPillButton({
  label,
  selected,
  onPress,
  style,
  compact,
  shadowSide = 'right',
  slim,
  unselectedBackgroundColor = '#FCCDDC',
  textStyle,
}: AnimatedPillButtonProps) {
  const anim = useRef(new Animated.Value(selected ? 1 : 0)).current;
  const left = shadowSide === 'left';
  /** Matches `StoryFormAnimatedPill` / StoryFormScreen pill shell (non-compact left shadow). */
  const storyFormLeftShell = left && !compact;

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

  const translateX = anim.interpolate({
    inputRange: [0, 1],
    outputRange: storyFormLeftShell ? [0, -2] : left ? [0, -1] : [0, 1],
  });
  const translateY = anim.interpolate({
    inputRange: [0, 1],
    outputRange: storyFormLeftShell ? [0, 4] : [0, 1],
  });

  return (
    <TouchableOpacity
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      activeOpacity={1}
      style={[
        styles.pillOuter,
        left ? styles.pillOuterLeft : styles.pillOuterRight,
        storyFormLeftShell && styles.pillOuterStoryFormLeft,
        style,
      ]}
    >
      <Animated.View
        style={[
          styles.pillShadow,
          left ? styles.pillShadowLeft : styles.pillShadowRight,
          storyFormLeftShell && styles.pillShadowStoryFormLeft,
        ]}
      />
      <Animated.View
        style={[
          styles.pillFront,
          storyFormLeftShell && styles.pillFrontStoryFormLeft,
          compact ? styles.pillFrontCompact : null,
          slim && !compact ? styles.pillFrontSlim : null,
          slim && compact ? styles.pillFrontSlimCompact : null,
          {
            backgroundColor: selected ? '#03594D' : unselectedBackgroundColor,
            transform: [{ translateX }, { translateY }],
          },
        ]}
      >
        <Text
          style={[
            styles.pillText,
            compact ? styles.pillTextCompact : null,
            { color: selected ? '#83EEA6' : '#03594D' },
            textStyle,
          ]}
        >
          {label}
        </Text>
      </Animated.View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  pillOuter: {
    alignSelf: 'center',
    paddingBottom: 1,
  },
  pillOuterLeft: {
    paddingLeft: 2,
  },
  /** StoryFormAnimatedPill: paddingBottom 4 under left shadow */
  pillOuterStoryFormLeft: {
    paddingBottom: 4,
  },
  pillOuterRight: {
    paddingRight: 2,
  },
  pillShadow: {
    position: 'absolute',
    top: 1,
    bottom: 0,
    backgroundColor: '#03594D',
    borderRadius: 999,
  },
  pillShadowStoryFormLeft: {
    top: 4,
  },
  pillShadowLeft: {
    left: 0,
    right: 2,
  },
  pillShadowRight: {
    left: 2,
    right: 0,
  },
  pillFront: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#03594D',
    overflow: 'hidden',
  },
  pillFrontStoryFormLeft: {
    paddingHorizontal: 16,
  },
  pillFrontCompact: {
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  pillFrontSlim: {
    paddingVertical: 5,
  },
  pillFrontSlimCompact: {
    paddingVertical: 4,
  },
  pillText: {
    fontFamily: 'MontserratAlternates_400Regular',
    fontSize: 13,
    textAlign: 'center',
    flexShrink: 1,
  },
  pillTextCompact: {
    fontSize: 12,
  },
});
