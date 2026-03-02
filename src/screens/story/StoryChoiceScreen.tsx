import React, { useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Animated } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import Svg, { Path, Circle } from 'react-native-svg';
import { colors } from '../../config/designSystem';
import { HomeStackParamList } from '../../types';
import AnimatedMenuButton from '../../components/ui/AnimatedMenuButton';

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

// ─── Animated neo-brutalist circle button ────────────────────────────────────
// Resting:  front circle at cx=50, cy=45  (offset +5 right, -6 up from shadow)
// Pressed:  front circle shifts to cx=45, cy=51 (aligns with shadow → shadow hidden)

function AnimatedChoiceButton({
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

  const translateX = anim.interpolate({ inputRange: [0, 1], outputRange: [0, -5] });
  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [0, 6] });

  return (
    <TouchableOpacity
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      activeOpacity={1}
      style={styles.choiceBtn}
    >
      <View style={styles.circleContainer}>
        {/* Shadow layer — fixed */}
        <Svg
          width={95}
          height={96}
          viewBox="0 0 95 96"
          fill="none"
          style={StyleSheet.absoluteFill}
        >
          <Circle cx={45} cy={51} r={45} fill="#03594D" />
        </Svg>

        {/* Front layer — springs on press */}
        <Animated.View
          style={[StyleSheet.absoluteFill, { transform: [{ translateX }, { translateY }] }]}
        >
          <Svg width={95} height={96} viewBox="0 0 95 96" fill="none">
            <Circle cx={50} cy={45} r={44} fill={fillColor} stroke="#03594D" strokeWidth={1} />
          </Svg>
        </Animated.View>
      </View>

      <Text style={styles.choiceLabel}>{label}</Text>
    </TouchableOpacity>
  );
}

// ─── Screen ──────────────────────────────────────────────────────────────────

export default function StoryChoiceScreen() {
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

      {/* Main content — padded below the header buttons */}
      <View style={styles.content}>
        <View style={styles.titleContainer}>
          <Text style={styles.title}>HİKAYE{'\n'}OLUŞTUR</Text>
        </View>

        <View style={styles.choices}>
          <AnimatedChoiceButton
            fillColor="#FFFF95"
            label="Sıfırdan yeni bir hikaye oluşturun"
            onPress={() =>
              navigation.navigate('StoryForm', {
                profileId: params.profileId,
                profileName: params.profileName,
              })
            }
          />

          <AnimatedChoiceButton
            fillColor="#FDC8D8"
            label="Hazır masallardan birini seçip özelleştirin"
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
        <Svg width={110} height={85} viewBox="0 0 110 85" fill="none">
          <Path
            d="M0 55C2.84018e-06 40.4131 5.79488 26.4239 16.1094 16.1094C26.4239 5.79488 40.4131 0 55 0C69.5869 0 83.5761 5.79488 93.8906 16.1094C104.044 26.2626 109.818 39.9766 109.996 54.3164L110 55V85H0L0 55ZM66 52C66 55.866 69.134 59 73 59C76.866 59 80 55.866 80 52C80 48.134 76.866 45 73 45C69.134 45 66 48.134 66 52ZM48 58C48 58.9193 48.1814 59.8294 48.5332 60.6787C48.885 61.528 49.3998 62.3002 50.0498 62.9502C50.6998 63.6002 51.472 64.115 52.3213 64.4668C53.1706 64.8186 54.0807 65 55 65C55.9193 65 56.8294 64.8186 57.6787 64.4668C58.528 64.115 59.3002 63.6002 59.9502 62.9502C60.6002 62.3002 61.115 61.528 61.4668 60.6787C61.8186 59.8294 62 58.9193 62 58H48ZM30 52C30 55.866 33.134 59 37 59C40.866 59 44 55.866 44 52C44 48.134 40.866 45 37 45C33.134 45 30 48.134 30 52Z"
            fill="#03594D"
          />
        </Svg>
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

  // Main content starts below the header buttons (menuBtn bottom = 20 + 53 = 73)
  content: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 80,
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
    gap: 56,
    width: '100%',
    alignItems: 'center',
  },
  choiceBtn: {
    alignItems: 'center',
    gap: 20,
  },
  circleContainer: {
    width: 95,
    height: 96,
  },
  choiceLabel: {
    fontFamily: 'MontserratAlternates_500Medium',
    fontSize: 17,
    color: '#03594D',
    textAlign: 'center',
    lineHeight: 24,
  },
  bottomDecor: {
    position: 'absolute',
    bottom: 0,
    right: 40,
    zIndex: 0,
  },
});
