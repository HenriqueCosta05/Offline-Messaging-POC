import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { colorsFor, type ColorTokens, type Scheme } from './colors';
import { radii, spacing, typography } from './scale';

export type Theme = {
  scheme: Scheme;
  colors: ColorTokens;
  spacing: typeof spacing;
  radii: typeof radii;
  type: typeof typography;
};

const ForcedScheme = createContext<Scheme | null>(null);

/** Pins a subtree to one scheme; without it the system scheme applies. */
export function ThemeProvider({ scheme, children }: { scheme: Scheme; children: ReactNode }) {
  return <ForcedScheme.Provider value={scheme}>{children}</ForcedScheme.Provider>;
}

export function useTheme(): Theme {
  const forced = useContext(ForcedScheme);
  const system = useColorScheme();
  const scheme: Scheme = forced ?? (system === 'dark' ? 'dark' : 'light');
  return useMemo(() => ({ scheme, colors: colorsFor(scheme), spacing, radii, type: typography }), [scheme]);
}
