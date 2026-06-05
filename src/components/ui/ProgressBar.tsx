/**
 * ProgressBar — Figma design (node 785:430)
 * Track: #fafbf7, border: #03594d 0.5px, Fill: #83eea6, highlight: rgba(3,89,77,0.2)
 */

import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Animated } from 'react-native';

const TRACK_COLOR = '#fafbf7';
const TRACK_BORDER_COLOR = '#03594d';
const FILL_COLOR = '#83eea6';
const HIGHLIGHT_COLOR = 'rgba(3,89,77,0.2)';
const HEIGHT = 8;
const BORDER_RADIUS = 8;

interface ProgressBarProps {
  progress: number; // 0–1
  animated?: boolean;
  trackColor?: string; // matches screen background, default #fafbf7
  style?: object;
}

export default function ProgressBar({ progress, animated = false, trackColor = '#fafbf7', style }: ProgressBarProps) {
  const clamped = Math.min(1, Math.max(0, progress));
  const animValue = useRef(new Animated.Value(clamped)).current;

  useEffect(() => {
    const target = Math.min(1, Math.max(0, progress));
    if (animated) {
      Animated.timing(animValue, {
        toValue: target,
        duration: 300,
        useNativeDriver: false,
      }).start();
    } else {
      animValue.setValue(target);
    }
  }, [progress, animated, animValue]);

  const widthInterp = animValue.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <View style={[styles.track, { backgroundColor: trackColor }, style]}>
      <Animated.View style={[styles.fillOuter, { width: widthInterp }]}>
        <View style={styles.fill} />
        <View style={styles.highlight} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: HEIGHT,
    borderRadius: BORDER_RADIUS,
    borderWidth: 0.5,
    borderColor: TRACK_BORDER_COLOR,
    overflow: 'hidden',
  },
  fillOuter: {
    height: HEIGHT,
    borderRadius: BORDER_RADIUS,
    overflow: 'hidden',
  },
  fill: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: FILL_COLOR,
    borderRadius: BORDER_RADIUS,
  },
  highlight: {
    position: 'absolute',
    top: 2.4,
    left: 8,
    right: 8.5,
    bottom: 4,
    backgroundColor: HIGHLIGHT_COLOR,
    borderRadius: BORDER_RADIUS,
  },
});
