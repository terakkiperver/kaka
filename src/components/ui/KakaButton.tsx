import React from 'react';
import {
  TouchableOpacity,
  Text,
  ActivityIndicator,
  ViewStyle,
  TextStyle,
  StyleSheet,
} from 'react-native';
import { colors, spacing, borderRadius, typography } from '../../config/designSystem';

type Variant = 'primary' | 'accent' | 'yellow' | 'purple' | 'outline' | 'ghost';
type Size = 'sm' | 'md' | 'lg';

interface Props {
  title: string;
  onPress: () => void;
  variant?: Variant;
  size?: Size;
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
  textStyle?: TextStyle;
  fullWidth?: boolean;
}

const variantStyles: Record<Variant, { bg: string; text: string; border?: string }> = {
  primary: { bg: colors.primary, text: '#FFFFFF' },
  accent: { bg: colors.accent, text: colors.primary },
  yellow: { bg: colors.yellow, text: colors.primary },
  purple: { bg: colors.purple, text: colors.primary },
  outline: { bg: 'transparent', text: colors.primary, border: colors.primary },
  ghost: { bg: 'transparent', text: colors.primary },
};

const sizeStyles: Record<Size, { py: number; px: number; fontSize: number }> = {
  sm: { py: spacing.xs + 2, px: spacing.md, fontSize: typography.fontSize.sm },
  md: { py: spacing.sm + 4, px: spacing.lg, fontSize: typography.fontSize.base },
  lg: { py: spacing.md, px: spacing.xl, fontSize: typography.fontSize.lg },
};

export default function KakaButton({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  disabled = false,
  loading = false,
  style,
  textStyle,
  fullWidth = false,
}: Props) {
  const vs = variantStyles[variant];
  const ss = sizeStyles[size];

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.8}
      style={[
        styles.base,
        {
          backgroundColor: disabled ? colors.gray300 : vs.bg,
          paddingVertical: ss.py,
          paddingHorizontal: ss.px,
          borderColor: vs.border ?? 'transparent',
          borderWidth: vs.border ? 2 : 0,
          alignSelf: fullWidth ? 'stretch' : 'flex-start',
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={vs.text} />
      ) : (
        <Text
          style={[
            styles.text,
            { color: disabled ? colors.gray500 : vs.text, fontSize: ss.fontSize },
            textStyle,
          ]}
        >
          {title}
        </Text>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: borderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2.5,
    borderColor: colors.primary,
    shadowColor: colors.primary,
    shadowOffset: { width: 3, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 4,
  },
  text: {
    fontWeight: '700',
    textAlign: 'center',
  },
});
