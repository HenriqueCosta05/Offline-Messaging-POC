import { OnboardingFailure, type OnboardingErrorCode } from '@offline/messaging-domain';

const DEFAULT_TIMEOUT_MS = 10_000;
const RATE_LIMITED = 429;

type Json = Record<string, unknown>;
type HttpRequest = { method?: 'GET' | 'POST'; json?: Json; form?: Record<string, string>; token?: string };
export type Http = (url: string, request?: HttpRequest) => Promise<Json>;

/** A non-2xx answer: the error code of the standard error response, or the OAuth `error` field. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly errcode: string,
    readonly retryAfterMs: number | null,
  ) {
    super(`HTTP ${status} ${errcode}`);
  }
}

const bodyOf = (request: HttpRequest) => (request.form ? new URLSearchParams(request.form).toString() : request.json && JSON.stringify(request.json));
const contentType = (request: HttpRequest) => (request.form ? 'application/x-www-form-urlencoded' : 'application/json');

function headersOf(request: HttpRequest) {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (request.json || request.form) headers['Content-Type'] = contentType(request);
  if (request.token) headers.Authorization = `Bearer ${request.token}`;
  return headers;
}

function retryAfterOf(response: Response, body: Json): number | null {
  if (typeof body.retry_after_ms === 'number') return body.retry_after_ms;
  const seconds = Number(response.headers.get('Retry-After'));
  return Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : null;
}

async function parse(response: Response): Promise<Json> {
  const body = (await response.json().catch(() => ({}))) as unknown;
  const json = body && typeof body === 'object' && !Array.isArray(body) ? (body as Json) : {};
  if (response.ok) return json;
  const code = String(json.errcode ?? json.error ?? '');
  const errcode = response.status === RATE_LIMITED ? 'M_LIMIT_EXCEEDED' : code;
  throw new ApiError(response.status, errcode, retryAfterOf(response, json));
}

/** Plain `fetch` with a timeout; transport problems become `server_unreachable`. Logs the cause, never a body or URL. */
export function createHttp(fetchFn: typeof fetch = fetch, timeoutMs = DEFAULT_TIMEOUT_MS): Http {
  return async (url, request = {}) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const init = { method: request.method ?? 'GET', headers: headersOf(request), body: bodyOf(request), signal: controller.signal };
      return await parse(await fetchFn(url, init as RequestInit));
    } catch (error) {
      if (error instanceof ApiError) throw error;
      console.warn(`[auth] request failed before an answer: ${error instanceof Error ? `${error.name}: ${error.message}` : 'unknown'}`);
      throw new OnboardingFailure('server_unreachable');
    } finally {
      clearTimeout(timer);
    }
  };
}

const BY_ERRCODE: Record<string, OnboardingErrorCode> = {
  M_LIMIT_EXCEEDED: 'rate_limited',
  M_USER_DEACTIVATED: 'account_deactivated',
  M_FORBIDDEN: 'invalid_credentials',
  M_UNKNOWN_TOKEN: 'session_expired',
  M_UNRECOGNIZED: 'unsupported_flow',
  invalid_grant: 'session_expired',
  access_denied: 'oauth_cancelled',
};

const SERVER_ERROR = 500;

/** The user-facing failure for an API answer; anything else passes through untouched. */
export function failureFrom(error: unknown): unknown {
  if (!(error instanceof ApiError)) return error;
  if (error.status >= SERVER_ERROR) return new OnboardingFailure('server_unreachable');
  const retryAfterMs = error.retryAfterMs ?? undefined;
  return new OnboardingFailure(BY_ERRCODE[error.errcode] ?? 'unknown', { retryAfterMs });
}
