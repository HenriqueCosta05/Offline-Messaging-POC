// Cycles inside one project (cross-project ones are Nx boundaries). Run via scripts/check_architecture.py.
module.exports = {
  forbidden: [
    { name: 'no-circular', severity: 'error', comment: 'Circular import', from: {}, to: { circular: true } },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: '(^|/)(node_modules|dist|coverage|\\.expo)/' },
    // Type-only imports are erased at build time, so they cannot form a runtime cycle (same as import-x).
    tsPreCompilationDeps: false,
    enhancedResolveOptions: { extensions: ['.ts', '.tsx', '.js', '.json'], exportsFields: ['exports'], conditionNames: ['import', 'require', 'node', 'default'] },
  },
};
