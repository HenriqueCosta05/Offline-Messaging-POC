import { render, screen } from '@testing-library/react';
import { Text } from 'react-native';
import { describe, expect, it } from 'vitest';

import { colorsFor, darkColors, lightColors } from './colors';
import { MAX_FONT_SCALE, MIN_TARGET, radii, spacing, typography } from './scale';
import { ThemeProvider, useTheme } from './theme';

function Probe() {
  const { scheme, colors } = useTheme();
  return <Text>{`${scheme}:${colors.ground}`}</Text>;
}

describe('colorsFor', () => {
  it('picks the palette by scheme', () => {
    expect(colorsFor('dark')).toBe(darkColors);
    expect(colorsFor('light')).toBe(lightColors);
  });
});

describe('useTheme', () => {
  it('falls back to light without a system preference', () => {
    render(<Probe />);
    expect(screen.getByText(`light:${lightColors.ground}`)).toBeTruthy();
  });

  it('honours a pinned scheme', () => {
    render(
      <ThemeProvider scheme="dark">
        <Probe />
      </ThemeProvider>,
    );
    expect(screen.getByText(`dark:${darkColors.ground}`)).toBeTruthy();
  });
});

describe('scale', () => {
  it('keeps the touch target at 44 and spacing on the 4pt grid', () => {
    expect(MIN_TARGET).toBe(44);
    expect(Object.values(spacing).every((value) => value % 4 === 0)).toBe(true);
  });

  it('gives every type style room for its glyphs and caps dynamic type', () => {
    expect(Object.values(typography).every((style) => style.lineHeight > style.fontSize)).toBe(true);
    expect(radii.bubble).toBeGreaterThan(radii.tight);
    expect(MAX_FONT_SCALE).toBeGreaterThan(1);
  });
});
