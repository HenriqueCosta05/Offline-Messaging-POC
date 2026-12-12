# Mismatches: apps/bridge vs the real SDK (v0.35.1)

First review: 2026-12-12, read-only, of the bridge before the Phase 2.5c fixes. SDK evidence: tag `v0.35.1`, commit `533fc676ae3d88a75304d3c5ddde6fd911845103`, https://github.com/Offline-Protocol/offline-protocol-sdk.

Each finding now has a verdict. **Confirmed** means the finding was right. **Partial** means it was right in part. **Wrong** means it was not a defect. The fix status is checked against the current `apps/bridge/`. Nothing here was run against a real mesh.

| # | Finding | Verdict | Status in the bridge |
|---|---|---|---|
| 1 | `app_id=` breaks at construction | **Wrong** | v0.35.1 accepts `app_id` as an alias and warns with `DeprecationWarning`. It never raised `TypeError`. The bridge now passes `app_label` (flag `--app-label`, alias `--app-id`). |
| 2 | Identity is `profile`, not the `off1` address | **Confirmed** | Fixed. The identity frame carries `pm.local_address`, or the `identity_ready` address. |
| 3 | Recipient must be an `off1` address | **Confirmed** | Fixed. The bridge answers `invalid_recipient` for anything else, except under `--fake`. |
| 4 | Non-terminal events reported as failures | **Partial** | `message_undeliverable`, `message_deferred` and `message_retrying` were wrong as `failed` and now map to `pending`. The advice to keep `message_failed` terminal was right. Both SDK docs call it terminal. |
| 5 | Pending TTL of 60 s | **Confirmed** | Fixed. The default is the SDK's 24 h. Set `--pending-ttl-ms` to change it. |
| 6 | `require_encryption` not set | **Confirmed** | Fixed. It is set to true. `--no-require-encryption` turns it off for loopback demos. |
| 7 | Race when mapping client ids | **Confirmed** | Fixed with a lock. Events that fire inside `send_message` wait until the id mapping exists. |
| 8 | Stale "no prebuilt wheel" and uniffi advice | **Confirmed** | Fixed in `README.md`. `requirements-mesh.txt` pins `offline-protocol-sdk==0.35.1`. The SDK builds with uniffi 0.32.2, not 0.30.0. |
| 9 | Missing event coverage | **Partial** | `identity_ready` is now handled. `transport_switched` and `message_sent` are still ignored on purpose. The `message_received` frame still drops `encrypted`, `hop_count` and `transport`. |
| 10 | `get_peers` has no SDK call | **Wrong** | `get_peers` never reaches the SDK. `BrowserHub` in `server.py` answers it from its own peer snapshot. |

## Wheels

v0.35.1 publishes wheels for macOS arm64 (macOS 14+), Linux x86_64 and aarch64 (glibc 2.34+) and Windows x86_64, on Python 3.10+. Sources: `bindings/python/README.md`, `docs/python-distribution.md`. Intel macOS, musl Linux and older glibc have no wheel and no sdist.

## What matched from the start

- `ProtocolManager(config, event_handler=…, state_root=…)` and `async with`/`__aenter__`.
- `pm.internet.configure(server_url=…)` then `await pm.internet.start()`.
- `send_message` is synchronous in the SDK.
- The event handler gets a dict with a `type` key.
- Handing events to asyncio with `run_coroutine_threadsafe`.

## Mapping to our ports

| Our port or frame | SDK |
|---|---|
| `MeshPort.start(on_event)` | `ProtocolManager(...)` + `__aenter__` + transport start |
| `MeshPort.send(id, to, content)` | `pm.send_message(recipient, content)`, returns the SDK message id |
| frame `identity` | `pm.local_address` / `identity_ready` |
| frame `neighbor_discovered` | event `neighbor_discovered` (`peer_id`, `transport`, `rssi`) |
| frame `neighbor_lost` | event `neighbor_lost` (`peer_id`) |
| frame `message_received` | event `message_received` |
| frame `delivery_status` | `message_delivered` is delivered, `message_failed` is failed, the non-terminal events are pending |
| `MessagingPort` (`packages/messaging-domain/src/ports`) | Not the mesh directly. A mesh adapter would implement it over the bridge WebSocket. No such adapter exists yet. |
