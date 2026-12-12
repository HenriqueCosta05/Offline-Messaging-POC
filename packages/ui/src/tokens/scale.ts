import { space } from '../spacing';

export const radii = { sm: 8, md: 12, lg: 14, bubble: 18, tight: 4, pill: 999 } as const;

export const spacing = { xs: space(1), sm: space(2), md: space(3), lg: space(5), xl: space(8) } as const;

/** Smallest touch target (points) on every platform. */
export const MIN_TARGET = 44;

/** Dynamic type stops growing here so layouts keep fitting. */
export const MAX_FONT_SCALE = 1.6;

type TypeStyle = { fontSize: number; lineHeight: number; fontWeight: '400' | '500' | '600' | '700' };

export const typography = {
  largeTitle: { fontSize: 34, lineHeight: 40, fontWeight: '700' },
  title: { fontSize: 22, lineHeight: 28, fontWeight: '600' },
  headline: { fontSize: 17, lineHeight: 22, fontWeight: '600' },
  body: { fontSize: 17, lineHeight: 22, fontWeight: '400' },
  subhead: { fontSize: 14, lineHeight: 19, fontWeight: '400' },
  footnote: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '500' },
} as const satisfies Record<string, TypeStyle>;
