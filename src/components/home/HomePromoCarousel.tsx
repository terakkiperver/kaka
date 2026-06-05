import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Dimensions,
  Easing,
  TouchableOpacity,
  Platform,
  PanResponder,
  type ViewStyle,
} from 'react-native';
import { useFocusEffect, useIsFocused } from '@react-navigation/native';
import { Video, ResizeMode } from 'expo-av';
import { useTranslation } from 'react-i18next';
import { colors, spacing, typography } from '../../config/designSystem';

/** Same neo shadow + press spring as `LangButton` in AccountScreen (unselected yellow pill). */
function PromoLangStyleButton({
  label,
  onPress,
  backgroundColor,
  style,
}: {
  label: string;
  onPress: () => void;
  backgroundColor: string;
  style?: ViewStyle;
}) {
  const anim = useRef(new Animated.Value(0)).current;
  const tx = anim.interpolate({ inputRange: [0, 1], outputRange: [0, -2] });
  const ty = anim.interpolate({ inputRange: [0, 1], outputRange: [0, 4] });

  const onPressIn = () =>
    Animated.timing(anim, { toValue: 1, duration: 90, useNativeDriver: true }).start();
  const onPressOut = () =>
    Animated.spring(anim, {
      toValue: 0,
      useNativeDriver: true,
      speed: 22,
      bounciness: 9,
    }).start();

  return (
    <TouchableOpacity
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      activeOpacity={1}
      style={[styles.ctaOuter, style]}
    >
      <View style={styles.ctaShadow} />
      <Animated.View
        style={[
          styles.ctaFront,
          {
            backgroundColor,
            transform: [{ translateX: tx }, { translateY: ty }],
          },
        ]}
      >
        <Text style={[styles.ctaLabel, { color: '#03594D' }]}>{label}</Text>
      </Animated.View>
    </TouchableOpacity>
  );
}

const { width: SCREEN_W } = Dimensions.get('window');
/** Left inset (carousel text side) */
const CAROUSEL_PAD_LEFT = 32;
/** Match `HomeScreen` `menuBtnOuter.right` — video block aligns to same screen inset */
const CAROUSEL_PAD_RIGHT = 24;
/** Square thumbnail — carousel row: media on the right */
const MEDIA_SIZE = 200;
/** Row content width inside horizontal padding */
const CAROUSEL_INNER_W = SCREEN_W - CAROUSEL_PAD_LEFT - CAROUSEL_PAD_RIGHT;
const ROW_GAP = spacing.md;
/** Text column: remaining width beside fixed media + gap */
const TEXT_COL_W = CAROUSEL_INNER_W - MEDIA_SIZE - ROW_GAP;
/** Figma: 40px corner radius on inner media */
const MEDIA_RADIUS = 40;
/** Outside stroke thickness (Figma outer stroke) */
const STROKE_W = 2;
const OUTER_RADIUS = MEDIA_RADIUS + STROKE_W;
/** Figma stroke at 50% opacity (primary #03594D) */
const STROKE_COLOR = 'rgba(3, 89, 77, 0.5)';
const AUTO_ADVANCE_MS = 5500;
const CROSSFADE_MS = 320;
const SWIPE_THRESHOLD_PX = 36;
/** Left column (text + CTA): spring slide in from left (−X → 0) — media crossfade unchanged */
const CONTENT_SLIDE_OFFSET_X = -28;
const CONTENT_SPRING = { speed: 5, bounciness: 10 } as const;

const SOURCES = [
  require('../../../assets/carousel_ready.mp4'),
  require('../../../assets/carousel_clone.mp4'),
  require('../../../assets/carousel_new.mp4'),
] as const;

const SLIDE_KEYS = ['ready', 'clone', 'new'] as const;

const BTN_KEYS = [
  'home.promo.slide1Button',
  'home.promo.slide2Button',
  'home.promo.slide3Button',
] as const;
const DESC_KEYS = [
  'home.promo.slide1Desc',
  'home.promo.slide2Desc',
  'home.promo.slide3Desc',
] as const;

/** CTA pill fill per slide (1: ready, 2: clone, 3: new) */
const CTA_BG_BY_SLIDE = ['#FCCDDC', '#FFFF95', '#FEC067'] as const;

export type HomePromoCarouselProps = {
  onPressLibrary: () => void;
  /** Middle slide (`carousel_clone`) — voice clone flow. */
  onPressVoiceClone: () => void;
  onPressCreate: () => void;
};

export default function HomePromoCarousel({
  onPressLibrary,
  onPressVoiceClone,
  onPressCreate,
}: HomePromoCarouselProps) {
  const { t } = useTranslation();
  const isFocused = useIsFocused();

  const [activeIndex, setActiveIndex] = useState(0);
  const opacities = useRef(
    [0, 1, 2].map((i) => new Animated.Value(i === 0 ? 1 : 0))
  ).current;

  const contentTranslateX = useRef(new Animated.Value(0)).current;
  const contentOpacity = useRef(new Animated.Value(1)).current;
  const skipNextContentAnim = useRef(true);

  const goNext = useCallback(() => {
    setActiveIndex((prev) => (prev + 1) % 3);
  }, []);

  const goPrev = useCallback(() => {
    setActiveIndex((prev) => (prev + 2) % 3);
  }, []);

  const animateOpacity = useCallback(
    (nextIndex: number) => {
      Animated.parallel(
        opacities.map((op, i) =>
          Animated.timing(op, {
            toValue: i === nextIndex ? 1 : 0,
            duration: CROSSFADE_MS,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          })
        )
      ).start();
    },
    [opacities]
  );

  useEffect(() => {
    animateOpacity(activeIndex);
  }, [activeIndex, animateOpacity]);

  useEffect(() => {
    if (skipNextContentAnim.current) {
      skipNextContentAnim.current = false;
      return;
    }
    contentTranslateX.setValue(CONTENT_SLIDE_OFFSET_X);
    contentOpacity.setValue(0);
    Animated.parallel([
      Animated.spring(contentTranslateX, {
        toValue: 0,
        useNativeDriver: true,
        ...CONTENT_SPRING,
      }),
      Animated.spring(contentOpacity, {
        toValue: 1,
        useNativeDriver: true,
        ...CONTENT_SPRING,
      }),
    ]).start();
  }, [activeIndex, contentTranslateX, contentOpacity]);

  useFocusEffect(
    useCallback(() => {
      const id = setInterval(() => {
        goNext();
      }, AUTO_ADVANCE_MS);
      return () => clearInterval(id);
    }, [goNext])
  );

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_evt, gestureState) =>
        Math.abs(gestureState.dx) > 8 && Math.abs(gestureState.dx) > Math.abs(gestureState.dy),
      onPanResponderRelease: (_evt, gestureState) => {
        if (gestureState.dx <= -SWIPE_THRESHOLD_PX) {
          goNext();
          return;
        }
        if (gestureState.dx >= SWIPE_THRESHOLD_PX) {
          goPrev();
        }
      },
    })
  ).current;

  const onPressCta = useCallback(() => {
    const key = SLIDE_KEYS[activeIndex];
    if (key === 'ready') {
      onPressLibrary();
      return;
    }
    if (key === 'clone') {
      onPressVoiceClone();
      return;
    }
    onPressCreate();
  }, [activeIndex, onPressLibrary, onPressVoiceClone, onPressCreate]);

  return (
    <View style={styles.root} pointerEvents="box-none">
      {/* Row: left column (text + pill) + right square media */}
      <View style={styles.slideRow} {...panResponder.panHandlers}>
        <Animated.View
          style={[
            styles.leftCol,
            {
              opacity: contentOpacity,
              transform: [{ translateX: contentTranslateX }],
            },
          ]}
        >
          <Text style={styles.desc}>{t(DESC_KEYS[activeIndex])}</Text>
          <PromoLangStyleButton
            label={t(BTN_KEYS[activeIndex])}
            onPress={onPressCta}
            backgroundColor={CTA_BG_BY_SLIDE[activeIndex]}
            style={styles.pillCta}
          />
        </Animated.View>

        <View style={styles.mediaCol}>
          <View style={styles.mediaStrokeOuter}>
            <View style={styles.mediaInner}>
              {SOURCES.map((src, i) => (
                <Animated.View
                  key={SLIDE_KEYS[i]}
                  style={[styles.videoLayer, { opacity: opacities[i] }]}
                  pointerEvents="none"
                >
                  <Video
                    source={src}
                    style={styles.video}
                    resizeMode={ResizeMode.COVER}
                    isLooping
                    shouldPlay={isFocused && activeIndex === i}
                    useNativeControls={false}
                    isMuted
                  />
                </Animated.View>
              ))}
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    alignSelf: 'stretch',
    paddingLeft: CAROUSEL_PAD_LEFT,
    paddingRight: CAROUSEL_PAD_RIGHT,
    overflow: 'visible',
  },
  /** Media right edge lines up with root padding (24px from screen, same as settings pill) */
  slideRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: ROW_GAP,
    overflow: 'visible',
  },
  mediaCol: {
    width: MEDIA_SIZE,
    height: MEDIA_SIZE,
    flexShrink: 0,
    overflow: 'visible',
  },
  /** Outside stroke: outer ring (padding = stroke) + soft drop shadow */
  mediaStrokeOuter: {
    width: MEDIA_SIZE,
    height: MEDIA_SIZE,
    borderRadius: OUTER_RADIUS,
    padding: STROKE_W,
    backgroundColor: STROKE_COLOR,
    ...Platform.select({
      ios: {
        shadowColor: '#03594D',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.25,
        shadowRadius: 14,
      },
      android: {
        elevation: 12,
      },
      default: {},
    }),
  },
  /** Inner 40px rounded square clip — video/image at 80% opacity */
  mediaInner: {
    flex: 1,
    borderRadius: MEDIA_RADIUS,
    overflow: 'hidden',
    backgroundColor: 'rgba(250, 251, 247, 1)',
    opacity: 1
  },
  videoLayer: {
    ...StyleSheet.absoluteFillObject,
  },
  video: {
    width: '100%',
    height: '100%',
  },
  /** Left: top text, bottom pill — explicit width (old `rightCol` share), no flex grow */
  leftCol: {
    width: TEXT_COL_W,
    flexShrink: 0,
    minHeight: MEDIA_SIZE,
    justifyContent: 'space-between',
    paddingTop: 2,
    paddingBottom: 2,
    paddingRight: spacing.xs,
  },
  desc: {
    fontFamily: 'MontserratAlternates_300Light',
    fontSize: typography.fontSize.base,
    lineHeight: 24,
    textAlign: 'left',
    color: colors.primary,
    flexShrink: 1,
  },
  /** Matches AccountScreen `langOuter` / `langFront` — width 105; left-aligned with desc */
  pillCta: {
    alignSelf: 'flex-start',
    marginLeft: -10,
  },
  ctaOuter: {
    paddingLeft: 2,
    paddingBottom: 4,
    width: 122,
  },
  ctaShadow: {
    position: 'absolute',
    top: 4,
    left: 0,
    right: 2,
    bottom: 0,
    borderRadius: 999,
    backgroundColor: '#03594D',
  },
  ctaFront: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 8,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#03594D',
  },
  ctaLabel: {
    fontFamily: 'MontserratAlternates_400Regular',
    fontSize: 15,
    color: '#03594D',
  },
});
