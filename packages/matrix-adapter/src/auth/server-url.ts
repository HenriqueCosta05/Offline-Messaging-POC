import { OnboardingFailure } from '@offline/messaging-domain';

const PRIVATE_IPV4 = /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/;

/** Plain http is for local development only: a password must not cross the open internet. */
const isLocalHost = (host: string) => host === 'localhost' || host.endsWith('.local') || PRIVATE_IPV4.test(host);

export type ServerOrigin = { origin: string; name: string };

/** Turns what the user typed ("matrix.org", "https://hs.example/") into an https origin, or throws `invalid_server`. */
export function parseServerOrigin(input: string): ServerOrigin {
  const typed = input.trim();
  const url = parseUrl(/^[a-z][a-z0-9+.-]*:\/\//i.test(typed) ? typed : `https://${typed}`);
  const secure = url.protocol === 'https:' || (url.protocol === 'http:' && isLocalHost(url.hostname));
  const plausible = url.hostname.includes('.') || isLocalHost(url.hostname);
  if (!typed || !secure || !plausible) throw new OnboardingFailure('invalid_server');
  return { origin: url.origin, name: url.host };
}

function parseUrl(text: string): URL {
  try {
    return new URL(text);
  } catch {
    throw new OnboardingFailure('invalid_server');
  }
}
