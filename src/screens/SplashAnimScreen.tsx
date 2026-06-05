/**
 * SplashAnimScreen — Short brand animation (mascot + logo)
 * Swipe up to transition to VeniSplash (4-slide onboarding)
 */

import React, { useEffect, useRef, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import {
  View,
  Text,
  Animated,
  StyleSheet,
  Image,
  Pressable,
  PanResponder,
  Easing,
} from 'react-native';
import Svg, { G, Path, Rect, Ellipse } from 'react-native-svg';

const CHEVRON_UP_SIZE = 22;

/** Simple chevron (^) only — direction hint, no shaft */
function ChevronUpIcon({ size = CHEVRON_UP_SIZE, color = '#03594D' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M7 15l5-5 5 5"
        stroke={color}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

const VENI_STROKE = '#03594D';
const VENI_PATHS = [
  'M93.2321 37.0719L65.0721 107.088H35.1201L6.96009 37.0719H36.6561L50.7361 74.5759L65.8401 37.0719H93.2321Z',
  'M134.832 86.9919C137.904 86.9919 140.464 86.6079 142.512 85.8399C144.645 85.0719 146.949 83.7492 149.424 81.8719L164.528 97.1039C157.531 104.613 147.333 108.368 133.936 108.368C125.488 108.368 118.064 106.832 111.664 103.76C105.264 100.603 100.315 96.2506 96.8161 90.7039C93.3174 85.1572 91.5681 78.9279 91.5681 72.0159C91.5681 65.0186 93.3174 58.7892 96.8161 53.3279C100.315 47.7812 105.093 43.4719 111.152 40.3999C117.296 37.3279 124.165 35.7919 131.76 35.7919C138.672 35.7919 145.029 37.1999 150.832 40.0159C156.635 42.7466 161.243 46.8426 164.656 52.3039C168.069 57.6799 169.776 64.1226 169.776 71.6319L121.904 80.8479C124.037 84.9439 128.347 86.9919 134.832 86.9919ZM131.888 55.5039C128.56 55.5039 125.829 56.4852 123.696 58.4479C121.648 60.4106 120.411 63.3119 119.984 67.1519L142.384 62.7999C141.616 60.5812 140.293 58.8319 138.416 57.5519C136.624 56.1866 134.448 55.5039 131.888 55.5039Z',
  'M227.045 35.7919C235.664 35.7919 242.576 38.3946 247.781 43.5999C253.072 48.8052 255.717 56.6559 255.717 67.1519V107.088H226.789V72.1439C226.789 64.1226 223.93 60.1119 218.213 60.1119C214.97 60.1119 212.325 61.2639 210.277 63.5679C208.314 65.7866 207.333 69.3279 207.333 74.1919V107.088H178.405V37.0719H205.925V43.9839C208.656 41.2532 211.813 39.2052 215.397 37.8399C218.981 36.4746 222.864 35.7919 227.045 35.7919Z',
  'M267.78 37.0719H296.708V107.088H267.78V37.0719ZM282.244 31.4399C277.039 31.4399 272.815 30.0746 269.572 27.3439C266.415 24.5279 264.836 20.9866 264.836 16.7199C264.836 12.4532 266.415 8.95455 269.572 6.22388C272.815 3.40789 277.039 1.99989 282.244 1.99989C287.535 1.99989 291.759 3.32255 294.916 5.96789C298.073 8.61322 299.652 12.0266 299.652 16.2079C299.652 20.6452 298.073 24.3146 294.916 27.2159C291.759 30.0319 287.535 31.4399 282.244 31.4399Z',
];
const VENI_FILLS = ['#FCCDDC', '#FFFF95', '#FEC067', '#83EEA6'];

function VeniLogo() {
  const w = 270;
  const h = 105;
  return (
    <View style={splashStyles.veniLogo}>
      <Svg width={w} height={h} viewBox="0 0 302 115" fill="none" style={splashStyles.veniLogoShadow}>
        {VENI_PATHS.map((d, i) => (
          <G key={i}>
            <Path d={d} fill={VENI_STROKE} opacity={1} />
          </G>
        ))}
      </Svg>
      <Svg width={w} height={h} viewBox="0 0 302 115" fill="none">
        {VENI_PATHS.map((d, i) => (
          <G key={i}>
            <Path
              d={d}
              fill={VENI_FILLS[i]}
              stroke={VENI_STROKE}
              strokeWidth={2}
              strokeLinejoin="round"
            />
          </G>
        ))}
      </Svg>
    </View>
  );
}

const SPLASH_IMAGES = [
  require('../../assets/SplashImage_1.png'),
  require('../../assets/SplashImage_2.png'),
  require('../../assets/SplashImage_3.png'),
  require('../../assets/SplashImage_4.png'),
];

function VeniIconFace({ size = 100 }: { size?: number }) {
  const h = size * 0.85;
  return (
    <Svg width={size} height={h} viewBox="0 0 160 136" fill="none">
      <Path
        d="M124 64C143.882 64 160 80.1178 160 100C160 119.882 143.882 136 124 136H36C16.1178 136 0 119.882 0 100C0 80.1178 16.1178 64 36 64H124ZM73.5996 108.8C73.5996 109.64 73.7653 110.473 74.0869 111.249C74.4085 112.026 74.8803 112.731 75.4746 113.325C76.0689 113.919 76.7744 114.391 77.5508 114.713C78.3272 115.034 79.1597 115.2 80 115.2C80.8403 115.2 81.6729 115.034 82.4492 114.713C83.2256 114.391 83.9312 113.919 84.5254 113.325C85.1196 112.731 85.5905 112.025 85.9121 111.249C86.2337 110.473 86.3994 109.64 86.3994 108.8H73.5996ZM60.8008 89.6006C57.2662 89.6006 54.4004 92.4654 54.4004 96C54.4004 99.5346 57.2662 102.4 60.8008 102.4C64.3352 102.4 67.2002 99.5345 67.2002 96C67.2001 92.4656 64.3352 89.6008 60.8008 89.6006ZM99.2002 89.6006C95.6656 89.6006 92.7999 92.4654 92.7998 96C92.7998 99.5346 95.6656 102.4 99.2002 102.4C102.735 102.4 105.6 99.5345 105.6 96C105.6 92.4656 102.735 89.6008 99.2002 89.6006Z"
        fill="#03594D"
      />
      <Rect x={34} y={24} width={40} height={40} fill="#03594D" />
      <Ellipse cx={54} cy={24} rx={20} ry={24} fill="#03594D" />
      <Rect x={86} y={24} width={40} height={40} fill="#03594D" />
      <Ellipse cx={106} cy={24} rx={20} ry={24} fill="#03594D" />
    </Svg>
  );
}

export const ONBOARDING_STORAGE_KEY = 'kaka_has_seen_onboarding';

const SWIPE_UP_THRESHOLD = 50;
const SWIPE_UP_VELOCITY = 300;

function SlideUpHint() {
  const { t } = useTranslation();
  const translateY = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(0.6)).current;

  useEffect(() => {
    const slideUp = Animated.loop(
      Animated.sequence([
        Animated.parallel([
          Animated.timing(translateY, {
            toValue: -12,
            duration: 800,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(opacity, {
            toValue: 1,
            duration: 400,
            useNativeDriver: true,
          }),
        ]),
        Animated.parallel([
          Animated.timing(translateY, {
            toValue: 0,
            duration: 600,
            easing: Easing.in(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(opacity, {
            toValue: 0.6,
            duration: 300,
            useNativeDriver: true,
          }),
        ]),
      ]),
      { iterations: -1 }
    );
    slideUp.start();
    return () => slideUp.stop();
  }, [translateY, opacity]);

  return (
    <View style={styles.slideUpHint}>
      <Text style={styles.slideUpText}>{t('splash.swipeUp')}</Text>
      <Animated.View style={[styles.slideUpArrows, { transform: [{ translateY }], opacity }]}>
        <ChevronUpIcon size={CHEVRON_UP_SIZE} />
        <ChevronUpIcon size={CHEVRON_UP_SIZE} />
        <ChevronUpIcon size={CHEVRON_UP_SIZE} />
      </Animated.View>
    </View>
  );
}

export default function SplashAnimScreen({ navigation }: any) {
  const { t } = useTranslation();
  const mascotOpacity = useRef(new Animated.Value(0)).current;
  const mascotScale = useRef(new Animated.Value(0.7)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const logoScale = useRef(new Animated.Value(0.85)).current;
  const tapCount = useRef(0);
  const tapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleTripleTap = useCallback(() => {
    tapCount.current += 1;
    if (tapTimer.current) clearTimeout(tapTimer.current);
    tapTimer.current = setTimeout(() => { tapCount.current = 0; tapTimer.current = null; }, 400);
    if (tapCount.current >= 3 && __DEV__) {
      if (tapTimer.current) clearTimeout(tapTimer.current);
      tapCount.current = 0;
      navigation.replace('Onboarding');
    }
  }, [navigation]);

  useEffect(() => {
    SPLASH_IMAGES.forEach((img) => {
      const resolved = Image.resolveAssetSource(img);
      if (resolved?.uri) Image.prefetch(resolved.uri);
    });
  }, []);

  useEffect(() => {
    const seq = Animated.parallel([
      Animated.sequence([
        Animated.parallel([
          Animated.timing(mascotOpacity, {
            toValue: 1,
            duration: 500,
            useNativeDriver: true,
          }),
          Animated.spring(mascotScale, {
            toValue: 1,
            useNativeDriver: true,
            speed: 18,
            bounciness: 6,
          }),
        ]),
        Animated.delay(200),
        Animated.parallel([
          Animated.timing(logoOpacity, {
            toValue: 1,
            duration: 400,
            useNativeDriver: true,
          }),
          Animated.spring(logoScale, {
            toValue: 1,
            useNativeDriver: true,
            speed: 18,
            bounciness: 8,
          }),
        ]),
      ]),
    ]);

    seq.start();
  }, [mascotOpacity, mascotScale, logoOpacity, logoScale]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, gestureState) => {
        const { dy } = gestureState;
        return dy < -20;
      },
      onPanResponderRelease: (_, gestureState) => {
        const { dy, vy } = gestureState;
        if (dy < -SWIPE_UP_THRESHOLD || vy < -SWIPE_UP_VELOCITY) {
          navigation.replace('VeniSplash');
        }
      },
    })
  ).current;

  return (
    <View style={styles.container} {...panResponder.panHandlers}>
      <Pressable style={styles.pressableArea} onPress={handleTripleTap}>
      <Animated.View
        style={[
          styles.mascotWrap,
          {
            opacity: mascotOpacity,
            transform: [{ scale: mascotScale }],
          },
        ]}
      >
        <VeniIconFace size={150} />
      </Animated.View>
      <Animated.View
        style={[
          styles.logoWrap,
          {
            opacity: logoOpacity,
            transform: [{ scale: logoScale }],
          },
        ]}
      >
        <VeniLogo />
      </Animated.View>
      <SlideUpHint />
      {__DEV__ && (
        <View style={styles.devHint}>
          <Text style={styles.devHintText}>{t('splash.devHint')}</Text>
        </View>
      )}
    </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAFBF7',
    overflow: 'visible',
  },
  pressableArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
  mascotWrap: {
    marginBottom: 24,
  },
  logoWrap: { overflow: 'visible', marginBottom: 48 },
  slideUpHint: {
    position: 'absolute',
    bottom: 80,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slideUpText: {
    fontFamily: 'MontserratAlternates_400Regular',
    fontSize: 14,
    color: '#03594D',
    opacity: 0.8,
    marginBottom: 8,
  },
  slideUpArrows: {
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  devHint: {
    position: 'absolute',
    bottom: 40,
  },
  devHintText: {
    fontSize: 10,
    color: '#03594D',
    opacity: 0.6,
  },
});

const splashStyles = StyleSheet.create({
  veniLogo: {
    position: 'relative',
    overflow: 'visible',
    marginLeft: 12,
  },
  veniLogoShadow: {
    position: 'absolute',
    top: 4,
    left: -4,
  },
});
