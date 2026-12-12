import json
from pathlib import Path

from scripts import check_domain_language as cdl


def test_flags_each_matrix_term_with_its_line():
    text = "const a = 1;\nimport { MatrixClient } from 'x';\n// uses nio\nconst id = '@unomed/sdk';\n"
    assert cdl.violations_in(text, []) == [(2, "Matrix"), (3, "nio"), (4, "@unomed")]


def test_allowlisted_identifier_is_ignored_but_neighbours_are_not():
    allowed = ["homeserver", "localpartOf"]
    assert cdl.violations_in("localpartOf(homeserver)", allowed) == []
    assert cdl.violations_in("homeserverUrl", allowed) == [(1, "homeserver")]


def test_does_not_flag_words_that_merely_contain_nio():
    assert cdl.violations_in("const union = onion + senior;", []) == []


def test_scan_reports_relative_path_for_domain_files(tmp_path: Path, monkeypatch):
    monkeypatch.setattr(cdl, "ROOT", tmp_path)
    (tmp_path / "src").mkdir()
    (tmp_path / "src" / "a.ts").write_text("export const matrixRoom = 1;\n")
    assert cdl.scan(tmp_path / "src", []) == ["src/a.ts:1: termo Matrix 'matrix' no domínio"]


def test_load_allowlist_reads_identifiers(tmp_path: Path):
    path = tmp_path / "allow.json"
    path.write_text(json.dumps({"reason": "r", "identifiers": ["homeserver"]}))
    assert cdl.load_allowlist(path) == ["homeserver"]


def test_main_passes_on_the_real_domain(capsys):
    assert cdl.main() == 0
    assert "0 violação" in capsys.readouterr().out
