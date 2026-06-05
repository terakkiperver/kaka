import React, { useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Animated } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import Svg, { Path, Circle } from 'react-native-svg';
import { colors } from '../../config/designSystem';
import { HomeStackParamList } from '../../types';
import { useTranslation } from 'react-i18next';
import AnimatedMenuButton from '../../components/ui/AnimatedMenuButton';
import VeniTokenHeaderButton from '../../components/ui/VeniTokenHeaderButton';

type Nav = StackNavigationProp<HomeStackParamList>;
type RouteType = RouteProp<HomeStackParamList, 'StoryChoice'>;

function ChevronLeft() {
  return (
    <Svg width={40} height={40} viewBox="0 0 24 24" fill="none">
      <Path
        d="M15 18l-6-6 6-6"
        stroke={colors.primary}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function VeniIcon({ width = 176, height = 150 }: { width?: number; height?: number }) {
  return (
    <Svg width={width} height={height} viewBox="0 0 160 136" fill="none">
      <Path
        d="M124 64C143.882 64 160 80.1178 160 100C160 119.882 143.882 136 124 136H36C16.1178 136 0 119.882 0 100C0 80.1177 16.1177 64 36 64H124ZM73.5996 108.8C73.5996 109.64 73.7653 110.473 74.0869 111.249C74.4085 112.026 74.8803 112.731 75.4746 113.325C76.0689 113.919 76.7744 114.391 77.5508 114.713C78.3272 115.034 79.1597 115.2 80 115.2C80.8403 115.2 81.6729 115.034 82.4492 114.713C83.2256 114.391 83.9312 113.919 84.5254 113.325C85.1196 112.731 85.5905 112.025 85.9121 111.249C86.2337 110.473 86.3994 109.64 86.3994 108.8H73.5996ZM60.8008 89.6006C57.2662 89.6006 54.4004 92.4654 54.4004 96C54.4004 99.5346 57.2662 102.4 60.8008 102.4C64.3352 102.4 67.2002 99.5345 67.2002 96C67.2001 92.4656 64.3352 89.6008 60.8008 89.6006ZM99.2002 89.6006C95.6656 89.6006 92.7999 92.4654 92.7998 96C92.7998 99.5346 95.6656 102.4 99.2002 102.4C102.735 102.4 105.6 99.5345 105.6 96C105.6 92.4656 102.735 89.6008 99.2002 89.6006Z"
        fill="#03594D"
      />
      <Path d="M34 24H74V64H34V24Z" fill="#03594D" />
      <Path d="M74 24C74 37.2548 65.0457 48 54 48C42.9543 48 34 37.2548 34 24C34 10.7452 42.9543 0 54 0C65.0457 0 74 10.7452 74 24Z" fill="#03594D" />
      <Path d="M86 24H126V64H86V24Z" fill="#03594D" />
      <Path d="M126 24C126 37.2548 117.046 48 106 48C94.9543 48 86 37.2548 86 24C86 10.7452 94.9543 0 106 0C117.046 0 126 10.7452 126 24Z" fill="#03594D" />
    </Svg>
  );
}

// ─── Animated neo-brutalist pill button ──────────────────────────────────────
function AnimatedChoicePill({
  fillColor,
  label,
  onPress,
}: {
  fillColor: string;
  label: string;
  onPress: () => void;
}) {
  const anim = useRef(new Animated.Value(0)).current;

  const handlePressIn = () => {
    Animated.timing(anim, { toValue: 1, duration: 90, useNativeDriver: true }).start();
  };

  const handlePressOut = () => {
    Animated.spring(anim, {
      toValue: 0,
      useNativeDriver: true,
      speed: 22,
      bounciness: 9,
    }).start();
  };

  const translateX = anim.interpolate({ inputRange: [0, 1], outputRange: [0, -2] });
  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [0, 4] });

  return (
    <TouchableOpacity
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      activeOpacity={1}
      style={styles.choicePillOuter}
    >
      <View style={styles.choicePillShadow} />
      <Animated.View
        style={[
          styles.choicePillFront,
          {
            backgroundColor: fillColor,
            transform: [{ translateX }, { translateY }],
          },
        ]}
      >
        <Text style={styles.choicePillLabel}>{label}</Text>
      </Animated.View>
    </TouchableOpacity>
  );
}

// ─── Screen ──────────────────────────────────────────────────────────────────

export default function StoryChoiceScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<Nav>();
  const rootNav = useNavigation<any>();
  const { params } = useRoute<RouteType>();

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>

      {/* Back chevron — always navigates to Home */}
      <TouchableOpacity
        onPress={() => navigation.popToTop()}
        activeOpacity={0.8}
        style={styles.backBtn}
      >
        <ChevronLeft />
      </TouchableOpacity>

      {/* Menu button — same position as HomeScreen (right: 24, top: 20) */}
      <AnimatedMenuButton
        onPress={() => rootNav.navigate('AccountTab')}
        style={styles.menuBtn}
      />

      <VeniTokenHeaderButton />

      {/* Main content — padded below the header buttons */}
      <View style={styles.content}>
        <View style={styles.titleContainer}>
          <Text style={styles.title}>
            {t('storyChoice.heroLine1')}
            {'\n'}
            {t('storyChoice.heroLine2')}
          </Text>
        </View>

        <View style={styles.choices}>
          <AnimatedChoicePill
            fillColor="#FFFF95"
            label={t('storyChoice.pillCustom')}
            onPress={() =>
              navigation.navigate('StoryForm', {
                profileId: params.profileId,
                profileName: params.profileName,
              })
            }
          />

          <AnimatedChoicePill
            fillColor="#FDC8D8"
            label={t('storyChoice.pillClassic')}
            onPress={() =>
              navigation.navigate('CustomizeStory', {
                profileId: params.profileId,
                profileName: params.profileName,
              })
            }
          />
        </View>
      </View>

      {/* Bottom decorative shape */}
      <View pointerEvents="none" style={styles.bottomDecor}>
        <VeniIcon />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#83EEA6',
  },

  // Header buttons — mirroring HomeScreen's absolute positioning
  backBtn: {
    position: 'absolute',
    left: 24,
    // top: 20 + (menuBtn height 53 - chevron height 40) / 2 = 26.5 → 27
    top: 87,
    opacity: 1,
    zIndex: 10,
  },
  menuBtn: {
    position: 'absolute',
    right: 24,
    top: 80,
    zIndex: 10,
  },

  // Main content starts below the header buttons; extra top padding sits the hero title lower
  content: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 124,
    paddingBottom: 80,
    zIndex: 5,
  },
  titleContainer: {
    marginBottom: 56,
    alignItems: 'center',
  },
  title: {
    fontFamily: 'MontserratAlternates_900Black',
    fontSize: 48,
    color: '#03594D',
    textAlign: 'center',
    letterSpacing: -1,
    lineHeight: 62,
    textTransform: 'uppercase',
  },
  choices: {
    flexDirection: 'column',
    gap: 50,
    width: '100%',
    alignItems: 'center',
    marginTop: 60,
  },
  choicePillOuter: {
    width: '100%',
    maxWidth: 300,
    paddingLeft: 2,
    paddingBottom: 4,
  },
  choicePillShadow: {
    position: 'absolute',
    top: 4,
    left: 0,
    right: 2,
    bottom: 0,
    backgroundColor: '#03594D',
    borderRadius: 999,
  },
  choicePillFront: {
    minHeight: 68,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#03594D',
    paddingHorizontal: 24,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choicePillLabel: {
    fontFamily: 'MontserratAlternates_400Regular',
    fontSize: 16,
    color: '#03594D',
    textAlign: 'center',
    lineHeight: 28,
    letterSpacing: -0.3,

  },
  bottomDecor: {
    position: 'absolute',
    bottom: -16,
    right: 40,
    zIndex: 0,
  },
});
