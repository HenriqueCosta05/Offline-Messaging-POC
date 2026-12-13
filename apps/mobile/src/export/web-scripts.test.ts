/// <reference types="node" />
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

type Serve = { candidates: (p: string) => string[]; resolveFile: (root: string, p: string) => string | null };
type Check = { exportProblems: (dist: string) => string[] };
const load = async <T>(name: string) => (await import(/* @vite-ignore */ join(process.cwd(), 'scripts', name))) as T;

const makeDist = (files: string[]) => {
  const root = mkdtempSync(join(tmpdir(), 'dist-'));
  for (const file of files) {
    mkdirSync(join(root, file, '..'), { recursive: true });
    writeFileSync(join(root, file), '');
  }
  return root;
};

describe('serve-web', () => {
  it('lists the clean-URL, dynamic-page and fallback candidates', async () => {
    const { candidates } = await load<Serve>('serve-web.mjs');
    expect(candidates('/chat/abc')).toEqual(['/chat/abc', '/chat/abc.html', '/chat/abc/index.html', '/chat/[id].html', '/index.html']);
  });

  it('serves files, clean URLs, dynamic pages and falls back to index.html', async () => {
    const { resolveFile } = await load<Serve>('serve-web.mjs');
    const root = makeDist(['index.html', 'signin.html', 'chat/[id].html', 'a.js']);
    expect(resolveFile(root, '/a.js')).toBe(join(root, 'a.js'));
    expect(resolveFile(root, '/signin')).toBe(join(root, 'signin.html'));
    expect(resolveFile(root, '/chat/x1')).toBe(join(root, 'chat/[id].html'));
    expect(resolveFile(root, '/nope')).toBe(join(root, 'index.html'));
    expect(resolveFile(root, '/../../etc/passwd')).toBe(join(root, 'index.html'));
  });

  it('returns nothing when there is not even an index.html', async () => {
    const { resolveFile } = await load<Serve>('serve-web.mjs');
    expect(resolveFile(makeDist(['a.js']), '/x')).toBeNull();
  });
});

describe('check-export', () => {
  it('accepts an export with the crypto wasm and no native folders', async () => {
    const { exportProblems } = await load<Check>('check-export.mjs');
    expect(exportProblems(makeDist(['index.html', 'matrix-crypto/m.wasm']))).toEqual([]);
  });

  it('reports native folders and a missing wasm', async () => {
    const { exportProblems } = await load<Check>('check-export.mjs');
    expect(exportProblems(makeDist(['android/a.txt', 'ios/b.txt']))).toEqual(['android/ must not be exported', 'ios/ must not be exported', 'matrix-crypto/*.wasm is missing']);
  });
});
