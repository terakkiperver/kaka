/**
 * OnboardingScreen — 4-slide app intro
 * Çocuğunuza özel masallar, Kahraman çocuğunuz!, Dinlerken Dil Öğrensin, Her masalda bir değer
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  Image,
  Dimensions,
  FlatList,
  Animated,
  Easing,
  TouchableOpacity,
  Pressable,
  ImageSourcePropType,
} from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import VeniLogo, {
  VENI_LOGO_HEIGHT_COMPACT,
  VENI_LOGO_WIDTH_COMPACT,
} from '../components/ui/VeniLogo';

const { width: SCREEN_W } = Dimensions.get('window');

const IMG_1 = require('../../assets/SplashImage_1.png');
const IMG_2 = require('../../assets/SplashImage_2.png');
const IMG_3 = require('../../assets/SplashImage_3.png');
const IMG_4 = require('../../assets/SplashImage_4.png');

function VenidaceSvg({ fill }: { fill: string }) {
  return (
    <Svg width={150} height={128} viewBox="0 0 200 169" fill="none" preserveAspectRatio="xMidYMid meet">
      <Path
        d="M160 79C182.091 79 200 96.9086 200 119V129C200 151.091 182.091 169 160 169H40C17.9086 169 1.61086e-07 151.091 0 129V119C0 96.9086 17.9086 79 40 79H160ZM92 135C92 136.051 92.2064 137.091 92.6084 138.062C93.0104 139.032 93.6 139.913 94.3428 140.656C95.0856 141.399 95.9679 141.989 96.9385 142.391C97.909 142.793 98.9495 143 100 143C101.05 143 102.09 142.793 103.061 142.391C104.031 141.989 104.913 141.399 105.656 140.656C106.399 139.913 106.989 139.032 107.391 138.062C107.793 137.091 108 136.051 108 135H92ZM76.001 111C71.5827 111 68.001 114.582 68.001 119C68.001 123.418 71.5827 127 76.001 127C80.419 127 84.001 123.418 84.001 119C84.0009 114.582 80.419 111 76.001 111ZM124 111C119.582 111 116 114.582 116 119C116 123.418 119.582 127 124 127C128.418 127 132 123.418 132 119C132 114.582 128.418 111 124 111Z"
        fill={fill}
      />
      <Rect x={42.5} y={29} width={50} height={50} fill={fill} />
      <Path
        d="M92.5 30C92.5 26.0603 91.8534 22.1593 90.597 18.5195C89.3406 14.8797 87.4991 11.5726 85.1777 8.7868C82.8562 6.00104 80.1002 3.79125 77.0671 2.28361C74.0339 0.775973 70.783 -1.72208e-07 67.5 0C64.217 1.72208e-07 60.9661 0.775973 57.9329 2.28361C54.8998 3.79126 52.1438 6.00104 49.8223 8.7868C47.5009 11.5726 45.6594 14.8797 44.403 18.5195C43.1466 22.1593 42.5 26.0603 42.5 30L67.5 30H92.5Z"
        fill={fill}
      />
      <Rect x={107.5} y={29} width={50} height={50} fill={fill} />
      <Path
        d="M157.5 30C157.5 26.0603 156.853 22.1593 155.597 18.5195C154.341 14.8797 152.499 11.5726 150.178 8.7868C147.856 6.00104 145.1 3.79125 142.067 2.28361C139.034 0.775973 135.783 -1.72208e-07 132.5 0C129.217 1.72208e-07 125.966 0.775973 122.933 2.28361C119.9 3.79126 117.144 6.00104 114.822 8.7868C112.501 11.5726 110.659 14.8797 109.403 18.5195C108.147 22.1593 107.5 26.0603 107.5 30L132.5 30H157.5Z"
        fill={fill}
      />
    </Svg>
  );
}

function SideDecoSvg({ fill }: { fill: string }) {
  return (
    <Svg style={StyleSheet.absoluteFill} viewBox="0 0 76 813" fill="none" preserveAspectRatio="xMaxYMax slice">
      <Path d="M60.5 0H75.5V813H60.5V664.75C60.5 664.75 60.5 678.4 60.5 656.26C60.5 612.14 0 596.5 0 557.5C0 518.5 60.5 503 60.5 464.14C60.5 442 60.5 453.5 60.5 453.5V0Z" fill={fill} />
    </Svg>
  );
}

function AnimatedNextButton({
  onPress,
  fill,
  accessibilityLabel,
}: {
  onPress: () => void;
  fill: string;
  accessibilityLabel: string;
}) {
  const anim = useRef(new Animated.Value(0)).current;
  const tx = anim.interpolate({ inputRange: [0, 1], outputRange: [0, -2] });
  const ty = anim.interpolate({ inputRange: [0, 1], outputRange: [0, 3] });
  return (
    <TouchableOpacity
      onPress={onPress}
      onPressIn={() => Animated.timing(anim, { toValue: 1, duration: 80, useNativeDriver: true }).start()}
      onPressOut={() => Animated.spring(anim, { toValue: 0, useNativeDriver: true, speed: 22, bounciness: 9 }).start()}
      activeOpacity={1}
      style={styles.animatedNextButton}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
    >
      <View style={styles.animatedNextShadow} />
      <Animated.View style={[styles.animatedNextFront, { transform: [{ translateX: tx }, { translateY: ty }] }]}>
        <Svg width={44} height={44} viewBox="0 0 44 44" fill="none">
          <Circle cx="22" cy="22" r="20" fill={fill} stroke="#03594D" strokeWidth={1} />
          <Path d="M20.5 13.7L28.2 21.4c.1.1.2.2.2.3.04.1.06.2.06.3 0 .12-.02.24-.06.34-.04.11-.09.21-.17.31l-7.72 7.72c-.21.21-.48.32-.79.32-.32 0-.59-.11-.82-.34-.23-.23-.34-.5-.34-.81 0-.3.11-.57.34-.79l6.74-6.74-6.74-6.74c-.21-.21-.32-.48-.32-.79 0-.31.11-.58.34-.81.23-.23.5-.34.81-.34.31 0 .58.11.79.32z" fill="#03594D" />
        </Svg>
      </Animated.View>
    </TouchableOpacity>
  );
}

interface SlideData {
  key: string;
  page: number;
  bg: string;
  img: ImageSourcePropType;
  title: string;
  desc: string;
  sideDecoFill: string;
}

const VENIDACE_FILLS: Record<number, string> = { 1: '#FCCDDC', 2: '#FAFBF7', 3: '#83EEA6', 4: '#FAFBF7' };
const PAGINATION_DURATION = 550;

function SlidePage({ item, slides }: { item: SlideData; slides: SlideData[] }) {
  const imageOpacity = useRef(new Animated.Value(0)).current;
  const handleImageLoad = useCallback(() => {
    Animated.timing(imageOpacity, { toValue: 1, duration: 300, useNativeDriver: true }).start();
  }, [imageOpacity]);

  return (
    <View style={[styles.slidePage, { backgroundColor: item.bg, width: SCREEN_W }]}>
      <View style={styles.sideDecoWrap}>
        <SideDecoSvg fill={item.sideDecoFill} />
      </View>
      <View style={styles.veniLogoPager}>
        <VeniLogo
          compact
          width={VENI_LOGO_WIDTH_COMPACT}
          height={VENI_LOGO_HEIGHT_COMPACT}
        />
      </View>
      <View style={styles.storybookArea}>
        <Animated.View style={[styles.storybookImageWrap, { opacity: imageOpacity }]}>
          <Image source={item.img} style={styles.storybookImage} resizeMode="contain" onLoadEnd={handleImageLoad} />
        </Animated.View>
      </View>
      <Text style={styles.slideTitle}>{item.title}</Text>
      <Text style={styles.slideDesc}>{item.desc}</Text>
      <View style={styles.progressDots}>
        {slides.map((s) => (
          <View key={s.key} style={[styles.progressDot, item.page === s.page && styles.progressDotActive]} />
        ))}
      </View>
    </View>
  );
}

export default function OnboardingScreen({ onComplete }: { onComplete: () => void }) {
  const { t } = useTranslation();
  const slides = useMemo<SlideData[]>(
    () => [
      {
        key: 's1',
        page: 1,
        bg: '#FAFBF7',
        img: IMG_1,
        title: t('onboarding.slide1Title'),
        desc: t('onboarding.slide1Desc'),
        sideDecoFill: '#FCCDDC',
      },
      {
        key: 's2',
        page: 2,
        bg: '#FCCDDC',
        img: IMG_2,
        title: t('onboarding.slide2Title'),
        desc: t('onboarding.slide2Desc'),
        sideDecoFill: '#FFFF95',
      },
      {
        key: 's3',
        page: 3,
        bg: '#FFFF95',
        img: IMG_3,
        title: t('onboarding.slide3Title'),
        desc: t('onboarding.slide3Desc'),
        sideDecoFill: '#83EEA6',
      },
      {
        key: 's4',
        page: 4,
        bg: '#83EEA6',
        img: IMG_4,
        title: t('onboarding.slide4Title'),
        desc: t('onboarding.slide4Desc'),
        sideDecoFill: '#FAFBF7',
      },
    ],
    [t]
  );

  const flatRef = useRef<FlatList>(null);
  const [pagerPage, setPagerPage] = useState(1);
  const scrollAnim = useRef(new Animated.Value(0)).current;

  const handleMomentumScrollEnd = useCallback((e: { nativeEvent: { contentOffset: { x: number } } }) => {
    const idx = Math.round(e.nativeEvent.contentOffset.x / SCREEN_W);
    setPagerPage(idx + 1);
  }, []);

  const handleNext = useCallback(() => {
    if (pagerPage >= 4) return;
    const next = pagerPage + 1;
    setPagerPage(next);
    scrollAnim.setValue(0);
    const fromX = (pagerPage - 1) * SCREEN_W;
    const toX = (next - 1) * SCREEN_W;
    const listenerId = scrollAnim.addListener(({ value }) => {
      const x = fromX + value * (toX - fromX);
      flatRef.current?.scrollToOffset({ offset: x, animated: false });
    });
    Animated.timing(scrollAnim, {
      toValue: 1,
      duration: PAGINATION_DURATION,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start(() => {
      scrollAnim.removeListener(listenerId);
      scrollAnim.setValue(0);
    });
  }, [pagerPage, scrollAnim]);

  const showStart = pagerPage === 4;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FAFBF7" translucent={false} />
      <FlatList
        ref={flatRef}
        data={slides}
        keyExtractor={(item) => item.key}
        renderItem={({ item }) => <SlidePage item={item} slides={slides} />}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        bounces={false}
        onMomentumScrollEnd={handleMomentumScrollEnd}
      />
      <View style={styles.venidaceOverlay} pointerEvents="none">
        <VenidaceSvg fill={VENIDACE_FILLS[pagerPage] ?? '#FCCDDC'} />
      </View>
      {pagerPage < 4 && (
        <Pressable
          style={styles.skipButton}
          onPress={onComplete}
          accessibilityLabel={t('onboarding.skipA11y')}
          accessibilityRole="button"
        >
          <Text style={styles.skipText}>{t('onboarding.skip')}</Text>
        </Pressable>
      )}
      <AnimatedNextButton
        onPress={showStart ? onComplete : handleNext}
        fill={slides[pagerPage - 1]?.sideDecoFill ?? '#FCCDDC'}
        accessibilityLabel={t('onboarding.nextA11y')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAFBF7' },
  slidePage: { flex: 1, position: 'relative' },
  sideDecoWrap: { position: 'absolute', right: 0, top: 0, bottom: 0, width: '20%', minWidth: 60, zIndex: 0 },
  veniLogoPager: {
    position: 'absolute',
    left: '28%',
    top: 68,
    marginLeft: -68,
    overflow: 'visible',
    zIndex: 1,
  },
  storybookArea: { position: 'absolute', left: '8%', right: '8%', top: '16%', aspectRatio: 297 / 327, borderRadius: 0, overflow: 'hidden', zIndex: 1 },
  storybookImageWrap: { width: '100%', height: '100%' },
  storybookImage: { width: '100%', height: '100%' },
  slideTitle: { position: 'absolute', left: 24, right: 80, top: '64%', fontFamily: 'MontserratAlternates_800ExtraBold', fontSize: 28, color: '#03594D', lineHeight: 34, textTransform: 'capitalize', zIndex: 1 },
  slideDesc: { position: 'absolute', left: 24, right: 80, top: '73%', fontFamily: 'MontserratAlternates_400Regular', fontSize: 14, color: '#03594D', lineHeight: 21, zIndex: 1 },
  progressDots: { position: 'absolute', left: 24, bottom: 130, flexDirection: 'row', gap: 10, zIndex: 1 },
  progressDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: 'transparent', borderWidth: 1, borderColor: '#03594D' },
  progressDotActive: { backgroundColor: '#03594D', borderWidth: 0, width: 24 },
  venidaceOverlay: { position: 'absolute', left: '67%', bottom: -15, marginLeft: -75, width: 150, height: 128, zIndex: 999, elevation: 999 },
  skipButton: { position: 'absolute', top: 70, right: 36, zIndex: 999, elevation: 999, paddingVertical: 8, paddingHorizontal: 12 },
  skipText: { fontFamily: 'MontserratAlternates_700Bold', fontSize: 14, color: '#333' },
  animatedNextButton: { position: 'absolute', right: 18, top: '68.5%', width: 44, height: 44, marginTop: -24, paddingLeft: 2, paddingBottom: 2, zIndex: 999, elevation: 999 },
  animatedNextShadow: { position: 'absolute', top: 4, left: 1, width: 42, height: 42, borderRadius: 21, backgroundColor: '#03594D' },
  animatedNextFront: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
});
