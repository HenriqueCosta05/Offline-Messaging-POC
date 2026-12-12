import { defineConfig } from 'vitest/config';

const THRESHOLD = 80;

/** Shared vitest setup: tests next to the code, 80% coverage on `coverageInclude`. */
export function baseConfig(root: string, coverageInclude = ['src/**/*.{ts,tsx}'], alias: Record<string, string> = {}) {
  return defineConfig({
    root,
    resolve: { alias },
    test: {
      include: ['src/**/*.test.{ts,tsx}'],
      passWithNoTests: true,
      coverage: {
        provider: 'v8',
        include: coverageInclude,
        exclude: ['src/**/*.test.{ts,tsx}', 'src/**/index.ts', 'src/test/**'],
        thresholds: { lines: THRESHOLD, branches: THRESHOLD, functions: THRESHOLD, statements: THRESHOLD },
      },
    },
  });
}
