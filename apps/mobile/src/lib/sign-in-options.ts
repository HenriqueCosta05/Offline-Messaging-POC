import { offers, type ServerInfo } from '@offline/messaging-domain';

export type SignInOptions = {
  oauth: boolean;
  password: boolean;
  /** The password form is the temporary fallback while an OAuth sign-in is on offer. */
  passwordIsFallback: boolean;
  createAccount: boolean;
  phone: boolean;
};

/** Which controls the sign-in screen shows: only what the server offers. */
export function signInOptions(server: ServerInfo, provisioningAvailable: boolean): SignInOptions {
  const oauth = offers(server, 'oauth');
  const password = offers(server, 'password');
  return {
    oauth,
    password,
    passwordIsFallback: oauth && password,
    createAccount: server.createAccountUrl !== null,
    phone: provisioningAvailable,
  };
}
