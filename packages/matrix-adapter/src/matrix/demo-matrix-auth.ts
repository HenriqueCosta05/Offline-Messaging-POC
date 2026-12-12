import type { AuthCredentials, AuthPort, AuthSession } from '@offline/messaging-domain';

/** Accepts any credentials; used where the native SDK is missing (Expo Go, web). */
export class DemoMatrixAuth implements AuthPort {
  async login({ userId, homeserver }: AuthCredentials): Promise<AuthSession> {
    return { userId, homeserver, accessToken: `demo-${userId}`, deviceId: 'DEMO' };
  }

  async restore(_session: AuthSession) {}

  async setDisplayName(_name: string) {}
}
