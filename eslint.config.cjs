// Lint config for domains/* and packages/*. Apps bring their own (apps/mobile uses the Expo preset).
const tseslint = require('typescript-eslint');
const { boundaries, imports, metrics } = require('./eslint.base.config.cjs');

module.exports = [
  { ignores: ['apps/**', '**/dist/**', '**/coverage/**', '**/node_modules/**', '.nx/**'] },
  tseslint.configs.base,
  boundaries,
  imports,
  ...metrics,
];
