/** The slice of matrix-js-sdk this adapter uses. The real client satisfies it (see real-client.ts); tests fake it. */
export interface SdkEvent {
  getId(): string | undefined;
  getRoomId(): string | undefined;
  getSender(): string | undefined;
  getTs(): number;
  getType(): string;
  getContent(): { msgtype?: unknown; body?: unknown };
  getTxnId(): string | undefined;
  isDecryptionFailure(): boolean;
  /** `EventStatus` of a local echo: sending, queued, encrypting, not_sent, sent; null once synced. */
  status: string | null;
}

export interface SdkRoom {
  roomId: string;
  name: string;
  getMyMembership(): string;
  getLiveTimeline(): { getEvents(): SdkEvent[]; getPaginationToken(direction: 'b'): string | null };
  getJoinedMembers(): Array<{ userId: string }>;
  getLastUnthreadedReceiptFor(userId: string): { eventId: string } | undefined;
  getUnreadNotificationCount(): number;
}

export type SdkEventName = 'sync' | 'Room.timeline' | 'Room.receipt' | 'Event.decrypted' | 'accountData' | 'Session.logged_out';
export type SdkHandler = (...args: never[]) => void;

export interface SdkCrypto {
  isCrossSigningReady(): Promise<boolean>;
  getDeviceVerificationStatus(userId: string, deviceId: string): Promise<{ crossSigningVerified: boolean } | null>;
  getActiveSessionBackupVersion(): Promise<string | null>;
  bootstrapCrossSigning(options: { authUploadDeviceSigningKeys?: (makeRequest: (auth: null) => Promise<void>) => Promise<void> }): Promise<void>;
  bootstrapSecretStorage(options: {
    createSecretStorageKey?: () => Promise<{ encodedPrivateKey?: string }>;
    setupNewKeyBackup?: boolean;
    setupNewSecretStorage?: boolean;
  }): Promise<void>;
  createRecoveryKeyFromPassphrase(): Promise<{ encodedPrivateKey?: string }>;
  loadSessionBackupPrivateKeyFromSecretStorage(): Promise<void>;
  restoreKeyBackup(): Promise<unknown>;
  stop(): void;
}

export interface SdkClient {
  getDeviceId(): string | null;
  getRooms(): SdkRoom[];
  getRoom(roomId: string): SdkRoom | null;
  getAccountData(type: string): { getContent(): Record<string, unknown> } | undefined;
  sendEvent(roomId: string, type: 'm.room.message', content: { msgtype: 'm.text'; body: string }, txnId: string): Promise<{ event_id: string }>;
  sendReadReceipt(event: SdkEvent): Promise<unknown>;
  scrollback(room: SdkRoom, limit: number): Promise<unknown>;
  decryptEventIfNeeded(event: SdkEvent): Promise<void>;
  setAccessToken(token: string): void;
  getCrypto(): SdkCrypto | undefined;
  on(event: SdkEventName, handler: SdkHandler): void;
  off(event: SdkEventName, handler: SdkHandler): void;
  stopClient(): void;
  clearStores(): Promise<void>;
}
