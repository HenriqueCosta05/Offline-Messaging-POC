"""SDK adapter: the only module that imports offline_protocol_sdk."""
import asyncio
import threading
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Awaitable, Callable

EventSink = Callable[[dict], Awaitable[None]]


# Pending covers every non-terminal SDK event: the message is parked or re-driven and may still arrive.
DELIVERY_STATUS = {
    "message_delivered": "delivered",
    "message_failed": "failed",
    "message_undeliverable": "pending",
    "message_deferred": "pending",
    "message_retrying": "pending",
}
DEFAULT_PENDING_TTL_MS = 86_400_000  # the SDK default (24 h)


def _message_received(event: dict, _ids: dict[str, str]) -> dict:
    return {
        "type": "message_received",
        "id": str(event["message_id"]),
        "from": str(event["sender"]),
        "content": str(event.get("content", "")),
        "ts": int(event.get("timestamp") or time.time() * 1000),
    }


def _neighbor_discovered(event: dict, _ids: dict[str, str]) -> dict:
    frame = {
        "type": "neighbor_discovered",
        "id": str(event["peer_id"]),
        "transport": str(event.get("transport", "unknown")),
    }
    if isinstance(event.get("rssi"), int):
        frame["rssi"] = event["rssi"]
    return frame


def _neighbor_lost(event: dict, _ids: dict[str, str]) -> dict:
    return {"type": "neighbor_lost", "id": str(event["peer_id"])}


def _identity_ready(event: dict, _ids: dict[str, str]) -> dict:
    return {"type": "identity", "address": str(event["address"])}


def _delivery(event: dict, client_ids: dict[str, str]) -> dict:
    sdk_id = str(event["message_id"])
    return {"type": "delivery_status", "id": client_ids.get(sdk_id, sdk_id), "status": DELIVERY_STATUS[event["type"]]}


TRANSLATORS = {
    "message_received": _message_received,
    "neighbor_discovered": _neighbor_discovered,
    "neighbor_lost": _neighbor_lost,
    "identity_ready": _identity_ready,
    **dict.fromkeys(DELIVERY_STATUS, _delivery),
}


def translate(event: Any, client_ids: dict[str, str]) -> dict | None:
    """Maps an SDK event (`type`-tagged JSON) to a browser frame; `client_ids` maps the
    SDK message id back to the browser's id so delivery reports reach the right bubble."""
    if not isinstance(event, dict):
        return None
    handler = TRANSLATORS.get(event.get("type"))
    return handler(event, client_ids) if handler else None


@dataclass(frozen=True)
class MeshSettings:
    app_label: str
    profile: str
    state_root: Path
    relay_url: str | None = None
    ble: bool = False
    pending_ttl_ms: int = DEFAULT_PENDING_TTL_MS
    require_encryption: bool = True


class SdkMesh:
    """MeshPort backed by the Offline Protocol desktop Python bindings."""

    def __init__(self, settings: MeshSettings):
        self._settings = settings
        self._pm = None
        self._sink: EventSink | None = None
        self._loop: asyncio.AbstractEventLoop | None = None
        self._client_ids: dict[str, str] = {}
        self._send_lock = threading.RLock()  # re-entrant: an event may fire inside send_message
        self._sending = False
        self._early: list[Any] = []

    def _config(self, protocol_config: Any, overflow_policy: Any) -> Any:
        s, relay = self._settings, self._settings.relay_url is not None
        return protocol_config(
            app_label=s.app_label,
            profile=s.profile,
            ble_enabled=s.ble,
            wifi_direct_enabled=False,
            internet_enabled=relay,
            reticulum_enabled=False,
            nostr_enabled=False,
            prefer_online=relay,
            initial_ttl=3,
            encryption_enabled=True,
            auto_key_exchange=True,
            require_encryption=s.require_encryption,
            store_pending=True,
            max_pending_per_peer=100,
            max_pending_global=1000,
            pending_ttl_ms=s.pending_ttl_ms,
            overflow_policy=overflow_policy.DROP_OLDEST,
        )

    async def start(self, on_event: EventSink) -> None:
        try:  # lazy: the SDK wheel is optional (see requirements-mesh.txt)
            from offline_protocol_sdk import ProtocolManager  # pyright: ignore[reportMissingImports]
            from offline_protocol_sdk.offline_protocol import (  # pyright: ignore[reportMissingImports]
                OverflowPolicy,
                ProtocolConfig,
            )
        except ImportError as exc:
            raise SystemExit(
                "The Offline Protocol Python SDK is not installed.\n"
                "  - To try the app without it, run: python -m bridge --fake\n"
                "  - For the real mesh, run: pip install -r apps/bridge/requirements-mesh.txt"
            ) from exc

        self._sink, self._loop = on_event, asyncio.get_running_loop()
        config = self._config(ProtocolConfig, OverflowPolicy)
        self._settings.state_root.mkdir(parents=True, exist_ok=True)
        self._pm = ProtocolManager(config, event_handler=self._on_sdk_event, state_root=self._settings.state_root)
        await self._pm.__aenter__()  # starts the protocol
        if self._settings.relay_url is not None:
            self._pm.internet.configure(server_url=self._settings.relay_url)
            await self._pm.internet.start()
        if self._pm.local_address:  # otherwise the identity_ready event announces it
            await on_event({"type": "identity", "address": self._pm.local_address})

    def _on_sdk_event(self, event: Any) -> None:
        with self._send_lock:
            if self._sending:  # fired inside send_message: the id mapping is not registered yet
                self._early.append(event)
                return
        self._dispatch(event)

    def _dispatch(self, event: Any) -> None:
        frame = translate(event, self._client_ids)
        if frame and self._sink and self._loop:
            asyncio.run_coroutine_threadsafe(self._sink(frame), self._loop)

    async def send(self, id: str, to: str, content: str) -> None:
        with self._send_lock:
            self._sending = True
            try:
                self._client_ids[self._pm.send_message(to, content)] = id  # synchronous in the SDK
            finally:
                self._sending, early, self._early = False, self._early, []
        for event in early:
            self._dispatch(event)

    async def stop(self) -> None:
        if self._pm:
            await self._pm.__aexit__(None, None, None)


class FakeMesh:
    """Loopback mesh for local demos: reports delivery, then echoes the message back."""

    async def start(self, on_event: EventSink) -> None:
        self._emit = on_event
        await on_event({"type": "identity", "address": "me-local"})
        await on_event({"type": "neighbor_discovered", "id": "echo-bot", "transport": "ble", "rssi": -52})

    async def send(self, id: str, to: str, content: str) -> None:
        await asyncio.sleep(0.2)
        await self._emit({"type": "delivery_status", "id": id, "status": "delivered"})
        await asyncio.sleep(0.3)
        await self._emit(
            {"type": "message_received", "id": f"echo-{id}", "from": to,
             "content": f"echo: {content}", "ts": int(time.time() * 1000)}
        )

    async def stop(self) -> None:
        pass
