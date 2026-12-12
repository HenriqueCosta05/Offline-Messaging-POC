import { fileURLToPath } from 'node:url';

import { mergeConfig } from 'vitest/config';

import { baseConfig } from '../../vitest.base.mts';

// Logic layers only: screens and components need a native renderer, so they stay out of coverage.
// react-native becomes react-native-web so logic that imports `@offline/ui` runtime helpers loads.
export default mergeConfig(
  baseConfig(import.meta.dirname, ['src/{adapters,state,lib}/**/*.{ts,tsx}'], { '@': fileURLToPath(new URL('./src', import.meta.url)) }),
  {
    resolve: { alias: [{ find: /^react-native$/, replacement: 'react-native-web' }] },
    test: { server: { deps: { inline: ['react-native-web'] } } },
  },
);
