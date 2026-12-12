import { describe, expect, it } from 'vitest';

import { AVATAR_COLORS, darkColors, lightColors, type ColorTokens } from './colors';

const channel = (hex: string, offset: number) => {
  const value = parseInt(hex.slice(offset, offset + 2), 16) / 255;
  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
};

const luminance = (hex: string) => 0.2126 * channel(hex, 1) + 0.7152 * channel(hex, 3) + 0.0722 * channel(hex, 5);

const contrast = (a: string, b: string) => {
  const [lighter, darker] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (lighter + 0.05) / (darker + 0.05);
};

const PAIRS: [keyof ColorTokens, keyof ColorTokens][] = [
  ['text', 'ground'], ['text', 'surface'], ['text', 'accent'], ['text', 'bubbleOut'], ['text', 'bubbleIn'],
  ['textMuted', 'ground'], ['textMuted', 'surface'], ['textMuted', 'bubbleOut'], ['textMuted', 'bubbleIn'],
  ['textFaint', 'ground'], ['textFaint', 'surface'],
  ['onCta', 'cta'], ['onError', 'error'], ['onPositive', 'positive'],
  ['error', 'ground'], ['error', 'surface'], ['error', 'bubbleOut'], ['error', 'bubbleIn'],
];

describe.each([['light', lightColors], ['dark', darkColors]] as const)('%s colour tokens', (_scheme, colors) => {
  it.each(PAIRS)('%s on %s has at least 4.5:1 contrast', (foreground, background) => {
    expect(contrast(colors[foreground], colors[background])).toBeGreaterThanOrEqual(4.5);
  });
});

describe('avatar colours', () => {
  it.each(AVATAR_COLORS)('%s carries white initials at 4.5:1', (color) => {
    expect(contrast('#ffffff', color)).toBeGreaterThanOrEqual(4.5);
  });
});
