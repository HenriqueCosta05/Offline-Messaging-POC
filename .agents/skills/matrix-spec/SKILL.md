---
name: matrix-spec
description: Use BEFORE proposing, designing or reviewing any feature that touches Matrix (login, registration, sync, rooms, DMs, send, receipts, typing, presence, media, E2EE, homeserver support, SDK choice). Teaches how to read the Matrix spec v1.19, check stable vs unstable (MSC) status, and map Matrix terms to our domain terms. Triggers - "matrix", "homeserver", "continuwuity", "room", "sync", "receipt", "E2EE", "MSC", "matrix-js-sdk", "unomed".
---

# Matrix spec: inspect before you propose

Spec root: https://spec.matrix.org/v1.19/ (checked 2026-12-12). Never design from memory. Open the spec section first, then write the proposal.

## Rules

1. Cite the spec URL (with `#anchor`) for every endpoint or event type you use.
2. Prefer stable endpoints (`/_matrix/client/v3/...`). Treat `org.matrix.msc*` names as unstable.
3. A feature is usable only if the spec has it AND our homeserver advertises it.
4. Mark anything you did not open in the spec as UNVERIFIED.
5. Do not invent endpoints, event types or error codes.

## Procedure

1. **Name the thing in Matrix words.** Use the table below. Our domain word is rarely the Matrix word.
2. **Find the section.** Start at `references/spec-map.md`. Open the real page. Do not trust a search snippet.
3. **Read the endpoint box**: method, path, auth required, rate-limited, request and response fields, error codes.
4. **Check status.** Look for "added in v1.x" and for deprecation notes. If the spec lacks it, search the MSC list (see `references/spec-map.md`, Proposals). An accepted MSC is not stable until a spec release contains it. Example: Simplified Sliding Sync (MSC4186) is merged as a proposal but is NOT in spec v1.19. Re-check the changelog of the newest spec release.
5. **Check homeserver support.** Run `GET /_matrix/client/versions` on the target server. Read `versions` (spec versions) and `unstable_features` (MSC flags). Do this against continuwuity and against any public server the demo uses. Record the result in the proposal.
6. **Check SDK support.** See `references/sdk-decision.md`. A spec feature the SDK does not expose is a cost, not a given.
7. **Write the proposal** with the checklist below.

## Our words vs Matrix words

| Our domain (ubiquitous language) | Matrix | Note |
|---|---|---|
| Conversation | Room (a DM is a room with `is_direct` set at creation, listed in `m.direct` account data) | One-to-one chat is still a room. |
| Peer | User (`@localpart:server`), plus Device | A Matrix user has many devices. |
| Message | Event of type `m.room.message` (encrypted: `m.room.encrypted`) | Event ids come from the server. |
| Delivery status: sending | Local echo before the server returns an `event_id` | Keep it client-side. |
| Delivery status: sent | `PUT .../send/...` returned an `event_id` | Server accepted it. |
| Delivery status: delivered | NOT in the spec for room messages | See pitfalls. |
| Delivery status: read | `m.read` receipt (`m.read.private` for private) | Per user, per event. |
| Mesh neighbor | No Matrix equivalent | Offline Protocol concept. Do not map it to presence. |

## Feature-proposal checklist

Copy this into the proposal. Fill every line or write UNVERIFIED.

- **Auth flow**: which `m.login.*` type? Token login, password, SSO? Spec: login section.
- **Registration**: which UIA stages? We use registration tokens (`m.login.registration_token`). Spec: token-authenticated registration, plus the UIA section.
- **Access token handling**: where stored, what happens on `M_UNKNOWN_TOKEN` (soft logout vs hard).
- **Rate limits**: is the endpoint rate-limited? Handle `M_LIMIT_EXCEEDED` and `retry_after_ms`.
- **Error codes**: list the `errcode` values the endpoint can return. Map each to a user-visible state.
- **Idempotency**: sends use a client-chosen `txnId`. Reuse the same `txnId` on retry. A new `txnId` makes a duplicate message.
- **Ordering**: the server orders events. The client must not assume send order equals timeline order.
- **Offline and retry**: what is queued, where, for how long, and what the UI shows. Matrix has no offline queue in the protocol.
- **E2EE impact**: is the room encrypted? Does the feature need plaintext content (search, previews, push)? Which keys, backup and verification flows apply?
- **Sync mode**: classic `/sync` (stable) or sliding sync (not stable in v1.19)? Does the server support it?
- **Homeserver support**: `versions` and `unstable_features` result, with the date.
- **Platforms**: native RN, web, Tauri. Which SDK runs where? (`references/sdk-decision.md`)
- **Domain mapping**: new terms added to the glossary, if any.

## Pitfalls

See `references/pitfalls.md`. Short list:

- Matrix has no per-message delivery receipt for users. Do not promise "delivered" unless we build it ourselves.
- Sliding sync is not in spec v1.19. Servers expose it under an unstable flag.
- Unstable prefixes change names when the MSC is merged. Pin the exact string and re-check on each spec release.
- E2EE in `matrix-js-sdk` needs WebAssembly. Hermes has none. Plan for it.
- Event ids, room ids and user ids are opaque strings. Do not parse them beyond the documented grammar.

## References

- `references/spec-map.md`: verified section URLs, grouped by topic.
- `references/sdk-decision.md`: SDK comparison, recommendation, what would change it.
- `references/pitfalls.md`: details and evidence for the pitfalls above.
