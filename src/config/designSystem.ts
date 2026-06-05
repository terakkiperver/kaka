// Design System Configuration — Kaka Brand

export const colors = {
  primary: '#03594d',
  primaryLight: '#04746a',
  accent: '#82eda6',
  accentLight: '#a8f2be',
  bgPink: '#fccddc',
  yellow: '#fffd94',
  purple: '#f6bbfd',

  success: '#34C759',
  warning: '#FF9500',
  error: '#FF3B30',
  info: '#5AC8FA',

  gray50: '#F9FAFB',
  gray100: '#F3F4F6',
  gray200: '#E5E7EB',
  gray300: '#D1D5DB',
  gray400: '#9CA3AF',
  gray500: '#6B7280',
  gray600: '#4B5563',
  gray700: '#374151',
  gray800: '#1F2937',
  gray900: '#111827',

  background: '#FFFFFF',
  backgroundSecondary: '#fccddc',
  backgroundTertiary: '#82eda6',

  textPrimary: '#03594d',
  textSecondary: 'rgba(3,89,77,0.6)',
  textTertiary: 'rgba(3,89,77,0.4)',
  textInverse: '#FFFFFF',
  textOnDark: '#fccddc',

  border: 'rgba(3,89,77,0.3)',
  borderStrong: '#03594d',
  borderLight: 'rgba(3,89,77,0.15)',

  /** Voice clone screen (Figma 1027-504) */
  voiceCloneYellow: '#FFF59D',
  voiceCloneShadowGreen: '#00695C',
  voiceCloneOrange: '#FF9500',
  voiceCloneTeal: '#004D40',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
  xxxl: 64,
};

export const typography = {
  fontSize: {
    xs: 12,
    sm: 14,
    base: 16,
    lg: 18,
    xl: 20,
    '2xl': 24,
    '3xl': 30,
    '4xl': 36,
    '5xl': 48,
  },
  fontWeight: {
    normal: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const,
  },
  fontWeightNumber: {
    normal: 400,
    medium: 500,
    semibold: 600,
    bold: 700,
  },
  lineHeight: {
    tight: 1.2,
    normal: 1.5,
    relaxed: 1.75,
  },
};

export const borderRadius = {
  none: 0,
  sm: 4,
  md: 8,
  lg: 12,
  xl: 16,
  '2xl': 24,
  full: 9999,
};

export const shadows = {
  sm: {
    shadowColor: '#03594d',
    shadowOffset: { width: 2, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
    elevation: 2,
  },
  md: {
    shadowColor: '#03594d',
    shadowOffset: { width: 4, height: 5 },
    shadowOpacity: 0.25,
    shadowRadius: 0,
    elevation: 5,
  },
  lg: {
    shadowColor: '#03594d',
    shadowOffset: { width: 4, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 0,
    elevation: 8,
  },
};

export const theme = {
  colors,
  spacing,
  typography,
  borderRadius,
  shadows,
};

export default theme;
