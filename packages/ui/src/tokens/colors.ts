import { Brand } from './brand';

export type Scheme = 'light' | 'dark';

export type ColorTokens = {
  ground: string;
  surface: string;
  accent: string;
  text: string;
  textMuted: string;
  textFaint: string;
  cta: string;
  onCta: string;
  error: string;
  onError: string;
  bubbleOut: string;
  bubbleIn: string;
  positive: string;
  onPositive: string;
};

export const darkColors: ColorTokens = {
  ground: Brand.ground,
  surface: Brand.field,
  accent: Brand.accent,
  text: Brand.onGround,
  textMuted: Brand.muted,
  textFaint: Brand.pending,
  cta: Brand.cta,
  onCta: Brand.onCta,
  error: Brand.error,
  onError: '#410002',
  bubbleOut: Brand.accent,
  bubbleIn: Brand.field,
  positive: '#7fe3a0',
  onPositive: '#0f2a18',
};

export const lightColors: ColorTokens = {
  ground: '#ffffff',
  surface: '#f3eef5',
  accent: '#d9c8dc',
  text: '#1d1320',
  textMuted: '#5a5160',
  textFaint: '#6a6270',
  cta: '#2f2235',
  onCta: '#ffffff',
  error: '#b3261e',
  onError: '#ffffff',
  bubbleOut: '#e8d5ec',
  bubbleIn: '#f3eef5',
  positive: '#1b6e3a',
  onPositive: '#ffffff',
};

export const colorsFor = (scheme: Scheme): ColorTokens => (scheme === 'dark' ? darkColors : lightColors);

/** Fixed hues, all at least 4.5:1 against white text; picked by id hash. */
export const AVATAR_COLORS = ['#8e3b5f', '#a3472f', '#1f6f5c', '#2b5fa8', '#6b46a8', '#7a5a12', '#a03d3d', '#2f6b2f'] as const;
