import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, StyleSheet, TouchableOpacity, Animated, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useIsFocused, useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import Svg, { Ellipse, Path, Rect } from 'react-native-svg';
import AnimatedMenuButton from '../components/ui/AnimatedMenuButton';
import VeniTokenHeaderButton from '../components/ui/VeniTokenHeaderButton';
import VeniLogo, {
  VENI_LOGO_HEIGHT_COMPACT,
  VENI_LOGO_WIDTH_COMPACT,
} from '../components/ui/VeniLogo';
import HomePromoCarousel from '../components/home/HomePromoCarousel';
import { useProfileStore } from '../store/profileStore';
import { useHomeTourStore, TourTargetKey, TourRect } from '../store/homeTourStore';

const VENI_ICON_LAYER_W = 200;
const VENI_ICON_LAYER_H = 170;
/** Uniform scale for the mascot (smaller on screen) */
const VENI_ICON_SCALE = 0.85;
/**
 * Vertical space reserved under the header for the mascot row (carousel sits below).
 * Rotated 200×170 @ scale fits in ~144×170 visual AABB — keep margin so nothing is cropped.
 */
const VENI_ICON_ZONE_HEIGHT = 200;
/** Slight left offset (screen edge can still crop a sliver without hiding the face) */
const VENI_ICON_LEFT_NUDGE = -48;
/** Vertical offset so the mascot sits nicely after rotation */
const VENI_ICON_ROTATE_TOP = 4;
/** Must match `veniIconMascotWrap.top` + zone height + gap under mascot */
const VENI_ICON_TOP = 188;
const GAP_BELOW_VENI_ICON = 40;
/** Layout tuned on ~iPhone 15 Pro; taller phones get extra carousel offset below. */
const HOME_LAYOUT_REF_HEIGHT = 852;
const PROMO_CAROUSEL_TOP_BASE =
  VENI_ICON_TOP + VENI_ICON_ZONE_HEIGHT + GAP_BELOW_VENI_ICON;

function promoCarouselTopForScreen(screenHeight: number): number {
  const extra = Math.max(0, screenHeight - HOME_LAYOUT_REF_HEIGHT) * 0.5;
  return Math.round(PROMO_CAROUSEL_TOP_BASE + extra);
}
/** Mascot wrap below token; rotated layer above (also above VeniTokenHeaderButton z=12) */
const VENI_ICON_CLIP_Z = 13;
const VENI_ICON_LAYER_Z = 14;

/** Menu pill ~top 80 + height 53; stack sits just under it, same right inset */
/** Below menu pill — raised vs 218 so clone + sounds sit a bit higher */
const HEADER_CIRCLE_STACK_TOP = 200;
/** Promo / neo pill palette */
const HOME_VOICE_CLONE_CIRCLE_BG = '#FFFF95';
const HOME_SOUNDS_CIRCLE_BG = '#FCCDDC';
const HEADER_CIRCLE_STACK_RIGHT = 22;
const HEADER_CIRCLE_GAP = 12;
/** Same as `FloatingNavBar` Library / Home tab `AnimatedNavCircleButton` (circleSize 52). */
const NEO_HEADER_CIRCLE_SIZE = 52;
const NAV_ICON_STROKE = 'rgba(3,89,77,0.7)';

function NotesIcon() {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
      <Path
        d="M9 18V7l10-2v11M9 18c0 1.66-1.34 3-3 3s-3-1.34-3-3 1.34-3 3-3c.35 0 .69.06 1 .17M19 16c0 1.66-1.34 3-3 3s-3-1.34-3-3 1.34-3 3-3c.35 0 .69.06 1 .17"
        stroke={NAV_ICON_STROKE}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** Voice clone — matches neo header stroke style */
function MicrophoneIcon() {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 14a3 3 0 0 0 3-3V5a3 3 0 1 0-6 0v6a3 3 0 0 0 3 3Z"
        stroke={NAV_ICON_STROKE}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M19 10v1a7 7 0 0 1-14 0v-1M12 18v3M8 21h8"
        stroke={NAV_ICON_STROKE}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** Mirrors `AppNavigator` `AnimatedNavCircleButton` (Library tab) — sizes, shadow, press spring. */
function NeoCircleActionButton({
  onPress,
  bg,
  children,
  accessibilityLabel,
}: {
  onPress: () => void;
  bg: string;
  children: React.ReactNode;
  accessibilityLabel: string;
}) {
  const anim = useRef(new Animated.Value(0)).current;
  const circleSize = NEO_HEADER_CIRCLE_SIZE;

  const onPressIn = () =>
    Animated.timing(anim, { toValue: 1, duration: 90, useNativeDriver: true }).start();
  const onPressOut = () =>
    Animated.spring(anim, {
      toValue: 0,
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
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.neoNavCircleOuter,
        { width: circleSize + 2, height: circleSize + 4 },
      ]}
    >
      <View style={[styles.neoNavCircleShadow, { width: circleSize, height: circleSize }]} />
      <Animated.View
        style={[
          styles.neoNavCircleFront,
          {
            width: circleSize,
            height: circleSize,
            backgroundColor: bg,
            transform: [{ translateX }, { translateY }],
          },
        ]}
      >
        {children}
      </Animated.View>
    </TouchableOpacity>
  );
}

function VeniIconOpenFace() {
  return (
    <Svg width={200} height={170} viewBox="0 0 160 136" fill="none">
      <Path
        d="M124 64C143.882 64 160 80.1178 160 100C160 119.882 143.882 136 124 136H36C16.1178 136 0 119.882 0 100C0 80.1177 16.1177 64 36 64H124ZM73.5996 108.8C73.5996 109.64 73.7653 110.473 74.0869 111.249C74.4085 112.026 74.8803 112.731 75.4746 113.325C76.0689 113.919 76.7744 114.391 77.5508 114.713C78.3272 115.034 79.1597 115.2 80 115.2C80.8403 115.2 81.6729 115.034 82.4492 114.713C83.2256 114.391 83.9312 113.919 84.5254 113.325C85.1196 112.731 85.5905 112.025 85.9121 111.249C86.2337 110.473 86.3994 109.64 86.3994 108.8H73.5996ZM60.8008 89.6006C57.2662 89.6006 54.4004 92.4654 54.4004 96C54.4004 99.5346 57.2662 102.4 60.8008 102.4C64.3352 102.4 67.2002 99.5345 67.2002 96C67.2001 92.4656 64.3352 89.6008 60.8008 89.6006ZM99.2002 89.6006C95.6656 89.6006 92.7999 92.4654 92.7998 96C92.7998 99.5346 95.6656 102.4 99.2002 102.4C102.735 102.4 105.6 99.5345 105.6 96C105.6 92.4656 102.735 89.6008 99.2002 89.6006Z"
        fill="#03594D"
      />
      <Rect x={34} y={24} width={40} height={40} fill="#03594D" />
      <Ellipse cx={54} cy={24} rx={20} ry={24} fill="#03594D" />
      <Rect x={86} y={24} width={40} height={40} fill="#03594D" />
      <Ellipse cx={106} cy={24} rx={20} ry={24} fill="#03594D" />
    </Svg>
  );
}

function VeniIconBlinkFace() {
  return (
    <Svg width={200} height={170} viewBox="0 0 160 136" fill="none">
      <Rect x={34} y={24} width={40} height={40} fill="#03594D" />
      <Ellipse cx={54} cy={24} rx={20} ry={24} fill="#03594D" />
      <Rect x={86} y={24} width={40} height={40} fill="#03594D" />
      <Ellipse cx={106} cy={24} rx={20} ry={24} fill="#03594D" />
      <Path
        d="M124 64C143.882 64 160 80.1178 160 100C160 119.882 143.882 136 124 136H36C16.1178 136 0 119.882 0 100C0 80.1177 16.1177 64 36 64H124ZM73.5996 108.8C73.5996 109.64 73.7653 110.473 74.0869 111.249C74.4085 112.026 74.8803 112.731 75.4746 113.325C76.0689 113.919 76.7744 114.391 77.5508 114.713C78.3272 115.034 79.1597 115.2 80 115.2C80.8403 115.2 81.6729 115.034 82.4492 114.713C83.2256 114.391 83.9312 113.919 84.5254 113.325C85.1196 112.731 85.5905 112.025 85.9121 111.249C86.2337 110.473 86.3994 109.64 86.3994 108.8H73.5996ZM60.8008 89.6006C57.2662 89.6006 54.4004 92.4654 54.4004 96C54.4004 99.5346 57.2662 102.4 60.8008 102.4C64.3352 102.4 67.2002 99.5345 67.2002 96C67.2001 92.4656 64.3352 89.6008 60.8008 89.6006ZM92.7998 96C92.7998 96.8405 92.9655 97.6727 93.2871 98.4492C93.6087 99.2257 94.0805 99.9311 94.6748 100.525C95.2691 101.12 95.9746 101.591 96.751 101.913C97.5274 102.235 98.3599 102.4 99.2002 102.4C100.041 102.4 100.873 102.235 101.649 101.913C102.426 101.591 103.131 101.12 103.726 100.525C104.32 99.9312 104.791 99.2256 105.112 98.4492C105.434 97.6727 105.6 96.8405 105.6 96H92.7998Z"
        fill="#03594D"
      />
    </Svg>
  );
}

function VeniIcon({ blinkSignal }: { blinkSignal: number }) {
  const [isBlinking, setIsBlinking] = useState(false);
  const blinkTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (blinkTimeoutRef.current) {
        clearTimeout(blinkTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (blinkSignal <= 0) return;
    if (blinkTimeoutRef.current) {
      clearTimeout(blinkTimeoutRef.current);
    }
    setIsBlinking(true);
    blinkTimeoutRef.current = setTimeout(() => {
      setIsBlinking(false);
      blinkTimeoutRef.current = null;
    }, 170);
  }, [blinkSignal]);

  return (
    <View style={{ width: VENI_ICON_LAYER_W, height: VENI_ICON_LAYER_H }}>
      {isBlinking ? <VeniIconBlinkFace /> : <VeniIconOpenFace />}
    </View>
  );
}

export default function HomeScreen() {
  const { t } = useTranslation();
  const { height: screenHeight } = useWindowDimensions();
  const promoCarouselTop = promoCarouselTopForScreen(screenHeight);
  const rootNav = useNavigation<any>();
  const { profiles } = useProfileStore();
  const [blinkSignal, setBlinkSignal] = useState(0);

  const registerTarget = useHomeTourStore((s) => s.registerTarget);
  const maybeBeginTour = useHomeTourStore((s) => s.maybeBegin);
  const voiceCloneRef = useRef<View>(null);
  const lullabiesRef = useRef<View>(null);
  const tokenRef = useRef<View>(null);
  const isFocused = useIsFocused();

  const handlePromoLibrary = useCallback(() => {
    rootNav.navigate('LibraryTab', {
      screen: 'Library',
      params: { initialSource: 'ready' },
    });
  }, [rootNav]);

  const handleOpenSounds = useCallback(() => {
    rootNav.navigate('Sounds');
  }, [rootNav]);

  const handleOpenVoiceClone = useCallback(() => {
    rootNav.navigate('VoiceClone');
  }, [rootNav]);

  const handlePromoCreate = useCallback(() => {
    if (profiles.length === 0) {
      rootNav.navigate('HomeTab', { screen: 'ProfileCreate' });
    } else {
      rootNav.navigate('HomeTab', {
        screen: 'StoryForm',
        params: {
          profileId: profiles[0].profile_id,
          profileName: profiles[0].child_name,
        },
      });
    }
  }, [rootNav, profiles]);

  /** Blink mascot shortly after focus (replaces VeniHeaderText animation complete). */
  useFocusEffect(
    useCallback(() => {
      const id = setTimeout(() => {
        setBlinkSignal((prev) => prev + 1);
      }, 700);
      return () => clearTimeout(id);
    }, [])
  );

  const setupHomeTour = useCallback(() => {
    const measure = (key: TourTargetKey, node: View | null) => {
      node?.measureInWindow((x, y, width, height) => {
        if (width > 0 && height > 0) {
          registerTarget(key, { x, y, width, height } as TourRect);
        }
      });
    };
    const id = setTimeout(() => {
      measure('voiceClone', voiceCloneRef.current);
      measure('lullabies', lullabiesRef.current);
      measure('token', tokenRef.current);
      void maybeBeginTour();
    }, 450);
    return () => clearTimeout(id);
  }, [registerTarget, maybeBeginTour]);

  /** Measure targets + begin tour on focus and after fast refresh remount. */
  useFocusEffect(setupHomeTour);
  useEffect(() => {
    if (!isFocused) return;
    return setupHomeTour();
  }, [isFocused, setupHomeTour]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <AnimatedMenuButton
        onPress={() => rootNav.navigate('AccountTab')}
        style={styles.menuBtnOuter}
      />

      <View style={styles.headerCircleStack} pointerEvents="box-none">
        <View style={styles.headerCircleStackInner} pointerEvents="box-none">
          <View ref={voiceCloneRef} collapsable={false}>
            <NeoCircleActionButton
              bg={HOME_VOICE_CLONE_CIRCLE_BG}
              onPress={handleOpenVoiceClone}
              accessibilityLabel={t('home.voiceCloneCircleA11y')}
            >
              <MicrophoneIcon />
            </NeoCircleActionButton>
          </View>
          <View style={{ height: HEADER_CIRCLE_GAP }} />
          <View ref={lullabiesRef} collapsable={false}>
            <NeoCircleActionButton
              bg={HOME_SOUNDS_CIRCLE_BG}
              onPress={handleOpenSounds}
              accessibilityLabel={t('home.soundsA11y')}
            >
              <NotesIcon />
            </NeoCircleActionButton>
          </View>
        </View>
      </View>

      <VeniTokenHeaderButton ref={tokenRef} />

      <View style={styles.veniIconMascotWrap} pointerEvents="none">
        <View style={styles.veniIconRotated}>
          <VeniIcon blinkSignal={blinkSignal} />
        </View>
      </View>

      <View style={styles.veniTextWrap} pointerEvents="none">
        <VeniLogo
          compact
          width={VENI_LOGO_WIDTH_COMPACT}
          height={VENI_LOGO_HEIGHT_COMPACT}
        />
      </View>

      <View style={[styles.promoWrap, { top: promoCarouselTop }]}>
        <HomePromoCarousel
          onPressLibrary={handlePromoLibrary}
          onPressVoiceClone={handleOpenVoiceClone}
          onPressCreate={handlePromoCreate}
        />
      </View>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#FAFBF7',
  },

  // ── Menu button
  menuBtnOuter: {
    position: 'absolute',
    right: 24,
    top: 80,
    width: 44,
    height: 53,
    zIndex: 20,
  },

  headerCircleStack: {
    position: 'absolute',
    right: HEADER_CIRCLE_STACK_RIGHT,
    top: HEADER_CIRCLE_STACK_TOP,
    zIndex: 21,
    alignItems: 'flex-end',
  },
  /** Voice clone (üst) + Sounds (alt) */
  headerCircleStackInner: {
    marginTop: 12,
    alignItems: 'flex-end',
  },
  /** Same as `navStyles.navBtnOuter` in AppNavigator */
  neoNavCircleOuter: {
    paddingLeft: 2,
    paddingBottom: 4,
  },
  neoNavCircleShadow: {
    position: 'absolute',
    top: 4,
    left: 0,
    backgroundColor: '#03594D',
    borderRadius: 999,
  },
  neoNavCircleFront: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#03594D',
    alignItems: 'center',
    justifyContent: 'center',
  },

  /**
   * Mascot zone — `overflow: 'visible'` so rotate+scale isn’t cropped (hidden was cutting the icon).
   * Reserve `VENI_ICON_ZONE_HEIGHT` so the carousel clears the character.
   */
  veniIconMascotWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: VENI_ICON_TOP,
    height: VENI_ICON_ZONE_HEIGHT,
    overflow: 'visible',
    zIndex: VENI_ICON_CLIP_Z,
    elevation: VENI_ICON_CLIP_Z,
  },
  veniIconRotated: {
    marginLeft: VENI_ICON_LEFT_NUDGE,
    marginTop: VENI_ICON_ROTATE_TOP,
    width: VENI_ICON_LAYER_W,
    height: VENI_ICON_LAYER_H,
    opacity: 0.5,
    zIndex: VENI_ICON_LAYER_Z,
    elevation: VENI_ICON_LAYER_Z,
    transform: [{ rotate: '90deg' }, { scale: VENI_ICON_SCALE }],
  },

  // Match OnboardingScreen `veniLogoPager` — same position & size as VeniLogo
  veniTextWrap: {
    position: 'absolute',
    left: '28%',
    top: 90,
    marginLeft: -68,
    overflow: 'visible',
    zIndex: 9,
  },

  promoWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 9,
    alignItems: 'center',
  },
});
