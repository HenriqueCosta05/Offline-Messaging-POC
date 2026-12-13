# State

The `@offline/state` package connects the ports to React. It uses TanStack Query for server data and a small store for UI state. Components never call a port directly.

## One provider, one cache

`AppStateProvider` takes the ports and renders everything below it. It creates:

- one `QueryClient`,
- a UI store (selected conversation, drafts, search text, "security prompt dismissed"),
- a recovery-key store, kept apart from the cache (see below),
- one realtime subscription to `MessagingPort.subscribe`.

The mobile app keys the provider by the account id (`key={services.messaging.selfId}`). Signing out and in as someone else remounts the whole tree. A new cache starts empty, so no chat crosses accounts. A test in `apps/mobile/src/lib/account-state.test.tsx` covers this.

## Hooks

| Hook | What it does |
|---|---|
| `useConversations` | The conversation list, most recently updated first. |
| `useMessages(id)` | Messages of one conversation, newest first. `fetchNextPage` loads older ones. |
| `useSendMessage` | `send` and `retry`. Optimistic. |
| `useMarkRead` | Zeroes the unread badge at once. Restores it if the port refuses. |
| `useConnectionStatus` | `online`, `mesh_only`, `reconnecting` or `offline`, as the port reports it. |
| `useSecurityStatus`, `useEnableBackup`, `useRestoreFromRecoveryKey` | Key status and recovery. Need a `SecurityPort`. |
| `useDraftText`, `useSearchText`, `useSelectedConversationId`, `useSecurityPromptDismissed` | UI state. Drafts survive a screen unmounting. |

All cache keys come from `queryKeys`. Nothing builds a key by hand.

## How events reach the cache

The sync hook writes each port event into the cache with `setQueryData`. The writes are safe to repeat and to receive out of order:

- A message is matched by `id` or by `clientId`, so a local message and its server copy become one.
- A delivery update can arrive before its message. `EarlyStatuses` holds it (at most 200) and applies it when the message shows up.
- A status only moves forward: `pending`, `failed`, `sent`, `delivered`. The rule is `advanceDeliveryStatus` in the domain.
- When the connection changes, the sync sets TanStack's `onlineManager` to match `canDeliver(status)`.

## Offline sends

Queries use `networkMode: 'offlineFirst'`: they answer from the cache and do not wait for a network. Mutations use `networkMode: 'online'`.

So `useSendMessage` writes the message as `pending` at once. If the port reports offline, TanStack pauses the mutation. When the port reports a connection again, the mutation runs and the message goes out. A failed message keeps its `clientId`, and `retry(clientId)` resets it to `pending` instead of adding a copy.

Retries cover transport errors only. A `MessagingFailure` is final. There are 3 attempts with a back-off from 1 s to 30 s.

**The cache lives in memory.** There is no persister. A message that is still `pending` when the app closes is lost from the queue. Sent history comes back from the adapter on the next launch (the native adapter keeps its own store). The mesh adapter (`packages/bridge-adapter`) keeps its history and its pending queue in memory too.

## Secrets stay out of the cache

The query cache keeps mutation variables and results. So a recovery key must never go through it.

- `useEnableBackup` and `useRestoreFromRecoveryKey` use `gcTime: 0` and no retry.
- The new recovery key goes into the separate recovery store as a `Secret`. It stays there until the user confirms they saved it.
- `useSecurityStatus` caches flags only: ready, verified, backup on.
- `Secret` shows `[secret]` in `toString` and JSON. Call `reveal()` only where the key is shown.

## Test helpers

`packages/state/src/test/harness.ts` renders hooks inside the provider with a fake port. The domain package exports `FakeMessagingPort` from `@offline/messaging-domain/testing`. Use them instead of mocking TanStack.
