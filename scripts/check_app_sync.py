"""Fails when mobile, web and desktop disagree on version, name or OAuth scheme.
See docs/CONVENTIONS.md#app-sync."""
import json
import os
import re
import sys
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent.parent
TAURI = "apps/desktop/src-tauri"


def read_json(root: Path, path: str) -> dict:
    return json.loads((root / path).read_text(encoding="utf-8"))


def find(root: Path, path: str, pattern: str) -> str:
    match = re.search(pattern, (root / path).read_text(encoding="utf-8"))
    return match.group(1) if match else "<missing>"


def versions(root: Path) -> dict[str, str]:
    manifests = ("apps/mobile/package.json", "apps/desktop/package.json", f"{TAURI}/tauri.conf.json")
    found = {path: read_json(root, path)["version"] for path in manifests}
    found["apps/mobile/app.json"] = read_json(root, "apps/mobile/app.json")["expo"]["version"]
    found["Cargo.toml"] = find(root, f"{TAURI}/Cargo.toml", r'(?m)^version = "([^"]+)"')
    found["Cargo.lock"] = find(root, f"{TAURI}/Cargo.lock", r'name = "offline-protocol-desktop"\nversion = "([^"]+)"')
    return found


def names(root: Path) -> dict[str, str]:
    tauri = read_json(root, f"{TAURI}/tauri.conf.json")
    client = find(root, "apps/mobile/src/adapters/create-auth.ts", r"CLIENT_NAME = '([^']+)'")
    device = find(root, "packages/matrix-adapter/src/auth/session-api.ts", r"DEVICE_NAME = '([^']+)'")
    return {
        "app.json": read_json(root, "apps/mobile/app.json")["expo"]["name"],
        "tauri productName": tauri["productName"],
        "tauri window title": tauri["app"]["windows"][0]["title"],
        "OAuth client name": client,
        "Matrix device name": device,
    }


def schemes(root: Path, client_uri: str | None = None) -> dict[str, str]:
    default_uri = read_json(root, "apps/mobile/src/adapters/oauth/oauth-client.json")["clientUri"]
    tauri = read_json(root, f"{TAURI}/tauri.conf.json")
    host = urlsplit(client_uri or default_uri).hostname or ""
    return {
        "OAuth client URI": ".".join(reversed(host.split("."))),
        "tauri identifier": tauri["identifier"],
        "tauri deep link": ",".join(tauri["plugins"]["deep-link"]["desktop"]["schemes"]),
        "redirect.rs": find(root, f"{TAURI}/src/redirect.rs", r'OAUTH_SCHEME: &str = "([^"]+)"'),
    }


def mismatch(label: str, values: dict[str, str]) -> list[str]:
    if len(set(values.values())) == 1:
        return []
    listed = ", ".join(f"{source}={value}" for source, value in values.items())
    return [f"{label} differs: {listed}"]


def problems(root: Path, client_uri: str | None = None) -> list[str]:
    return [
        *mismatch("version", versions(root)),
        *mismatch("app name", names(root)),
        *mismatch("OAuth scheme", schemes(root, client_uri)),
    ]


def main(root: Path = ROOT) -> int:
    found = problems(root, os.environ.get("EXPO_PUBLIC_OAUTH_CLIENT_URI"))
    for problem in found:
        print(problem)
    return 1 if found else 0


if __name__ == "__main__":
    sys.exit(main())
