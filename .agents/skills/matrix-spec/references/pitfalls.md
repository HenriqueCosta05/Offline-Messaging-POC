# Matrix pitfalls

Retrieved 2026-12-12 from https://spec.matrix.org/v1.19/ unless noted.

## 1. There is no "delivered" receipt for room messages

The client-server spec has `m.read` and `m.read.private` receipts and fully-read markers (`#receipts`, `#fully-read-markers`). I searched the whole client-server page for "delivery receipt" and found no user-message delivery receipt. The word "delivered" appears only for to-device messages, push and account data.

Consequence: our domain status `delivered` has no Matrix source. Options:
- Map "sent" (server returned an `event_id`) to our `sent`, and `m.read` to our `read`. Skip `delivered` for Matrix conversations.
- Or define a custom event or receipt type. Then it is not interoperable and needs an MSC-style name (`org.example.*`). Avoid in the PoC.

## 2. Idempotency needs a stable `txnId`

`PUT /_matrix/client/v3/rooms/{roomId}/send/{eventType}/{txnId}` (`#put_matrixclientv3roomsroomidsendeventtypetxnid`, `#transaction-identifiers`). The server uses `txnId` plus the access token to dedupe. Generate it once per outgoing message, persist it, and reuse it on every retry. A new `txnId` creates a second event.

## 3. Rate limits and retry

`M_LIMIT_EXCEEDED` carries `retry_after_ms` (`#rate-limiting`). Wait that long. Do not retry in a tight loop.

## 4. Sliding sync is not stable

No "sliding" text in the v1.19 client-server page. MSC4186 is merged (pull request `matrix-org/matrix-spec-proposals#4186`, merged 2026-06-29) with label `spec-pr-missing`. Servers advertise it under an unstable flag. Use classic `/sync` for the stable path.

## 5. Unstable names change

`org.matrix.msc*` endpoints and event types become `m.*` or `/v1` paths when stable. Pin the exact string, link the MSC, and re-check every spec release. Reading the changelog entry "as per MSCxxxx" tells you the new name.

## 6. E2EE needs WebAssembly in JS

`matrix-js-sdk` E2EE is `@matrix-org/matrix-sdk-crypto-wasm`. Hermes has no WebAssembly (issue https://github.com/matrix-org/matrix-js-sdk/issues/4150). Also: only one `MatrixClient` may use the same crypto store at once. Two instances on one IndexedDB corrupt data (js-sdk README, E2EE section).

## 7. A DM is a room

`createRoom` with `is_direct` and `m.direct` account data (`#direct-messaging`). Finding "the DM with X" means reading `m.direct`. Two users can have several DM rooms.

## 8. Devices, not just users

Encryption keys belong to devices. A new login is a new device that cannot read old messages until keys are shared or backed up (`#server-side-key-backups`, `#secret-storage`, `#cross-signing`). Plan the "log in on a second device" flow early.

## 9. Opaque identifiers

Room ids, event ids and user ids follow a grammar (`/appendices/#identifier-grammar`). Do not parse them for meaning. Room versions differ in how ids are formed (`/rooms/`), so never assume a format.

## 10. Public servers differ from continuwuity

Public servers can disable registration, require email or captcha UIA stages, and throttle harder. Always run `GET /_matrix/client/versions` and the login flows endpoint (`GET /_matrix/client/v3/login`) against each server. continuwuity is the baseline (https://github.com/continuwuity/continuwuity).

## 11. Our language

Keep the domain words (Conversation, Peer, Delivery status) in `packages/messaging-domain`. Matrix words (Room, User, receipt, event) live only inside the Matrix adapter. Convert at the port boundary.
