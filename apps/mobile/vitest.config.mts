import { fileURLToPath } from 'node:url';

import { baseConfig } from '../../vitest.base.mts';

// Logic layers only: screens and components need a native renderer, so they stay out of coverage.
export default baseConfig(
  import.meta.dirname,
  ['src/{adapters,state,lib}/**/*.{ts,tsx}'],
  { '@': fileURLToPath(new URL('./src', import.meta.url)) },
);
