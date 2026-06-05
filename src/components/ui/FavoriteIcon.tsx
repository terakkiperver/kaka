import React, { useEffect, useRef } from 'react';
import { Animated } from 'react-native';
import Svg, { Path } from 'react-native-svg';

const HEART_PATH_UNFILLED =
  'M22.4544 2.71575C19.2363 0.705288 16.4277 1.51547 14.7405 2.80602C14.0486 3.33518 13.7028 3.59975 13.4993 3.59975C13.2957 3.59975 12.9499 3.33518 12.258 2.80602C10.5708 1.51547 7.76217 0.705288 4.54419 2.71575C0.32095 5.35427 -0.634669 14.0589 9.1067 21.4026C10.9621 22.8013 11.8898 23.5007 13.4993 23.5007C15.1087 23.5007 16.0364 22.8013 17.8919 21.4026C27.6332 14.0589 26.6775 5.35427 22.4544 2.71575Z';
const HEART_PATH_FILLED =
  'M21.9546 2.2155C18.7366 0.205044 15.928 1.01523 14.2408 2.30577C13.5489 2.83494 13.203 3.09951 12.9995 3.09951C12.796 3.09951 12.4501 2.83494 11.7582 2.30577C10.0711 1.01523 7.26242 0.205044 4.04444 2.2155C-0.178806 4.85402 -1.13442 13.5586 8.60695 20.9024C10.4624 22.3011 11.3901 23.0004 12.9995 23.0004C14.6089 23.0004 15.5367 22.3011 17.3921 20.9024C27.1335 13.5586 26.1778 4.85402 21.9546 2.2155Z';

interface FavoriteIconProps {
  filled: boolean;
  size?: number;
  color?: string; // used when filled
}

const UNFILLED_COLOR = '#03594D';

export default function FavoriteIcon({
  filled,
  size = 20,
  color = '#FF4B4B',
}: FavoriteIconProps) {
  const scale = useRef(new Animated.Value(1)).current;
  const opacity = useRef(new Animated.Value(1)).current;
  const transitionPrimed = useRef(false);

  useEffect(() => {
    if (!transitionPrimed.current) {
      transitionPrimed.current = true;
      return;
    }
    scale.setValue(0.82);
    opacity.setValue(0.65);
    Animated.parallel([
      Animated.spring(scale, {
        toValue: 1,
        friction: 6,
        tension: 180,
        useNativeDriver: true,
      }),
      Animated.spring(opacity, {
        toValue: 1,
        friction: 7,
        tension: 140,
        useNativeDriver: true,
      }),
    ]).start();
  }, [filled]);

  const svg =
    filled ? (
      <Svg width={size} height={size * (24 / 26)} viewBox="0 0 26 24" fill="none">
        <Path
          d={HEART_PATH_FILLED}
          fill={color}
          stroke={color}
          strokeWidth={2}
          strokeLinecap="round"
        />
      </Svg>
    ) : (
      <Svg width={size} height={size * (25 / 27)} viewBox="0 0 27 25" fill="none">
        <Path d={HEART_PATH_UNFILLED} fill="none" stroke={UNFILLED_COLOR} strokeWidth={3} />
      </Svg>
    );

  return (
    <Animated.View style={{ transform: [{ scale }], opacity }}>
      {svg}
    </Animated.View>
  );
}
