import { beforeEach, describe, expect, it, vi } from 'vitest';

const fs = vi.hoisted(() => ({ dirs: new Map<string, boolean>(), created: [] as unknown[][], deleted: [] as string[] }));
const secure = vi.hoisted(() => new Map<string, string>());

vi.mock('expo-file-system', () => ({
  Paths: { document: { uri: 'file:///data/user/0/app/files/' }, cache: { uri: 'file:///data/user/0/app/cache/' } },
  Directory: class {
    constructor(readonly uri: string) {}
    get exists() {
      return fs.dirs.get(this.uri) ?? false;
    }
    create(options: unknown) {
      fs.created.push([this.uri, options]);
      fs.dirs.set(this.uri, true);
    }
    delete() {
      fs.deleted.push(this.uri);
      fs.dirs.delete(this.uri);
    }
  },
}));
vi.mock('expo-crypto', () => ({ getRandomBytes: (count: number) => Uint8Array.from({ length: count }, (_, i) => i) }));
vi.mock('expo-secure-store', () => ({
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 6,
  getItemAsync: vi.fn(async (key: string) => secure.get(key) ?? null),
  setItemAsync: vi.fn(async (key: string, value: string) => void secure.set(key, value)),
  deleteItemAsync: vi.fn(async (key: string) => void secure.delete(key)),
}));

const { expoStorageDeps } = await import('@/adapters/native/expo-storage');

beforeEach(() => {
  fs.dirs.clear();
  fs.created.length = 0;
  fs.deleted.length = 0;
  secure.clear();
});

describe('expoStorageDeps', () => {
  it('roots the store at plain paths in the document and cache directories', () => {
    const deps = expoStorageDeps();
    expect(deps.dataRoot).toBe('/data/user/0/app/files/matrix');
    expect(deps.cacheRoot).toBe('/data/user/0/app/cache/matrix');
  });

  it('creates directories with their parents, and removes only the ones that exist', async () => {
    const { files } = expoStorageDeps();
    await files.ensureDir('/a/b');
    expect(fs.created).toEqual([['file:///a/b', { intermediates: true, idempotent: true }]]);
    await files.removeDir('/a/b');
    await files.removeDir('/a/b');
    expect(fs.deleted).toEqual(['file:///a/b']);
  });

  it('keeps secrets in the secure store, away from backups and transfers', async () => {
    const { secrets } = expoStorageDeps();
    await secrets.set('k', 'v');
    expect(await secrets.get('k')).toBe('v');
    const store = await import('expo-secure-store');
    expect(store.setItemAsync).toHaveBeenCalledWith('k', 'v', { keychainAccessible: 6 });
    await secrets.remove('k');
    expect(await secrets.get('k')).toBeNull();
  });

  it('draws the key from the secure random generator as hex', () => {
    expect(expoStorageDeps().randomHex(4)).toBe('00010203');
  });
});
