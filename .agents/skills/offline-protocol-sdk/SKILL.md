---
name: offline-protocol-sdk
description: Use BEFORE touching mesh, BLE, Wi-Fi Direct, relay or Offline Protocol code, the Python bridge in apps/bridge, or the MessagingPort adapter for the mesh. Gives the real SDK API per platform (React Native, Python, browser), install and build steps, permissions, limits, and known mismatches with apps/bridge/manager.py. Triggers - "offline protocol", "mesh sdk", "neighbor_discovered", "ProtocolManager", "off1 address", "BLE mesh", "SdkMesh", "bridge".
---

# Offline Protocol SDK

Repo: https://github.com/Offline-Protocol/offline-protocol-sdk. Checked at tag `v0.35.1` (commit `533fc676ae3d88a75304d3c5ddde6fd911845103`, released 2026-12-11), retrieved 2026-12-12. Docs: https://www.offlineprotocol.com/docs/mesh-sdk. Read `references/` before you write code. Mark anything unchecked as UNVERIFIED.

## Rules

1. Cite the file path and tag for every API claim. The SDK renames things between versions (example: `app_id` became `app_label` in 0.35).
2. Check the pinned SDK version before you copy a snippet. Snippets from older docs can fail.
3. Keep SDK calls in one adapter (`apps/bridge/manager.py` for Python). Do not leak SDK types into `packages/messaging-domain`.
4. Do not edit `apps/bridge/manager.py` from this skill. Report mismatches (see `references/bridge-mismatches.md`).
5. Respect the license: AGPL-3.0-only or a paid commercial license. Ask the owner before shipping a closed app. See https://github.com/Offline-Protocol/offline-protocol-sdk/blob/main/docs/licensing-faq.md.

## When to use which binding

| Target | Package | Status | Source |
|---|---|---|---|
| React Native (iOS, Android) | `@offline-protocol/mesh-sdk` 0.35.1 on npm | Main binding | `bindings/react-native/README.md` |
| Python (macOS arm64, Linux x86_64/aarch64, Windows x86_64) | `offline-protocol-sdk` on PyPI | Prebuilt wheels, Python 3.10+ | `bindings/python/README.md`, `docs/python-distribution.md` |
| Browser (Chromium, Firefox, Safari) | `@offline-protocol/web` | Experimental, WASM in a Web Worker | `bindings/web/README.md` |
| Swift (iOS), Kotlin (Android) | Preview | Early, API not decided | `README.md` |
| Rust, C, Java, Ruby, Flutter, C# | Exist | Not used by us | `README.md` |

Tauri: no binding is documented for Tauri. UNVERIFIED. The browser build needs a secure context and OPFS, Web Locks and WebRTC (`bindings/web/README.md`). Test it in the Tauri webview before planning on it.

## Core ideas

- **Address, not username.** A device's identity is an `off1…` address derived from a key the SDK makes. Use it as `recipient`. A username or `profile` reaches nobody. Source: `docs/identity-for-integrators.md`.
- **`app_label` / `appLabel`** is a cleartext routing stamp (`app_id` before 0.35). Never use it for auth.
- **`profile`** only selects the local storage slot. It is not on the wire.
- **Encryption** is MLS (RFC 9420), on by default, and fail-closed (`requireEncryption` defaults true in the RN docs).
- **State** persists. Python needs an explicit `state_root` that the uninstaller removes.

## Public API, short form

Full detail in `references/api-surface.md`.

React Native:
```ts
const protocol = new OfflineProtocol({ appLabel, profile });
protocol.on('message_received', e => {});   // register before start()
await protocol.start();
const id = await protocol.sendMessage({ recipient: 'off1…', content, priority: MessagePriority.High });
await protocol.stop(); await protocol.destroy();
```

Python:
```python
async with ProtocolManager(config, event_handler=cb, state_root=path) as pm:
    pm.internet.configure(server_url="ws://relay.example.com"); await pm.internet.start()
    msg_id = pm.send_message(peer_address, "hi")   # synchronous
    pm.local_address                               # our off1… address
```

Events (JSON, `type` tag in snake_case): `message_sent`, `message_received`, `message_delivered`, `message_failed`, `message_deferred`, `message_retrying`, `message_undeliverable`, `neighbor_discovered`, `neighbor_lost`, `identity_ready`, `transport_switched`. Source: `docs/api-reference.md` (Events) and `crates/offline-protocol/src/events.rs`.

## Delivery status mapping

| SDK event | Meaning | Our status |
|---|---|---|
| `message_sent` | queued | sending |
| `message_deferred`, `message_retrying` | will retry (non-terminal) | sending |
| `message_undeliverable` | recipient unreachable, message is parked and re-driven (non-terminal) | sending (offline) |
| `message_delivered` | ACK received | delivered |
| `message_failed` | retries exhausted or outbox full (terminal per `docs/message-delivery.md`) | failed |

The SDK docs disagree on `message_failed`. `docs/api-reference.md` calls it non-terminal. `docs/message-delivery.md` and the lifecycle diagram call it terminal. Treat it as terminal and confirm with a test (UNVERIFIED).

## Hardware limits

- BLE and Wi-Fi Direct need a real phone. Simulators do not have them. See `references/build-and-platforms.md` for permissions.
- Expo Go is not supported. Use a development build (`expo-dev-client`) or bare RN.
- The internet transport (WebSocket relay) works without radios. Use it, or a fake mesh, to test.

## Verify without hardware

See `references/verify-without-hardware.md`: fake mesh in the bridge, two Python nodes over a relay or localhost peer stream, `offline-protocol-verify`.

## References

- `references/api-surface.md`: config, methods, events, per platform.
- `references/build-and-platforms.md`: install, build, permissions, limits.
- `references/bridge-mismatches.md`: what `apps/bridge/manager.py` gets wrong against v0.35.1.
- `references/verify-without-hardware.md`: testing paths.
