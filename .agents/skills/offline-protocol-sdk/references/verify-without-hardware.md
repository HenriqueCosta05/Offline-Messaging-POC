# Verify mesh behavior without hardware

Retrieved 2026-12-12. SDK tag `v0.35.1`. Paths are in https://github.com/Offline-Protocol/offline-protocol-sdk unless noted.

## Levels, cheapest first

1. **Fake mesh in our bridge.** `python -m bridge --fake` uses `FakeMesh` (`apps/bridge/manager.py`). It reports delivery after 0.2 s, then echoes. It tests the browser protocol and UI, not the SDK. Our tests: `apps/bridge/tests/test_manager.py`, `test_translate.py`.
2. **Unit-test `translate()` with real event JSON.** Copy event payloads from `docs/api-reference.md` (Events) and `crates/offline-protocol/src/events.rs`. Cover every event in `api-surface.md`, including the non-terminal ones.
3. **Two Python nodes on one host over the internet transport.** Needs the wheel (`pip install offline-protocol-sdk`) and a WebSocket relay. Each node uses its own `state_root` and `profile`. Radios are off (`ble_enabled=False`, `wifi_direct_enabled=False`). The README has a "Running the Example" section with two terminals (`bindings/python/README.md`, `bindings/python/examples`). What relay server it uses is UNVERIFIED. Read the example first.
4. **Two nodes over localhost with the peer stream.** Set `wifi_direct_enabled=True`. `pm.peer_stream.configure(listen_host="0.0.0.0", listen_port=7878, peers=["off1…@127.0.0.1:7879"])`, then `await pm.peer_stream.start()` after `pm.start()` (`bindings/python/README.md`, "Two hosts without a relay"). No relay needed.
5. **Service plus verifier.** `offline-protocol-service` serves one engine over a local API. `offline-protocol-verify` has `state`, `send`, `await`, `pair`, `ping`, `watch` and waits for the events that prove a message was held, carried and delivered (`bindings/python/README.md`). Docker image: `bindings/python/docker`.
6. **Docker, two containers.** `bindings/python/docker/README.md` describes the image. Network name resolution replaces radios. UNVERIFIED in our setup.
7. **Real devices.** Needed for BLE and Wi-Fi Direct. Use two phones.

## What to assert

- Send then `message_delivered` arrives with the same `message_id`.
- Recipient offline: `message_undeliverable` (non-terminal) arrives, our UI shows "offline", and delivery arrives after the peer returns. Source: `docs/message-delivery.md`, "Unreachable recipients (parking)".
- Outbox full: terminal `message_failed` with reason "Outbox capacity exceeded".
- Restart: pending messages survive when `state_root` is kept. Delete `state_root`: they do not.
- Recipient is not an `off1…` address: bridge rejects before the SDK.
- Encryption: `message_received.encrypted` is true.

## Rules

- Never point a test at a production relay.
- Use a temp `state_root` per test. Do not share it between nodes.
- Do not install into the repo worktree. Use a virtualenv outside it.
- Mark any assertion you could not run as UNVERIFIED in the PR.
