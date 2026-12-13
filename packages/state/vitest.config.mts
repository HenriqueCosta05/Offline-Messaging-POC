import { mergeConfig } from 'vitest/config';

import { baseConfig } from '../../vitest.base.mts';

export default mergeConfig(baseConfig(import.meta.dirname), { test: { environment: 'jsdom' } });
