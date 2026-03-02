import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import Svg, { Path } from 'react-native-svg';
import { colors } from '../config/designSystem';
import AnimatedMenuButton from '../components/ui/AnimatedMenuButton';

export default function HomeScreen() {
  const rootNav = useNavigation<any>();

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>

      {/* ── Decorative top area ──────────────────────────────── */}
      <View style={styles.topArea}>

        {/* Left abstract half-circle shape */}
        <Svg
          width={85}
          height={110}
          viewBox="0 0 85 110"
          fill="none"
          style={styles.svgShape}
        >
          <Path
            d="M30 0C44.5869 2.84017e-06 58.5761 5.79488 68.8906 16.1094C79.2051 26.4239 85 40.4131 85 55C85 69.5869 79.2051 83.5761 68.8906 93.8906C58.7374 104.044 45.0234 109.818 30.6836 109.996L30 110H0V0H30ZM33 66C29.134 66 26 69.134 26 73C26 76.866 29.134 80 33 80C36.866 80 40 76.866 40 73C40 69.134 36.866 66 33 66ZM27 48C26.0807 48 25.1706 48.1814 24.3213 48.5332C23.472 48.885 22.6998 49.3998 22.0498 50.0498C21.3998 50.6998 20.885 51.472 20.5332 52.3213C20.1814 53.1706 20 54.0807 20 55C20 55.9193 20.1814 56.8294 20.5332 57.6787C20.885 58.528 21.3998 59.3002 22.0498 59.9502C22.6998 60.6002 23.472 61.115 24.3213 61.4668C25.1706 61.8186 26.0807 62 27 62V48ZM33 30C29.134 30 26 33.134 26 37C26 40.866 29.134 44 33 44C36.866 44 40 40.866 40 37C40 33.134 36.866 30 33 30Z"
            fill={colors.primary}
          />
        </Svg>

        {/* Menu / account button */}
        <AnimatedMenuButton
          onPress={() => rootNav.navigate('AccountTab')}
          style={styles.menuBtnOuter}
        />
      </View>

      {/* ── Hero title ───────────────────────────────────────── */}
      <View style={styles.titleArea}>
        <Text style={styles.title}>
          {'KİŞİSEL\nMASAL\nDÜNYASI'}
        </Text>
      </View>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.accent,
  },

  // ── Top decorative area
  topArea: {
    height: 140,
    position: 'relative',
  },
  svgShape: {
    position: 'absolute',
    top: 120,
    left: 0,
  },

  // ── Menu button
  menuBtnOuter: {
    position: 'absolute',
    right: 24,
    top: 20,
    width: 44,
    height: 53,
  },

  // ── Title
  titleArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 96,
    paddingHorizontal: 32,
  },
  title: {
    fontFamily: 'MontserratAlternates_900Black',
    fontSize: 52,
    color: colors.primary,
    textAlign: 'center',
    letterSpacing: -1,
    lineHeight: 64,
    textTransform: 'uppercase',
  },
});
