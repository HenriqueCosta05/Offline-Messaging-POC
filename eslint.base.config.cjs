// Shared lint base: size/complexity limits plus Nx module boundaries (docs/CONVENTIONS.md).
const nx = require('@nx/eslint-plugin');
const importX = require('eslint-plugin-import-x');
const { createTypeScriptImportResolver } = require('eslint-import-resolver-typescript');

const BANNED_IN_DOMAIN = ['react', 'react-*', 'expo', 'expo-*', '@expo/*', '@unomed/*', 'matrix-*'];
const LIBS = ['type:domain', 'type:adapter', 'type:state', 'type:i18n', 'type:ui'];

const metricRules = {
  complexity: ['error', 10],
  'max-params': ['error', 4],
  'max-depth': ['error', 3],
  'max-lines-per-function': ['error', { max: 40, skipBlankLines: true, skipComments: true }],
  'no-nested-ternary': 'error',
};

const depConstraints = [
  { sourceTag: 'type:domain', onlyDependOnLibsWithTags: ['type:domain'], bannedExternalImports: BANNED_IN_DOMAIN },
  { sourceTag: 'type:adapter', onlyDependOnLibsWithTags: ['type:domain', 'type:adapter'] },
  { sourceTag: 'type:state', onlyDependOnLibsWithTags: ['type:domain', 'type:state'] },
  { sourceTag: 'type:i18n', onlyDependOnLibsWithTags: ['type:i18n'] },
  { sourceTag: 'type:ui', onlyDependOnLibsWithTags: ['type:ui', 'type:i18n', 'type:domain'] },
  { sourceTag: 'type:app', onlyDependOnLibsWithTags: LIBS },
];

const typescriptFiles = ['**/*.ts', '**/*.tsx'];

// Shared identity fixtures (docs/fixtures) are the one sanctioned cross-project file.
const boundaries = {
  files: typescriptFiles,
  plugins: { '@nx': nx },
  rules: { '@nx/enforce-module-boundaries': ['error', { allow: ['^(\\.\\./)+docs/fixtures/.*\\.json$'], depConstraints }] },
};

const metrics = [
  { files: typescriptFiles, rules: metricRules },
  { files: ['**/*.test.ts', '**/*.test.tsx'], rules: { 'max-lines-per-function': 'off' } },
];

// Repeated, cyclic and self imports fail here; unused ones are knip's job (knip.json).
const imports = {
  files: typescriptFiles,
  plugins: { 'import-x': importX },
  settings: {
    'import-x/extensions': ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs'],
    'import-x/parsers': { '@typescript-eslint/parser': ['.ts', '.tsx'] },
    'import-x/resolver-next': [createTypeScriptImportResolver({ project: ['tsconfig.json'] })],
  },
  rules: {
    'import-x/no-duplicates': 'error',
    'import-x/no-cycle': ['error', { ignoreExternal: true }],
    'import-x/no-self-import': 'error',
    'import-x/no-useless-path-segments': 'error',
  },
};

module.exports = { boundaries, metrics, imports };
