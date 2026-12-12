import type { AuthSession } from '@offline/messaging-domain';

/** Renews through the auth layer; refresh tokens rotate, so only one call may run at a time. */
export type SessionRenewer = (session: AuthSession) => Promise<AuthSession>;

export type Timers = {
  now: () => number;
  setTimer: (run: () => void, ms: number) => unknown;
  clearTimer: (handle: unknown) => void;
};

const SKEW_MS = 60_000;
const MIN_DELAY_MS = 5_000;
const RETRY_MS = 60_000;

export const realTimers: Timers = { now: Date.now, setTimer: (run, ms) => setTimeout(run, ms), clearTimer: (handle) => clearTimeout(handle as never) };

/** Keeps the SDK client's access token fresh. The SDK itself never refreshes: we give it no refresh token. */
export class TokenKeeper {
  private inflight: Promise<void> | null = null;
  private timer: unknown = null;
  private stopped = false;

  constructor(
    private session: AuthSession,
    private readonly renew: SessionRenewer,
    private readonly apply: (token: string) => void,
    private readonly timers: Timers = realTimers,
  ) {}

  start() {
    this.schedule(this.delayUntilExpiry());
  }

  stop() {
    this.stopped = true;
    if (this.timer !== null) this.timers.clearTimer(this.timer);
    this.timer = null;
  }

  /** Concurrent callers share one renewal. */
  refreshNow(): Promise<void> {
    this.inflight ??= this.renewOnce().finally(() => {
      this.inflight = null;
    });
    return this.inflight;
  }

  private async renewOnce() {
    try {
      this.session = await this.renew(this.session);
      this.apply(this.session.accessToken.reveal());
      this.schedule(this.delayUntilExpiry());
    } catch {
      this.schedule(RETRY_MS);
    }
  }

  private delayUntilExpiry(): number | null {
    const { expiresAt } = this.session;
    return expiresAt === null ? null : Math.max(expiresAt - this.timers.now() - SKEW_MS, MIN_DELAY_MS);
  }

  private schedule(delay: number | null) {
    if (this.timer !== null) this.timers.clearTimer(this.timer);
    this.timer = null;
    if (delay === null || this.stopped) return;
    this.timer = this.timers.setTimer(() => void this.refreshNow(), delay);
  }
}
