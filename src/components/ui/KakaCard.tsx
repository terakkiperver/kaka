import React from 'react';
import { View, ViewStyle, StyleSheet } from 'react-native';
import { colors, borderRadius, shadows } from '../../config/designSystem';

interface Props {
  children: React.ReactNode;
  style?: ViewStyle;
  bg?: string;
}

export default function KakaCard({ children, style, bg = '#FFFFFF' }: Props) {
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: bg },
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: borderRadius['2xl'],
    borderWidth: 2.5,
    borderColor: colors.primary,
    padding: 20,
    shadowColor: colors.primary,
    shadowOffset: { width: 4, height: 5 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 5,
  },
});
