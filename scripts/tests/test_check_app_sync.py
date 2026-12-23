import json
from pathlib import Path

import pytest

from scripts import check_app_sync as sync


def make_repo(root: Path, desktop_version: str = "1.0.0") -> Path:
    tauri = {
        "productName": "App",
        "version": desktop_version,
        "identifier": "com.example.app",
        "app": {"windows": [{"title": "App"}]},
        "plugins": {"deep-link": {"desktop": {"schemes": ["com.example.app"]}}},
    }
    files = {
        "apps/mobile/package.json": json.dumps({"version": "1.0.0"}),
        "apps/mobile/app.json": json.dumps({"expo": {"version": "1.0.0", "name": "App"}}),
        "apps/mobile/src/adapters/create-auth.ts": "const CLIENT_NAME = 'App';",
        "apps/mobile/src/adapters/oauth/oauth-client.json": json.dumps({"clientUri": "https://app.example.com"}),
        "packages/matrix-adapter/src/auth/session-api.ts": "const DEVICE_NAME = 'App';",
        "apps/desktop/package.json": json.dumps({"version": "1.0.0"}),
        f"{sync.TAURI}/tauri.conf.json": json.dumps(tauri),
        f"{sync.TAURI}/Cargo.toml": '[package]\nversion = "1.0.0"\n',
        f"{sync.TAURI}/Cargo.lock": 'name = "offline-protocol-desktop"\nversion = "1.0.0"\n',
        f"{sync.TAURI}/src/redirect.rs": 'pub const OAUTH_SCHEME: &str = "com.example.app";',
    }
    for name, content in files.items():
        path = root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(content, encoding="utf-8")
    return root


def test_read_json_and_find(tmp_path: Path):
    (tmp_path / "a.json").write_text('{"k": "v"}', encoding="utf-8")
    assert sync.read_json(tmp_path, "a.json") == {"k": "v"}
    assert sync.find(tmp_path, "a.json", r'"k": "(\w)"') == "v"
    assert sync.find(tmp_path, "a.json", r"(zzz)") == "<missing>"


def test_values_are_read_from_every_source(tmp_path: Path):
    root = make_repo(tmp_path)
    assert set(sync.versions(root).values()) == {"1.0.0"}
    assert set(sync.names(root).values()) == {"App"}
    assert set(sync.schemes(root).values()) == {"com.example.app"}


def test_mismatch_lists_every_source_only_when_they_differ():
    assert sync.mismatch("v", {"a": "1", "b": "1"}) == []
    assert sync.mismatch("v", {"a": "1", "b": "2"}) == ["v differs: a=1, b=2"]


def test_problems_reports_version_drift(tmp_path: Path):
    found = sync.problems(make_repo(tmp_path, desktop_version="0.1.0"))
    assert len(found) == 1 and found[0].startswith("version differs")


def test_main_fails_when_the_env_override_changes_the_scheme(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    root = make_repo(tmp_path)
    monkeypatch.delenv("EXPO_PUBLIC_OAUTH_CLIENT_URI", raising=False)
    assert sync.main(root) == 0
    monkeypatch.setenv("EXPO_PUBLIC_OAUTH_CLIENT_URI", "https://other.example.org")
    assert sync.main(root) == 1


def test_the_real_repo_is_in_sync():
    assert sync.problems(sync.ROOT) == []
