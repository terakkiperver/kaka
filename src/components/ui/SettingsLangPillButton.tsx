import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Animated } from 'react-native';
import Svg, { Path, Circle, Rect, G, Defs, ClipPath } from 'react-native-svg';

export function FlagTR({ width = 28, height = 18 }: { width?: number; height?: number }) {
  return (
    <Svg width={width} height={height} viewBox="0 0 28 18" fill="none">
      <Rect width={28} height={18} rx={3} fill="#E30A17" />
      <Circle cx={11} cy={9} r={4.5} fill="white" />
      <Circle cx={12.8} cy={9} r={3.5} fill="#E30A17" />
      <Path d="M17.5 9L19.2 6.8L21 9L19.2 11.2L17.5 9Z" fill="white" />
    </Svg>
  );
}

/** Same display height as `FlagTR` so lang pills share identical layout / shadow framing */
export function FlagEN({ width = 28, height = 18 }: { width?: number; height?: number }) {
  return (
    <Svg width={width} height={height} viewBox="0 0 20 13" fill="none">
      <Defs>
        <ClipPath id="settingsFlagEnClip">
          <Rect width={20} height={13} fill="white" />
        </ClipPath>
      </Defs>
      <G clipPath="url(#settingsFlagEnClip)">
        <Path d="M20 0H0V13H20V0Z" fill="#F0F0F0" />
        <Path d="M20 1.625H0V3.25009H20V1.625Z" fill="#D80027" />
        <Path d="M20 4.87524H0V6.50033H20V4.87524Z" fill="#D80027" />
        <Path d="M20 8.12476H0V9.74984H20V8.12476Z" fill="#D80027" />
        <Path d="M20 11.3743H0V12.9994H20V11.3743Z" fill="#D80027" />
        <Path d="M10 0H0V6.99979H10V0Z" fill="#2E52B2" />
        <Path d="M3.89837 2.86719L3.73709 3.35H3.21631L3.63762 3.64856L3.47634 4.13137L3.89766 3.83282L4.31897 4.13137L4.15769 3.64856L4.57901 3.35H4.05823L3.89837 2.86719Z" fill="#F0F0F0" />
        <Path d="M4.05967 5.09341L3.8991 4.6106L3.73782 5.09341H3.21704L3.63836 5.39197L3.47708 5.87478L3.89839 5.57623L4.31971 5.87478L4.15843 5.39197L4.57974 5.09341H4.05967Z" fill="#F0F0F0" />
        <Path d="M1.85801 5.09341L1.69744 4.6106L1.53616 5.09341H1.01538L1.4367 5.39197L1.27542 5.87478L1.69673 5.57623L2.11805 5.87478L1.95677 5.39197L2.37808 5.09341H1.85801Z" fill="#F0F0F0" />
        <Path d="M1.69744 2.86719L1.53616 3.35H1.01538L1.4367 3.64856L1.27542 4.13137L1.69673 3.83282L2.11805 4.13137L1.95677 3.64856L2.37808 3.35H1.8573L1.69744 2.86719Z" fill="#F0F0F0" />
        <Path d="M3.89837 1.12427L3.73709 1.60708H3.21631L3.63762 1.90564L3.47634 2.38845L3.89766 2.0899L4.31897 2.38845L4.15769 1.90564L4.57901 1.60708H4.05823L3.89837 1.12427Z" fill="#F0F0F0" />
        <Path d="M1.69744 1.12427L1.53616 1.60708H1.01538L1.4367 1.90564L1.27542 2.38845L1.69673 2.0899L2.11805 2.38845L1.95677 1.90564L2.37808 1.60708H1.8573L1.69744 1.12427Z" fill="#F0F0F0" />
        <Path d="M6.10027 2.86719L5.93899 3.35H5.41821L5.83953 3.64856L5.67825 4.13137L6.09956 3.83282L6.52088 4.13137L6.3596 3.64856L6.78091 3.35H6.26013L6.10027 2.86719Z" fill="#F0F0F0" />
        <Path d="M6.26084 5.09341L6.10027 4.6106L5.93899 5.09341H5.41821L5.83953 5.39197L5.67825 5.87478L6.09956 5.57623L6.52088 5.87478L6.3596 5.39197L6.78091 5.09341H6.26084Z" fill="#F0F0F0" />
        <Path d="M8.46323 5.09341L8.30267 4.6106L8.14139 5.09341H7.62061L8.04192 5.39197L7.88064 5.87478L8.30196 5.57623L8.72327 5.87478L8.56199 5.39197L8.98331 5.09341H8.46323Z" fill="#F0F0F0" />
        <Path d="M8.30193 2.86719L8.14065 3.35H7.61987L8.04119 3.64856L7.87991 4.13137L8.30122 3.83282L8.72254 4.13137L8.56126 3.64856L8.98257 3.35H8.46179L8.30193 2.86719Z" fill="#F0F0F0" />
        <Path d="M6.10027 1.12427L5.93899 1.60708H5.41821L5.83953 1.90564L5.67825 2.38845L6.09956 2.0899L6.52088 2.38845L6.3596 1.90564L6.78091 1.60708H6.26013L6.10027 1.12427Z" fill="#F0F0F0" />
        <Path d="M8.30193 1.12427L8.14065 1.60708H7.61987L8.04119 1.90564L7.87991 2.38845L8.30122 2.0899L8.72254 2.38845L8.56126 1.90564L8.98257 1.60708H8.46179L8.30193 1.12427Z" fill="#F0F0F0" />
      </G>
    </Svg>
  );
}

/** Germany — horizontal stripes (same 28×18 frame as `FlagTR` / `FlagEN`) */
export function FlagDE({ width = 28, height = 18 }: { width?: number; height?: number }) {
  return (
    <Svg width={width} height={height} viewBox="0 0 28 18" fill="none">
      <Defs>
        <ClipPath id="settingsFlagDeClip">
          <Rect width={28} height={18} rx={3} fill="white" />
        </ClipPath>
      </Defs>
      <G clipPath="url(#settingsFlagDeClip)">
        <Rect y={0} width={28} height={6} fill="#000000" />
        <Rect y={6} width={28} height={6} fill="#DD0000" />
        <Rect y={12} width={28} height={6} fill="#FFCE00" />
      </G>
    </Svg>
  );
}

/** Spain — simplified bicolor bands without escutcheon (legible at pill size) */
export function FlagES({ width = 28, height = 18 }: { width?: number; height?: number }) {
  return (
    <Svg width={width} height={height} viewBox="0 0 28 18" fill="none">
      <Defs>
        <ClipPath id="settingsFlagEsClip">
          <Rect width={28} height={18} rx={3} fill="white" />
        </ClipPath>
      </Defs>
      <G clipPath="url(#settingsFlagEsClip)">
        <Rect y={0} width={28} height={4.5} fill="#C60B1E" />
        <Rect y={4.5} width={28} height={9} fill="#FFC400" />
        <Rect y={13.5} width={28} height={4.5} fill="#C60B1E" />
      </G>
    </Svg>
  );
}

export type SettingsLangPillButtonProps = {
  label: string;
  /** Pass flag component; receives `width` / `height` when `compact` is set. */
  FlagComp: React.ComponentType<{ width?: number; height?: number }>;
  selected: boolean;
  onPress: () => void;
  /** Narrower pill, smaller flag — e.g. Voice Clone intro (3 langs in one row). */
  compact?: boolean;
};

/**
 * Account “Hikaye dili” satırı ile aynı neo-brutalist dil pill’i.
 */
export default function SettingsLangPillButton({
  label,
  FlagComp,
  selected,
  onPress,
  compact = false,
}: SettingsLangPillButtonProps) {
  const fw = compact ? 22 : 28;
  const fh = compact ? 14 : 18;
  /** 1 = neo “basılı” yüz (-2,+4); seçili pill bu konumda kalır. `useEffect` seçim değişince senkronlar. */
  const anim = useRef(new Animated.Value(selected ? 1 : 0)).current;

  useEffect(() => {
    Animated.spring(anim, {
      toValue: selected ? 1 : 0,
      useNativeDriver: true,
      speed: 22,
      bounciness: 9,
    }).start();
  }, [anim, selected]);

  const tx = anim.interpolate({ inputRange: [0, 1], outputRange: [0, -2] });
  const ty = anim.interpolate({ inputRange: [0, 1], outputRange: [0, 4] });

  const onPressIn = () =>
    Animated.timing(anim, { toValue: 1, duration: 90, useNativeDriver: true }).start();
  const onPressOut = () =>
    Animated.spring(anim, { toValue: selected ? 1 : 0, useNativeDriver: true, speed: 22, bounciness: 9 }).start();

  return (
    <TouchableOpacity
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      activeOpacity={1}
      style={[styles.outer, compact && styles.outerCompact]}
    >
      <View style={styles.shadow} />
      <Animated.View
        style={[
          styles.front,
          compact && styles.frontCompact,
          {
            backgroundColor: selected ? '#03594D' : '#FFFF95',
            transform: [{ translateX: tx }, { translateY: ty }],
          },
        ]}
      >
        <View style={[styles.flagSlot, compact && styles.flagSlotCompact]}>
          <FlagComp width={fw} height={fh} />
        </View>
        <Text
          style={[
            styles.label,
            compact && styles.labelCompact,
            { color: selected ? '#83EEA6' : '#03594D' },
          ]}
        >
          {label}
        </Text>
      </Animated.View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  outer: {
    paddingLeft: 2,
    paddingBottom: 4,
    width: 120,
  },
  outerCompact: {
    width: 92,
  },
  shadow: {
    position: 'absolute',
    top: 4,
    left: 0,
    right: 2,
    bottom: 0,
    borderRadius: 999,
    backgroundColor: '#03594D',
  },
  front: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 10,
    minHeight: 44,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#03594D',
  },
  frontCompact: {
    gap: 5,
    paddingVertical: 7,
    paddingHorizontal: 6,
    minHeight: 38,
  },
  flagSlot: {
    width: 28,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flagSlotCompact: {
    width: 22,
    height: 14,
  },
  label: {
    fontFamily: 'MontserratAlternates_400Regular',
    fontSize: 13,
    color: '#03594D',
  },
  labelCompact: {
    fontSize: 11,
    flexShrink: 1,
  },
});
