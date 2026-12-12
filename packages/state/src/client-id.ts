/** Idempotency key for one send: unique enough per device, stable across retries. */
export const createClientId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
