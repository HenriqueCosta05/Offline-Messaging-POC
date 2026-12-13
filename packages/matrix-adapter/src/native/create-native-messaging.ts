import type { AuthSession, MessagingPort, SecurityPort } from '@offline/messaging-domain';

import { NativeMessaging } from './native-messaging';
import { NativeSecurity } from './native-security';
import type { NativeClient, NativeEncryption } from './sdk';
import { NativeStorage, type StoreLocation } from './storage';

/** Builds the Rust client for a session, restoring it (no password login) over the given store. */
export type OpenNativeClient = (session: AuthSession, location: StoreLocation) => Promise<NativeClient>;

/** Tells when the app is in the foreground; sync runs only then. */
export type AppLifecycle = { onActiveChange: (listener: (active: boolean) => void) => () => void };

export type NativeMessagingDeps = {
  open: OpenNativeClient;
  storage: NativeStorage;
  lifecycle: AppLifecycle;
  /** The stored session for this account; null when there is none (signed out). */
  loadSession: () => Promise<AuthSession | null>;
  /** Renews an expired session (the auth layer's `restore`) and persists the result. */
  renewSession: (session: AuthSession) => Promise<AuthSession>;
};

export type NativeMessagingBundle = {
  messaging: MessagingPort;
  security: SecurityPort;
  /** Stops sync; the device keeps its keys and store. */
  stop: () => Promise<void>;
  /** Stops, then deletes the store and its key: use on sign-out. */
  destroy: () => Promise<void>;
};

const ignore = () => {};

/** Opens the client for the stored session and, when the token is rejected, renews the session and reopens on the same store. */
class ClientKeeper {
  latest: Promise<NativeClient>;
  session: AuthSession | null = null;
  private renewing: Promise<void> | null = null;

  constructor(
    private readonly userId: string,
    private readonly deps: NativeMessagingDeps,
    private readonly onReopen: (client: Promise<NativeClient>) => void,
  ) {
    this.latest = this.connect();
  }

  /** The SDK has no refresh token from us, so a rejected token means: renew, then reopen. One renewal at a time. */
  renewOnce = () => (this.renewing ??= this.renew().catch(ignore).finally(() => void (this.renewing = null)));

  async stop() {
    await (await this.latest.catch(() => null))?.stop().catch(ignore);
  }

  private async connect() {
    this.session ??= await this.deps.loadSession();
    if (this.session?.userId !== this.userId) throw new Error('no_session');
    const client = await this.deps.open(this.session, await this.deps.storage.open(this.session));
    await client.start();
    return client;
  }

  private async renew() {
    const previous = await this.latest.catch(() => null);
    if (!this.session) return;
    this.session = await this.deps.renewSession(this.session);
    await previous?.stop().catch(ignore);
    this.latest = this.connect();
    this.onReopen(this.latest);
  }
}

/** One client per call; the caller makes one per account and stops it on sign-out. No module state. */
export function createNativeMessaging(userId: string, deps: NativeMessagingDeps): NativeMessagingBundle {
  const keeper = new ClientKeeper(userId, deps, (next) => messaging.use(next));
  const messaging: NativeMessaging = new NativeMessaging(userId, keeper.latest, { onAuthError: () => void keeper.renewOnce() });
  const encryption: NativeEncryption = {
    status: async () => (await keeper.latest).encryption.status(),
    enableRecovery: async () => (await keeper.latest).encryption.enableRecovery(),
    recover: async (key) => (await keeper.latest).encryption.recover(key),
  };
  const security = new NativeSecurity(encryption, { onKeysRestored: () => messaging.retryUndecryptable() });
  const follow = deps.lifecycle.onActiveChange((active) => void keeper.latest.then((client) => (active ? client.start() : client.stop())).catch(ignore));
  const stop = async () => {
    follow();
    messaging.detach();
    await keeper.stop();
  };
  const destroy = async () => {
    await stop();
    if (keeper.session) await deps.storage.wipe(keeper.session);
  };
  return { messaging, security, stop, destroy };
}
