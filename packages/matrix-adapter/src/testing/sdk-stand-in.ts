const tags = (...names: string[]) => Object.fromEntries(names.map((name) => [name, name]));

/** The runtime constants of @unomed/react-native-matrix-sdk that convert.ts and real-client.ts read. The real module needs the native library. */
export const sdkConstants = () => ({
  EncryptedMessage_Tags: tags('OlmV1Curve25519AesSha2', 'MegolmV1AesSha2', 'Unknown'),
  EventOrTransactionId_Tags: tags('EventId', 'TransactionId'),
  EventSendState_Tags: tags('NotSentYet', 'SendingFailed', 'Sent'),
  MessageType_Tags: tags('Emote', 'Image', 'Notice', 'Text'),
  MsgLikeKind_Tags: tags('Message', 'Sticker', 'Redacted', 'UnableToDecrypt'),
  TimelineDiff_Tags: tags('Append', 'Clear', 'PushFront', 'PushBack', 'PopFront', 'PopBack', 'Insert', 'Set', 'Remove', 'Truncate', 'Reset'),
  TimelineItemContent_Tags: tags('MsgLike', 'State'),
  SyncServiceState: { Idle: 1, Running: 2, Terminated: 3, Error: 4, Offline: 5 },
  VerificationState: { Unknown: 1, Verified: 2, Unverified: 3 },
  BackupState: { Unknown: 1, Enabled: 2, Disabled: 3 },
  Membership: { Invited: 1, Joined: 2, Left: 3 },
  ReceiptType: { Read: 1 },
  SlidingSyncVersion: { None: 1, Native: 2 },
  SlidingSyncVersionBuilder: { None: 1, Native: 2, DiscoverNative: 3 },
});
