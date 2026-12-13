import { fileURLToPath } from 'node:url';

import { mergeConfig } from 'vitest/config';

import { baseConfig } from '../../vitest.base.mts';

const stub = (file: string) => fileURLToPath(new URL(`./src/test/${file}`, import.meta.url));

// Expo UI has no JS renderer in jsdom, so its modules are swapped for prop-recording stubs.
const alias = {
  '@expo/ui/swift-ui/modifiers': stub('swift-ui.tsx'),
  '@expo/ui/swift-ui': stub('swift-ui.tsx'),
  '@expo/ui/jetpack-compose/modifiers': stub('compose-ui.tsx'),
  '@expo/ui/jetpack-compose': stub('compose-ui.tsx'),
};

export default mergeConfig(baseConfig(import.meta.dirname, ['src/**/*.{ts,tsx}'], alias), {
  resolve: { alias: [{ find: /^react-native$/, replacement: 'react-native-web' }] },
  test: { environment: 'jsdom', setupFiles: [stub('setup.ts')], server: { deps: { inline: ['react-native-web'] } } },
});
