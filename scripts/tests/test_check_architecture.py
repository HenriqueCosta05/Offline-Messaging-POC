import json
from pathlib import Path

import pytest

from scripts import check_architecture as ca
from scripts.check_architecture import Project


def graph_json(*nodes: tuple[str, str, list[str]]) -> str:
    return json.dumps({"graph": {"nodes": {n: {"name": n, "data": {"root": r, "tags": t}} for n, r, t in nodes}}})


def test_parse_projects_reads_name_root_and_tags():
    projects = ca.parse_projects(graph_json(("ui", "packages/ui", ["type:ui", "npm:private"])))
    assert projects == [Project("ui", "packages/ui", ("type:ui", "npm:private"))]


def test_untagged_ignores_nx_inferred_tags():
    projects = ca.parse_projects(graph_json(("a", "packages/a", ["npm:private"]), ("b", "packages/b", ["scope:x"]),
                                            ("c", "packages/c", ["type:ui"]), ("d", "packages/d", [])))
    assert [p.name for p in ca.untagged(projects)] == ["a", "d"]


def test_check_tags_prints_the_offending_project(capsys: pytest.CaptureFixture[str]):
    assert ca.check_tags([Project("a", "packages/a", ())]) == 1
    assert "packages/a/project.json: projeto 'a' sem tag" in capsys.readouterr().out
    assert ca.check_tags([Project("a", "packages/a", ("type:ui",))]) == 0


def test_find_cycles_detects_loops_and_self_imports_only():
    graph = {"a": {"b"}, "b": {"c"}, "c": {"a"}, "d": {"a"}, "e": {"e"}, "f": set()}
    assert ca.find_cycles(graph) == [["a", "b", "c"], ["e"]]


def test_find_cycles_is_empty_for_a_dag():
    assert ca.find_cycles({"a": {"b"}, "b": set()}) == []


def test_python_import_graph_resolves_relative_and_absolute_imports(tmp_path: Path):
    (tmp_path / "__init__.py").write_text("")
    (tmp_path / "a.py").write_text("from .b import x\nimport json\n")
    (tmp_path / "b.py").write_text("from bridge.a import y\n")
    graph = ca.python_import_graph(tmp_path, "bridge")
    assert graph == {"bridge": set(), "bridge.a": {"bridge.b"}, "bridge.b": {"bridge.a"}}
    assert ca.find_cycles(graph) == [["bridge.a", "bridge.b"]]


def test_real_bridge_has_no_import_cycle():
    assert ca.check_python_cycles() == 0


def test_depcruise_command_skips_projects_without_tsconfig(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setattr(ca, "ROOT", tmp_path)
    assert ca.depcruise_command(Project("py", "apps/py", ())) is None
    (tmp_path / "lib" / "src").mkdir(parents=True)
    (tmp_path / "lib" / "tsconfig.json").write_text("{}")
    command = ca.depcruise_command(Project("lib", "lib", ()))
    assert command[-1] == "lib/src" and "lib/tsconfig.json" in command


def test_check_cycles_counts_failing_projects(monkeypatch: pytest.MonkeyPatch):
    class Done:
        def __init__(self, code: int):
            self.returncode = code

    monkeypatch.setattr(ca, "check_python_cycles", lambda: 0)
    monkeypatch.setattr(ca, "depcruise_command", lambda p: ["x"])
    monkeypatch.setattr(ca.subprocess, "run", lambda *a, **k: Done(1))
    assert ca.check_cycles([Project("a", "a", ())]) == 1
    monkeypatch.setattr(ca.subprocess, "run", lambda *a, **k: Done(0))
    assert ca.check_cycles([Project("a", "a", ())]) == 0


def test_main_selects_checks_by_argument(monkeypatch: pytest.MonkeyPatch):
    calls = []
    monkeypatch.setattr(ca, "load_projects", lambda: [])
    monkeypatch.setattr(ca, "check_tags", lambda p: calls.append("tags") or 0)
    monkeypatch.setattr(ca, "check_cycles", lambda p: calls.append("cycles") or 1)
    assert ca.main(["tags"]) == 0
    assert ca.main(["cycles"]) == 1
    assert ca.main([]) == 1 and calls == ["tags", "cycles", "tags", "cycles"]
