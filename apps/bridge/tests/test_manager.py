import asyncio
import sys
from pathlib import Path

import pytest

from bridge import manager
from bridge.manager import FakeMesh, MeshSettings, SdkMesh

SETTINGS = MeshSettings("app", "alice", Path("state"))
ADDRESS = "off1qysluvwl5922yctzd0u9"


class FakeProtocolManager:
    def __init__(self):
        self.sent = []
        self.closed = False

    def send_message(self, to, content):
        self.sent.append((to, content))
        return "sdk-1"

    async def __aexit__(self, *exc):
        self.closed = True


class Recorder:
    def __init__(self):
        self.frames = []

    async def __call__(self, frame):
        self.frames.append(frame)


@pytest.fixture
def no_sleep(monkeypatch):
    async def instant(_seconds):
        return None

    monkeypatch.setattr(manager.asyncio, "sleep", instant)


async def test_fake_mesh_announces_itself_and_echoes(no_sleep):
    sink, mesh = Recorder(), FakeMesh()
    await mesh.start(sink)
    await mesh.send("m1", "echo-bot", "hi")
    await mesh.stop()
    kinds = [frame["type"] for frame in sink.frames]
    assert kinds == ["identity", "neighbor_discovered", "delivery_status", "message_received"]
    assert sink.frames[-1]["content"] == "echo: hi"


async def test_sdk_mesh_exits_with_help_when_bindings_are_missing(monkeypatch):
    monkeypatch.setitem(sys.modules, "offline_protocol_sdk", None)
    with pytest.raises(SystemExit, match="--fake"):
        await SdkMesh(SETTINGS).start(Recorder())


async def test_sdk_mesh_maps_delivery_back_to_the_browser_id():
    mesh, pm, sink = SdkMesh(SETTINGS), FakeProtocolManager(), Recorder()
    mesh._pm, mesh._sink, mesh._loop = pm, sink, asyncio.get_running_loop()
    await mesh.send("web-1", "bob", "hi")
    await asyncio.to_thread(mesh._on_sdk_event, {"type": "message_delivered", "message_id": "sdk-1"})
    await asyncio.sleep(0.05)
    assert pm.sent == [("bob", "hi")]
    assert sink.frames == [{"type": "delivery_status", "id": "web-1", "status": "delivered"}]


async def test_sdk_mesh_ignores_events_before_start_and_stops_once_started():
    mesh, pm = SdkMesh(SETTINGS), FakeProtocolManager()
    mesh._on_sdk_event({"type": "neighbor_lost", "peer_id": "bob"})
    await mesh.stop()
    mesh._pm = pm
    await mesh.stop()
    assert pm.closed


class FakeConfig:
    def __init__(self, **kwargs):
        self.kwargs = kwargs


class FakePolicy:
    DROP_OLDEST = "drop-oldest"


class StartedManager(FakeProtocolManager):
    local_address = ADDRESS

    def __init__(self, config, event_handler, state_root):
        super().__init__()
        self.config, self.handler = config, event_handler

    async def __aenter__(self):
        return self


def install_fake_sdk(monkeypatch, manager_cls=StartedManager):
    import types

    root, inner = types.ModuleType("offline_protocol_sdk"), types.ModuleType("offline_protocol_sdk.offline_protocol")
    root.ProtocolManager, inner.ProtocolConfig, inner.OverflowPolicy = manager_cls, FakeConfig, FakePolicy
    monkeypatch.setitem(sys.modules, "offline_protocol_sdk", root)
    monkeypatch.setitem(sys.modules, "offline_protocol_sdk.offline_protocol", inner)


async def test_start_builds_config_with_app_label_and_sdk_defaults(monkeypatch, tmp_path):
    install_fake_sdk(monkeypatch)
    mesh = SdkMesh(MeshSettings("app", "alice", tmp_path))
    await mesh.start(Recorder())
    kwargs = mesh._pm.config.kwargs
    assert kwargs["app_label"] == "app" and "app_id" not in kwargs
    assert kwargs["pending_ttl_ms"] == 86_400_000
    assert kwargs["require_encryption"] is True


async def test_start_passes_configured_ttl_and_encryption(monkeypatch, tmp_path):
    install_fake_sdk(monkeypatch)
    mesh = SdkMesh(MeshSettings("app", "alice", tmp_path, pending_ttl_ms=5, require_encryption=False))
    await mesh.start(Recorder())
    assert (mesh._pm.config.kwargs["pending_ttl_ms"], mesh._pm.config.kwargs["require_encryption"]) == (5, False)


async def test_start_announces_the_sdk_address_not_the_profile(monkeypatch, tmp_path):
    install_fake_sdk(monkeypatch)
    sink = Recorder()
    await SdkMesh(MeshSettings("app", "alice", tmp_path)).start(sink)
    assert sink.frames == [{"type": "identity", "address": ADDRESS}]


class RelayManager(StartedManager):
    local_address = None

    def __init__(self, config, event_handler, state_root):
        super().__init__(config, event_handler, state_root)
        self.internet = self
        self.configured = None

    def configure(self, server_url):
        self.configured = server_url

    async def start(self):
        return None


async def test_start_without_address_waits_for_identity_ready_and_starts_relay(monkeypatch, tmp_path):
    install_fake_sdk(monkeypatch, RelayManager)
    sink = Recorder()
    mesh = SdkMesh(MeshSettings("app", "alice", tmp_path, relay_url="ws://r"))
    await mesh.start(sink)
    assert sink.frames == [] and mesh._pm.configured == "ws://r"
    await asyncio.to_thread(mesh._on_sdk_event, {"type": "identity_ready", "address": ADDRESS})
    await asyncio.sleep(0.05)
    assert sink.frames == [{"type": "identity", "address": ADDRESS}]


class EagerManager(FakeProtocolManager):
    """Fires the delivery event from inside send_message, before it returns the id."""

    def __init__(self, mesh):
        super().__init__()
        self.mesh = mesh

    def send_message(self, to, content):
        self.mesh._on_sdk_event({"type": "message_delivered", "message_id": "sdk-1"})
        return super().send_message(to, content)


async def test_event_fired_inside_send_message_still_reaches_the_browser_id():
    mesh, sink = SdkMesh(SETTINGS), Recorder()
    mesh._pm, mesh._sink, mesh._loop = EagerManager(mesh), sink, asyncio.get_running_loop()
    await mesh.send("web-1", "off1qysluvwl5922yctzd0u9", "hi")
    await asyncio.sleep(0.05)
    assert sink.frames == [{"type": "delivery_status", "id": "web-1", "status": "delivered"}]


async def test_failed_send_clears_the_sending_flag():
    class Boom(FakeProtocolManager):
        def send_message(self, to, content):
            raise RuntimeError("no transport")

    mesh = SdkMesh(SETTINGS)
    mesh._pm = Boom()
    with pytest.raises(RuntimeError):
        await mesh.send("web-1", "bob", "hi")
    assert mesh._sending is False
