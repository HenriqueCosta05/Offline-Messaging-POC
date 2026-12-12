import { Secret, type AuthSession } from '@offline/messaging-domain';
import { describe, expect, it, vi } from 'vitest';

import { FakeClient } from '../testing/fake-sdk';
import { createMatrixMessaging } from './create-matrix-messaging';
import type { OpenClient } from './real-client';
import type { Timers } from './token-keeper';

const session: AuthSession = {
  userId: '@me:hq.local',
  deviceId: 'DEVICE',
  serverUrl: 'https://hq.local',
  accessToken: Secret.of('old'),
  expiresAt: 1_300_000,
  renewal: null,
};

function setup() {
  const client = new FakeClient();
  const start = vi.fn(async () => {});
  const open: OpenClient = vi.fn(() => ({ client, start, decode: () => new Uint8Array(1) }));
  const armed: Array<() => void> = [];
  const timers: Timers = { now: () => 1_000_000, setTimer: (run) => armed.push(run), clearTimer: () => {} };
  const renewSession = vi.fn(async () => ({ ...session, accessToken: Secret.of('fresh'), expiresAt: null }));
  const matrix = createMatrixMessaging(session, { renewSession, open, timers });
  return { client, start, open, armed, renewSession, matrix };
}

describe('createMatrixMessaging', () => {
  it('opens one client for the session and starts it', async () => {
    const { client, start, open, matrix } = setup();
    client.addRoom('!dm');
    expect(open).toHaveBeenCalledOnce();
    expect(vi.mocked(open).mock.calls[0][0]).toBe(session);
    await expect(matrix.messaging.listConversations()).resolves.toHaveLength(1);
    expect(start).toHaveBeenCalledOnce();
    expect(matrix.messaging.selfId).toBe('@me:hq.local');
  });

  it('fails calls, not the process, when the crypto store cannot open', async () => {
    const client = new FakeClient();
    const open: OpenClient = () => ({ client, start: () => Promise.reject(new Error('no wasm')), decode: () => new Uint8Array(1) });
    const matrix = createMatrixMessaging(session, { renewSession: vi.fn(), open });
    await expect(matrix.messaging.listConversations()).rejects.toThrow('no wasm');
  });

  it('gives each account its own client and state', () => {
    expect(setup().client).not.toBe(setup().client);
  });

  it('renews the token before it expires and hands the new one to the client', async () => {
    const { client, armed, renewSession, matrix } = setup();
    await matrix.messaging.listConversations();
    armed[0]();
    await vi.waitFor(() => expect(client.tokens).toEqual(['fresh']));
    expect(renewSession).toHaveBeenCalledOnce();
  });

  it('renews when the server rejects the token', async () => {
    const { client, renewSession, matrix } = setup();
    await matrix.messaging.listConversations();
    client.emit('sync', 'ERROR', null, { error: { errcode: 'M_UNKNOWN_TOKEN' } });
    await vi.waitFor(() => expect(renewSession).toHaveBeenCalledOnce());
  });

  it('exposes the security port wired to the same client', async () => {
    const { matrix } = setup();
    expect(await matrix.security.getStatus()).toMatchObject({ encryptionReady: true });
  });

  it('stop ends sync and closes the crypto store but keeps its keys', () => {
    const { client, matrix } = setup();
    matrix.stop();
    expect(client.stopped).toBe(true);
    expect(client.crypto.stopped).toBe(true);
    expect(client.cleared).toBe(false);
    expect(client.handlerCount()).toBe(0);
  });

  it('destroy also deletes the crypto store, even without crypto', async () => {
    const { client, matrix } = setup();
    client.getCrypto = () => undefined;
    await matrix.destroy();
    expect(client.stopped).toBe(true);
    expect(client.cleared).toBe(true);
  });
});
