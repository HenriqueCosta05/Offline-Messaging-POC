export type SignInKind = 'password' | 'oauth' | 'token';

export type SignInMethod =
  | { kind: 'password'; username: string; password: string }
  | { kind: 'oauth' }
  | { kind: 'token'; token: string };

export type RegistrationState = 'open' | 'disabled' | 'unknown';

/** What the server allows, read from the server itself, so the UI offers only that. */
export type ServerInfo = {
  name: string;
  serverUrl: string;
  methods: SignInKind[];
  oauthPreferred: boolean;
  registration: RegistrationState;
  createAccountUrl: string | null;
};

export const offers = (server: ServerInfo, kind: SignInKind) => server.methods.includes(kind);
