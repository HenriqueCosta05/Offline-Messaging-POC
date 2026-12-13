from pathlib import Path

import pytest

from bridge.__main__ import parse_args, provision_options
from bridge.provision_config import ProvisionOptions


def test_provisioning_defaults():
    a = parse_args(["--fake"])
    assert (a.provision_host, a.provision_port) == ("127.0.0.1", 8766)
    assert (a.fake_matrix, a.matrix_homeserver) == (False, None)


def test_provision_flags_map_to_options():
    argv = ["--fake", "--fake-matrix", "--matrix-homeserver", "http://hs:8008",
            "--matrix-public-url", "https://pub", "--provision-host", "0.0.0.0",
            "--provision-port", "9000", "--state-root", "st"]
    a = parse_args(argv)
    assert (a.provision_host, a.provision_port) == ("0.0.0.0", 9000)
    assert provision_options(a) == ProvisionOptions("http://hs:8008", "https://pub", True, Path("st"))


def test_transport_is_still_required():
    with pytest.raises(SystemExit):
        parse_args([])


def test_existing_flags_still_parse():
    a = parse_args(["--ble", "--relay", "ws://r:8080", "--port", "9999"])
    assert (a.ble, a.relay, a.port) == (True, "ws://r:8080", 9999)


def test_pending_ttl_defaults_to_the_sdk_default_and_is_configurable():
    assert parse_args(["--fake"]).pending_ttl_ms == 86_400_000
    assert parse_args(["--fake", "--pending-ttl-ms", "1000"]).pending_ttl_ms == 1000


def test_encryption_is_required_unless_disabled():
    assert parse_args(["--fake"]).require_encryption is True
    assert parse_args(["--fake", "--no-require-encryption"]).require_encryption is False


def test_app_label_replaces_app_id_but_the_old_flag_still_works():
    assert parse_args(["--fake", "--app-label", "x"]).app_label == "x"
    assert parse_args(["--fake", "--app-id", "y"]).app_label == "y"


def test_allow_origin_is_repeatable():
    a = parse_args(["--fake", "--allow-origin", "https://a.example", "--allow-origin", "https://b.example"])
    assert a.allow_origin == ["https://a.example", "https://b.example"]


def test_default_origins_cover_web_and_desktop():
    from bridge.server import DEFAULT_ORIGINS

    assert {"http://localhost:8082", "http://localhost:8081", "tauri://localhost"} <= set(DEFAULT_ORIGINS)
