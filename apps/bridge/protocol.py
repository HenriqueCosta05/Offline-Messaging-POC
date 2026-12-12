"""Frame validation for the browser <-> bridge WebSocket protocol."""
import json
import re
from typing import Any, Awaitable, Callable, Protocol

ADDRESS_PATTERN = re.compile(r"off1[0-9a-z]{10,}")


class ProtocolError(ValueError):
    code = "bad_frame"


class InvalidRecipientError(ProtocolError):
    code = "invalid_recipient"


class MeshPort(Protocol):
    async def start(self, on_event: Callable[[dict], Awaitable[None]]) -> None: ...
    async def send(self, id: str, to: str, content: str) -> None: ...
    async def stop(self) -> None: ...


def _require_str(frame: dict[str, Any], key: str) -> str:
    value = frame.get(key)
    if not isinstance(value, str) or not value:
        raise ProtocolError(f"'{key}' must be a non-empty string")
    return value


def _require_address(frame: dict[str, Any]) -> None:
    if not ADDRESS_PATTERN.fullmatch(frame["to"]):
        raise InvalidRecipientError("'to' must be an off1... address from neighbor discovery, not a username")


def parse_command(raw: str | bytes, strict_recipient: bool = False) -> dict[str, Any]:
    try:
        frame = json.loads(raw)
    except (TypeError, ValueError) as exc:
        raise ProtocolError("frame is not valid JSON") from exc
    if not isinstance(frame, dict):
        raise ProtocolError("frame must be an object")
    kind = frame.get("type")
    if kind == "send_message":
        for key in ("id", "to", "content"):
            _require_str(frame, key)
        if strict_recipient:
            _require_address(frame)
    elif kind != "get_peers":
        raise ProtocolError(f"unknown command type: {kind!r}")
    return frame
