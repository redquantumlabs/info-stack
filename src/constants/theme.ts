export interface AppTheme {
  isDark: boolean;
  colors: {
    primary: string;
    primarySoft: string;
    primaryText: string;
    secondary: string;
    secondarySoft: string;
    accent: string;
    accentSoft: string;
    background: string;
    surface: string;
    surfaceAlt: string;
    surfaceElevated: string;
    border: string;
    borderStrong: string;
    text: string;
    textSecondary: string;
    textMuted: string;
    textInverse: string;
    danger: string;
    dangerSoft: string;
    success: string;
    successSoft: string;
    warning: string;
    warningSoft: string;
    overlay: string;
    tabBar: string;
    shadow: string;
  };
  spacing: {
    xs: number;
    sm: number;
    md: number;
    lg: number;
    xl: number;
    xxl: number;
  };
  radius: {
    sm: number;
    md: number;
    lg: number;
    xl: number;
    pill: number;
  };
  fontSize: {
    xs: number;
    sm: number;
    md: number;
    lg: number;
    xl: number;
    xxl: number;
    title: number;
  };
}

const commonSpacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
};

const commonRadius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 22,
  pill: 999,
};

const commonFontSize = {
  xs: 11,
  sm: 12,
  md: 14,
  lg: 16,
  xl: 18,
  xxl: 22,
  title: 26,
};

export const lightTheme: AppTheme = {
  isDark: false,
  colors: {
    primary: '#5267E8',
    primarySoft: '#EEF0FD',
    primaryText: '#3A4ED4',
    secondary: '#7B61FF',
    secondarySoft: '#F2EEFF',
    accent: '#F97316',
    accentSoft: '#FFF2E8',
    background: '#F7F8FC',
    surface: '#FFFFFF',
    surfaceAlt: '#F1F3F9',
    surfaceElevated: '#FFFFFF',
    border: '#E5E7F0',
    borderStrong: '#CFD4E3',
    text: '#111827',
    textSecondary: '#4B5563',
    textMuted: '#8B92A5',
    textInverse: '#FFFFFF',
    danger: '#DC2626',
    dangerSoft: '#FEECEC',
    success: '#059669',
    successSoft: '#E6F7F1',
    warning: '#D97706',
    warningSoft: '#FEF3DF',
    overlay: 'rgba(15, 23, 42, 0.48)',
    tabBar: '#FFFFFF',
    shadow: '#111827',
  },
  spacing: commonSpacing,
  radius: commonRadius,
  fontSize: commonFontSize,
};

export const darkTheme: AppTheme = {
  isDark: true,
  colors: {
    primary: '#6B7EFF',
    primarySoft: 'rgba(107, 126, 255, 0.16)',
    primaryText: '#9AA8FF',
    secondary: '#947DFF',
    secondarySoft: 'rgba(148, 125, 255, 0.16)',
    accent: '#FB923C',
    accentSoft: 'rgba(251, 146, 60, 0.16)',
    background: '#111318',
    surface: '#1D2028',
    surfaceAlt: '#262A35',
    surfaceElevated: '#232732',
    border: '#2D3240',
    borderStrong: '#3D4456',
    text: '#F3F4F6',
    textSecondary: '#B4BAC8',
    textMuted: '#7C8396',
    textInverse: '#111318',
    danger: '#F87171',
    dangerSoft: 'rgba(248, 113, 113, 0.15)',
    success: '#34D399',
    successSoft: 'rgba(52, 211, 153, 0.15)',
    warning: '#FBBF24',
    warningSoft: 'rgba(251, 191, 36, 0.15)',
    overlay: 'rgba(0, 0, 0, 0.68)',
    tabBar: '#171A21',
    shadow: '#000000',
  },
  spacing: commonSpacing,
  radius: commonRadius,
  fontSize: commonFontSize,
};
