import { Platform } from 'react-native';

/**
 * SWANIRMIT brand palette.
 * Deep forest green · leaf green · warm cream · earthy brown · lotus-pink accent.
 */
export const palette = {
  background: '#FAF6EC',
  cream: '#F7F1E1',
  surface: '#FFFDF7',
  surfaceMuted: '#F1F1E1',
  forest: '#1F4D33',
  forestDark: '#123322',
  leaf: '#5C8B3C',
  leafSoft: '#E7F0D8',
  sage: '#E8EFDA',
  sageDeep: '#B9CF9F',
  brown: '#7A4E2C',
  brownSoft: '#F3E7D6',
  lotus: '#D98C96',
  lotusSoft: '#FBECEE',
  text: '#1F2A20',
  textMuted: '#5E6B55',
  line: '#E4E0CE',
  amber: '#A2661B',
  amberSoft: '#FBEED4',
  red: '#A83A32',
  redSoft: '#FAE5E1',
  blueSoft: '#E9F0E0',
  shadow: 'rgba(24, 48, 32, 0.10)',
};

export const font = Platform.select({
  ios: 'Avenir Next',
  android: 'sans-serif',
  default: 'system-ui',
});

/** Elegant serif used for headline typography. */
export const displayFont = Platform.select({
  ios: 'Georgia',
  android: 'serif',
  default: 'Georgia, "Times New Roman", serif',
});

export const radius = {
  small: 12,
  medium: 18,
  large: 26,
  pill: 999,
};

export const layout = {
  maxWidth: 760,
  pagePadding: 20,
};
