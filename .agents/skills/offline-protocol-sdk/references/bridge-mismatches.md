# Mismatches: apps/bridge vs the real SDK (v0.35.1)

Read-only review on 2026-12-12 of `apps/bridge/manager.py` (139 lines), `apps/bridge/protocol.py`, `apps/bridge/requirements.txt` and `README.md` ("Use the real mesh") in the worktree. SDK evidence: tag `v0.35.1`, commit `533fc676ae3d88a75304d3c5ddde6fd911845103`, https://github.com/Offline-Protocol/offline-protocol-sdk. I did not run the SDK. Items marked UNVERIFIED need a run.

Ordered by impact.

## 1. `ProtocolConfig(app_id=…)` is the old name (breaks at construction)

`manager.py:82` passes `app_id=self._app_id`. Since 0.35 the field is `app_label` (`docs/api-reference.md`: "`app_label`: App label (required; `app_id` before 0.35)"; `bindings/python/README.md` example uses `app_label=`). Against v0.35.1 this is expected to raise a `TypeError` (unknown keyword). UNVERIFIED at runtime. Fix: pass `app_label=`, and pin the SDK version.

## 2. Our identity is `profile`, the SDK identity is the `off1…` address

`manager.py:105` emits `{"type": "identity", "address": self._profile}`. The SDK says the address (`pm.local_address`, or the `identity_ready` event) is the identity, and that `profile` "never leaves the device" (`docs/api-reference.md` ProtocolConfig; `docs/identity-for-integrators.md`). A peer cannot reach us with `profile`. Fix: emit `pm.local_address` (or react to `identity_ready`). Map our phone or Matrix id to the `off1…` address in our own directory.

## 3. Recipient must be an `off1…` address

`SdkMesh.send(id, to, content)` passes `to` straight to `send_message`. The SDK warns "a username reaches nobody" (`bindings/python/README.md` Quick Start). `to` must come from `neighbor_discovered.peer_id` or a stored address. Validate it in the bridge (reject non-`off1` strings) before calling the SDK.

## 4. Non-terminal events are reported as failures

`translate()` maps `message_failed` and `message_undeliverable` to `delivery_status: failed` (`manager.py:36-42`). Per `docs/message-delivery.md`, `message_undeliverable` is non-terminal: the message is parked and re-driven, and it can fire many times. Also `message_deferred` and `message_retrying` are non-terminal. Mapping undeliverable to `failed` will show a failure for a message that later delivers. Fix: map undeliverable, deferred and retrying to a "sending/offline" status, keep `message_failed` as terminal (but see the doc conflict in `api-surface.md`), and add a test.

## 5. Pending TTL of 60 s defeats offline-first

`manager.py:96` sets `pending_ttl_ms=60_000`. The SDK default is 24 h (`bindings/python/README.md`: "86_400_000 # 24 h — matches the SDK default"). A recipient out of range for over a minute loses the queued message. Choose a TTL on purpose. UNVERIFIED what the SDK does at expiry (likely `message_failed`).

## 6. `require_encryption` is not set

The Python README sets `require_encryption=False` explicitly. The RN docs say the default is `true` (fail-closed). `manager.py` omits it, so the default applies. Confirm the Python default and set it explicitly. UNVERIFIED.

## 7. Race when mapping client ids

`send()` stores `_client_ids[sdk_id] = id` after `send_message` returns (`manager.py:112-114`). Events arrive on another thread and can fire before the dict write. The fallback sends the SDK id as the client id, so the bubble never updates. Fix: store the mapping before any event can arrive, or key a lock around send and lookup. UNVERIFIED how fast the first event arrives.

## 8. Stale "no prebuilt wheel" advice

- `manager.py:67` comment and `README.md` lines 74-80 say there is no prebuilt wheel. v0.35.1 publishes wheels for macOS arm64 (macOS 14+), Linux x86_64 and aarch64 (glibc 2.34+) and Windows x86_64 on Python 3.10+ (`bindings/python/README.md`, `docs/python-distribution.md`).
- `README.md:76` says `cargo install uniffi --version 0.30.0`. The SDK pins `0.32.2` (`README.md` Prerequisites).
- `apps/bridge/requirements.txt` does not list `offline-protocol-sdk`. Add it with a pinned version for hosts that have a wheel.

## 9. Missing event coverage

- `neighbor_discovered` uses `rssi` only if it is `int` (fine, field is `Option<i16>`).
- `neighbor_lost` is handled. OK.
- Not handled: `transport_switched`, `identity_ready`, `message_sent`. Add `identity_ready`.
- `message_received` frame ignores `encrypted`, `hop_count` and `transport`. Keep them if the UI shows them.

## 10. Frame shape

`protocol.py` accepts `send_message` and `get_peers` only. `get_peers` has no matching SDK call in `SdkMesh` (the `MeshPort` protocol has `start`, `send`, `stop`). Check `server.py` for how it answers (not read in detail). UNVERIFIED.

## What matches

- `ProtocolManager(config, event_handler=…, state_root=…)` and `async with`/`__aenter__`: matches the README.
- `pm.internet.configure(server_url=…)` then `await pm.internet.start()`: matches.
- `send_message` is synchronous: matches ("synchronous in the SDK").
- Event handler gets a dict with a `type` key: matches `protocol_manager.py` (`json.loads` in `_EventCallbackImpl.on_event`).
- Handing events to asyncio with `run_coroutine_threadsafe`: right pattern.

## Mapping to our ports

| Our port or frame | SDK |
|---|---|
| `MeshPort.start(on_event)` | `ProtocolManager(...)` + `__aenter__` + transport start |
| `MeshPort.send(id, to, content)` | `pm.send_message(recipient, content)`, returns SDK message id |
| frame `identity` | `pm.local_address` / `identity_ready` |
| frame `neighbor_discovered` | event `neighbor_discovered` (`peer_id`, `transport`, `rssi`) |
| frame `neighbor_lost` | event `neighbor_lost` (`peer_id`) |
| frame `message_received` | event `message_received` |
| frame `delivery_status` | events `message_delivered`, `message_failed`, and the non-terminal ones |
| `MessagingPort` (`packages/messaging-domain/src/ports`) | Not the mesh directly. A mesh adapter implements it over the bridge WebSocket. `DeliveryStatus` comes from the table above. |
