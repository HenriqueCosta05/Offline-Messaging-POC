// Measures every function's cyclomatic complexity (max 0 reports all); used only by scripts/complexity_report.py.
const tseslint = require('typescript-eslint');

module.exports = [{ files: ['**/*.ts', '**/*.tsx'], languageOptions: { parser: tseslint.parser }, rules: { complexity: ['warn', 0] } }];
