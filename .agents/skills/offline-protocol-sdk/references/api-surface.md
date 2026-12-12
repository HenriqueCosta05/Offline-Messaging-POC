# API surface (v0.35.1)

Tag `v0.35.1`, commit `533fc676ae3d88a75304d3c5ddde6fd911845103`. Retrieved 2026-12-12. Paths are in https://github.com/Offline-Protocol/offline-protocol-sdk. Raw base: `https://github.com/Offline-Protocol/offline-protocol-sdk/blob/v0.35.1/`.

## Concepts

| Term | Meaning | Source |
|---|---|---|
| Address | `off1…` bech32m string from an Ed25519 key the SDK generates. Used as sender and recipient. | `docs/api-reference.md` (ProtocolConfig), `docs/identity-for-integrators.md` |
| `profile` | Local storage slot. Never on the wire (unless username discovery is on). | `docs/identity-for-integrators.md` |
| `app_label` | Cleartext app stamp on frames. Was `app_id` before 0.35. Routing only. | `docs/api-reference.md` lines on `app_label` |
| Transport | BLE, Wi-Fi Direct, Internet (WebSocket relay), Reticulum, Nostr. DORS picks one. | `README.md` |
| I/O-free engine | The Rust crates queue, route and encrypt. The platform layer opens sockets and radios. | `README.md` ("What you must implement") |

## React Native (`@offline-protocol/mesh-sdk` 0.35.1)

Source: `bindings/react-native/README.md`, `bindings/react-native/package.json`.

- Peer deps: `react >=16.8.0`, `react-native >=0.70.0`. iOS 13+, Android API 24+. Expo Go not supported.
- Construct: `new OfflineProtocol({ appLabel, profile, encryption?: { enabled, autoKeyExchange, storePending, requireEncryption } })`.
- Register listeners with `protocol.on(name, handler)` before `await protocol.start()`. Dev builds warn if you do not.
- `start()` also initialises MLS with secure storage.
- Send: `await protocol.sendMessage({ recipient, content, priority: MessagePriority.High })` returns the message id. Call it only after `start()`.
- Stop: `await protocol.stop(); await protocol.destroy();`
- Events used in the README: `neighbor_discovered`, `neighbor_lost`, `message_sent`, `message_delivered` (`latency_ms`, `hop_count`), `message_failed` (`reason`, `retry_count`), `message_received` (`sender`, `content`, `hop_count`, `transport`, `encrypted`), `transport_switched`, `diagnostic`.
- Presets: `forScenario` helpers (README "Config presets").
- Host check: `npx --no-install mesh-sdk-doctor`.
- Account erase on logout: README section "Erasing an account on logout".

## Python (`offline-protocol-sdk`, import `offline_protocol_sdk`)

Source: `bindings/python/README.md`, `bindings/python/offline_protocol_sdk/protocol_manager.py`.

```python
from offline_protocol_sdk import ProtocolManager
from offline_protocol_sdk.offline_protocol import ProtocolConfig, OverflowPolicy

config = ProtocolConfig(
    app_label="my-app", profile="alice",
    ble_enabled=False, wifi_direct_enabled=False, internet_enabled=True,
    reticulum_enabled=False, nostr_enabled=False, prefer_online=True,
    initial_ttl=3, encryption_enabled=True, auto_key_exchange=True,
    store_pending=True, require_encryption=False,
    max_pending_per_peer=100, max_pending_global=1000,
    pending_ttl_ms=86_400_000, overflow_policy=OverflowPolicy.DROP_OLDEST)
async with ProtocolManager(config, event_handler=print, state_root=Path(...)) as pm: ...
```

- `ProtocolManager(config, event_handler=None, state_root=...)`. `state_root` is required since the storage-split release. See `docs/UPGRADING.md`.
- `event_handler` gets one parsed JSON dict per event (`protocol_manager.py`, `_EventCallbackImpl.on_event`). It runs on an SDK callback thread (UNVERIFIED which). Hand off to the asyncio loop with `run_coroutine_threadsafe`.
- `pm.local_address`: our `off1…` address (property, may be `None` before start).
- `pm.send_message(recipient, content)`: synchronous, returns message id.
- `pm.internet.configure(server_url="ws://…")` then `await pm.internet.start()`.
- `pm.peer_stream` (`wifi_direct_enabled=True`): TCP streams on a LAN, DNS-SD needs the `lan` extra.
- `pm.ble` (central, `bleak`), `pm.ble_peripheral` (`bless`, macOS and Linux).
- Secure storage uses `keyring`. On a host without a keyring backend it fails or falls back to plaintext. Warning is logged.
- Entry points: `offline-protocol-service`, `offline-protocol-http-front`, `offline-protocol-verify`.

## Browser (`@offline-protocol/web`, experimental)

Source: `bindings/web/README.md`, `docs/bridges/web.md`.

- `const node = await OfflineNode.start({ appLabel })`, `node.address`, `node.sendMessage(address, text)`, `node.addEventListener("message_received", ({detail}) => …)`.
- Links: tabs (BroadcastChannel), WebRTC with two codes and no server, WebRTC Direct to a native app, Nostr relays, BLE in Chromium.
- Needs a secure context (HTTPS or localhost). Runs the engine as WASM in a Web Worker.
- The README says the JavaScript package contract and unbuilt parts are in `docs/bridges/web.md`. Read it before relying on it.

## Events (JSON `type` values are snake_case)

Source: `docs/api-reference.md` (Events), `crates/offline-protocol/src/events.rs` (`#[serde(tag = "type", rename_all = "snake_case")]`), `docs/message-delivery.md`.

| Event | Fields we need |
|---|---|
| `message_sent` | `message_id`, `recipient`, `content`, `timestamp` |
| `message_received` | `message_id`, `sender`, `recipient`, `content`, `hop_count`, `transport`, `timestamp`, `encrypted`, `content_type`, `app_id` |
| `message_delivered` | `message_id`, `latency_ms`, `hop_count`, `transport` |
| `message_failed` | `message_id`, `reason`, `next_retry_at` (API reference) / `retry_count` (RN README). Terminal per `docs/message-delivery.md`. |
| `message_deferred` | `message_id`, `reason`, `retry_count`, `next_retry_at`. Non-terminal. |
| `message_retrying` | `message_id`, `recipient`, `retry_count`, `next_retry_at`. Non-terminal. |
| `message_undeliverable` | `message_id`, `recipient`, `reason`. Non-terminal. May repeat. |
| `neighbor_discovered` | `peer_id` (the `off1…` address), `transport`, `rssi?` |
| `neighbor_lost` | `peer_id` (`events.rs`) |
| `identity_ready` | our address (`docs/api-reference.md`; exact field name UNVERIFIED) |
| `transport_switched` | `from`, `to`, `reason` (RN README) |

Doc conflict: `docs/api-reference.md` (MessageFailed) says non-terminal, emitted on each reschedule. `docs/message-delivery.md` line "After exhausting retries, the message permanently fails with MessageFailed" says terminal. The second matches the lifecycle diagram. UNVERIFIED which is current. Write a test against the real binding.

## Delivery semantics (docs/message-delivery.md)

- ACK ladder with retries and dedupe. A message to an unreachable recipient is parked and re-driven on reachability changes.
- Parking probes escalate from 15 s doubling to a 600 s cap. A parked message can live up to a 7-day outbox window, extended by probes.
- Outbox full: oldest message to the recipient with the biggest backlog is settled with terminal `message_failed` ("Outbox capacity exceeded").
- Default pending TTL is 24 h (`pending_ttl_ms=86_400_000`).
- Per-peer pending limit default 64 (docs/message-delivery.md table).
