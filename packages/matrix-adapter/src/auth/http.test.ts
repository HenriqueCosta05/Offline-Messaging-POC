import { describe, expect, it, vi } from 'vitest';

import { fakeServer } from '../testing/fake-server';
import { ApiError, createHttp, failureFrom } from './http';

const URL_ = 'https://hs.example/x';

describe('createHttp', () => {
  it('sends json with a bearer token and returns the body', async () => {
    const server = fakeServer({ [`POST ${URL_}`]: { body: { ok: 1 } } });
    const body = await createHttp(server.fetch)(URL_, { method: 'POST', json: { a: 1 }, token: 'tok' });
    expect(body).toEqual({ ok: 1 });
    expect(server.calls[0].headers).toMatchObject({ Authorization: 'Bearer tok', 'Content-Type': 'application/json' });
    expect(server.bodyOf(0)).toEqual({ a: 1 });
  });

  it('sends forms urlencoded', async () => {
    const server = fakeServer({ [`POST ${URL_}`]: {} });
    await createHttp(server.fetch)(URL_, { method: 'POST', form: { grant_type: 'x y' } });
    expect(server.calls[0].headers['Content-Type']).toBe('application/x-www-form-urlencoded');
    expect(server.calls[0].body).toBe('grant_type=x+y');
  });

  it('throws the error code of a failed answer', async () => {
    const server = fakeServer({ [`GET ${URL_}`]: { status: 403, body: { errcode: 'M_FORBIDDEN' } } });
    await expect(createHttp(server.fetch)(URL_)).rejects.toMatchObject({ status: 403, errcode: 'M_FORBIDDEN' });
  });

  it('reads the oauth error field and tolerates a body that is not json', async () => {
    const oauth = fakeServer({ [`GET ${URL_}`]: { status: 400, body: { error: 'invalid_grant' } } });
    await expect(createHttp(oauth.fetch)(URL_)).rejects.toMatchObject({ errcode: 'invalid_grant' });
    const html = (async () => new Response('<html>', { status: 502 })) as typeof fetch;
    await expect(createHttp(html)(URL_)).rejects.toMatchObject({ status: 502, errcode: '' });
    const array = (async () => new Response('[1]', { status: 200 })) as typeof fetch;
    await expect(createHttp(array)(URL_)).resolves.toEqual({});
  });

  it('reads the wait from the body, else from Retry-After', async () => {
    const body = fakeServer({ [`GET ${URL_}`]: { status: 429, body: { errcode: 'M_LIMIT_EXCEEDED', retry_after_ms: 2500 } } });
    await expect(createHttp(body.fetch)(URL_)).rejects.toMatchObject({ errcode: 'M_LIMIT_EXCEEDED', retryAfterMs: 2500 });
    const header = fakeServer({ [`GET ${URL_}`]: { status: 429, headers: { 'Retry-After': '7' } } });
    await expect(createHttp(header.fetch)(URL_)).rejects.toMatchObject({ errcode: 'M_LIMIT_EXCEEDED', retryAfterMs: 7000 });
    const none = fakeServer({ [`GET ${URL_}`]: { status: 429 } });
    await expect(createHttp(none.fetch)(URL_)).rejects.toMatchObject({ retryAfterMs: null });
  });

  it('turns a network error into server_unreachable', async () => {
    const server = fakeServer({ [`GET ${URL_}`]: new TypeError('Network request failed') });
    await expect(createHttp(server.fetch)(URL_)).rejects.toMatchObject({ code: 'server_unreachable' });
  });

  it('logs why the request failed, without the URL', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const server = fakeServer({ [`GET ${URL_}`]: new TypeError('Failed to fetch') });
    await expect(createHttp(server.fetch)(URL_)).rejects.toMatchObject({ code: 'server_unreachable' });
    expect(warn).toHaveBeenCalledWith('[auth] request failed before an answer: TypeError: Failed to fetch');
    warn.mockRestore();
  });

  it('aborts after the timeout', async () => {
    const hang = ((_url: string, init?: RequestInit) =>
      new Promise<Response>((_, reject) => init?.signal?.addEventListener('abort', () => reject(new Error('aborted'))))) as typeof fetch;
    await expect(createHttp(hang, 5)(URL_)).rejects.toMatchObject({ code: 'server_unreachable' });
  });
});

describe('failureFrom', () => {
  const api = (status: number, errcode: string, wait: number | null = null) => failureFrom(new ApiError(status, errcode, wait));

  it.each([
    [403, 'M_FORBIDDEN', 'invalid_credentials'],
    [403, 'M_USER_DEACTIVATED', 'account_deactivated'],
    [401, 'M_UNKNOWN_TOKEN', 'session_expired'],
    [404, 'M_UNRECOGNIZED', 'unsupported_flow'],
    [400, 'invalid_grant', 'session_expired'],
    [400, 'access_denied', 'oauth_cancelled'],
    [400, 'M_SOMETHING_NEW', 'unknown'],
    [502, '', 'server_unreachable'],
  ])('maps %i %s to %s', (status, errcode, code) => {
    expect(api(status, errcode)).toMatchObject({ code });
  });

  it('carries the wait of a rate limit', () => {
    expect(api(429, 'M_LIMIT_EXCEEDED', 4000)).toMatchObject({ code: 'rate_limited', detail: { retryAfterMs: 4000 } });
  });

  it('passes other errors through', () => {
    const error = new Error('x');
    expect(failureFrom(error)).toBe(error);
  });
});
