import { describe, expect, it } from 'vitest';

import { MemoryFiles, MemorySecrets } from '../testing/fake-native';
import { NativeStorage, safeName } from './storage';

const account = { userId: '@me:hq.local', deviceId: 'DEV' };

function setup() {
  const files = new MemoryFiles();
  const secrets = new MemorySecrets();
  let calls = 0;
  const storage = new NativeStorage({ files, secrets, randomHex: () => `key${(calls += 1)}`, dataRoot: '/data/matrix', cacheRoot: '/cache/matrix' });
  return { files, secrets, storage };
}

describe('safeName', () => {
  it('keeps safe characters and escapes the rest without collisions', () => {
    expect(safeName('abc.D-1')).toBe('abc.D-1');
    expect(safeName('@me:hq.local')).toBe('_40_me_3a_hq.local');
    expect(safeName('a_b')).not.toBe(safeName('a:b'));
  });
});

describe('NativeStorage', () => {
  it('opens per-account directories and a passphrase that is created once', async () => {
    const { files, secrets, storage } = setup();
    const first = await storage.open(account);
    const second = await storage.open(account);
    expect(first.dataPath).toBe('/data/matrix/_40_me_3a_hq.local/DEV');
    expect(first.cachePath).toBe('/cache/matrix/_40_me_3a_hq.local/DEV');
    expect(files.dirs).toEqual(new Set([first.dataPath, first.cachePath]));
    expect(first.passphrase.reveal()).toBe('key1');
    expect(second.passphrase.reveal()).toBe('key1');
    expect([...secrets.values.keys()]).toEqual(['matrix.store._40_me_3a_hq.local.DEV']);
  });

  it('clears a store whose key is gone, as after a restored backup, but not one with its key', async () => {
    const { files, secrets, storage } = setup();
    const location = await storage.open(account);
    const removed: string[] = [];
    const remove = files.removeDir;
    files.removeDir = async (path) => (removed.push(path), remove(path));
    await storage.open(account);
    expect(removed).toEqual([]);
    secrets.values.clear();
    await storage.open(account);
    expect(removed).toEqual([location.dataPath, location.cachePath]);
  });

  it('keeps accounts apart', async () => {
    const { storage } = setup();
    const a = await storage.open(account);
    const b = await storage.open({ ...account, deviceId: 'OTHER' });
    expect(a.dataPath).not.toBe(b.dataPath);
    expect(a.passphrase.reveal()).not.toBe(b.passphrase.reveal());
  });

  it('wipes the directories and the passphrase on sign-out, and only that account', async () => {
    const { files, secrets, storage } = setup();
    await storage.open(account);
    const other = await storage.open({ ...account, deviceId: 'OTHER' });
    await storage.wipe(account);
    expect(files.dirs).toEqual(new Set([other.dataPath, other.cachePath]));
    expect(secrets.values.size).toBe(1);
  });

  it('never prints the passphrase', async () => {
    const { storage } = setup();
    expect(JSON.stringify(await storage.open(account))).not.toContain('key1');
  });
});
