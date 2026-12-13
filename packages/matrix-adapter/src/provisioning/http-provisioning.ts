import { OnboardingFailure, type OnboardingErrorCode, type ProvisionedAccount, type ProvisioningStrategy, type ServerInfo } from '@offline/messaging-domain';

/** `serverUrl` is the one server this bridge creates accounts on; matrix.org is never it. */
export type ProvisioningConfig = { url: string; token: string; serverUrl: string; timeoutMs?: number };
type ProvisionBody = { user_id?: string | null; password?: string; code?: string };

const USER_FACING = new Set<string>(['invalid_phone', 'invalid_username', 'username_taken', 'phone_taken']);
const DEFAULT_TIMEOUT_MS = 10_000;
const UNAUTHORIZED = 401;

export function failureFromBridge(status: number, body: ProvisionBody): OnboardingFailure {
  if (body.code && USER_FACING.has(body.code)) {
    return new OnboardingFailure(body.code as OnboardingErrorCode, { userId: body.user_id ?? undefined });
  }
  if (status === UNAUTHORIZED) console.warn('Bridge refused the token: check EXPO_PUBLIC_PROVISION_TOKEN');
  return new OnboardingFailure('bridge_unreachable');
}

const sameServer = (a: string, b: string) => a.replace(/\/+$/, '').toLowerCase() === b.replace(/\/+$/, '').toLowerCase();

/** Talks to the bridge's provisioning endpoints over the LAN; only for the self-hosted server it serves. */
export class HttpProvisioning implements ProvisioningStrategy {
  constructor(
    private readonly config: ProvisioningConfig,
    private readonly fetchFn: typeof fetch = fetch,
  ) {}

  appliesTo(server: ServerInfo) {
    return sameServer(server.serverUrl, this.config.serverUrl);
  }

  async lookup(phone: string) {
    const body = await this.post('/lookup', { phone });
    return body.user_id ?? null;
  }

  async provision(phone: string, username: string): Promise<ProvisionedAccount> {
    const body = await this.post('/provision', { phone, username });
    return { userId: String(body.user_id), password: String(body.password) };
  }

  private async post(path: string, payload: object): Promise<ProvisionBody> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.config.timeoutMs ?? DEFAULT_TIMEOUT_MS);
    try {
      const response = await this.fetchFn(this.config.url.replace(/\/$/, '') + path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.config.token}` },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      const body = (await response.json().catch(() => ({}))) as ProvisionBody;
      if (!response.ok) throw failureFromBridge(response.status, body);
      return body;
    } catch (error) {
      throw error instanceof OnboardingFailure ? error : new OnboardingFailure('bridge_unreachable');
    } finally {
      clearTimeout(timer);
    }
  }
}
