// Fails when the web export is not host-anywhere: native folders present or the crypto .wasm missing.
import { existsSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Human-readable problems of an export folder; empty when it is fine. */
export function exportProblems(dist) {
  const problems = ['android', 'ios'].filter((dir) => existsSync(join(dist, dir))).map((dir) => `${dir}/ must not be exported`);
  const crypto = join(dist, 'matrix-crypto');
  const hasWasm = existsSync(crypto) && readdirSync(crypto).some((file) => file.endsWith('.wasm'));
  return hasWasm ? problems : [...problems, 'matrix-crypto/*.wasm is missing'];
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const problems = exportProblems(resolve(process.argv[2] ?? 'dist'));
  if (problems.length) {
    console.error(problems.join('\n'));
    process.exit(1);
  }
}
