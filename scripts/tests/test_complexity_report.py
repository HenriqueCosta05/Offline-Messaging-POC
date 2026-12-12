import subprocess
from pathlib import Path

import pytest

from scripts import complexity_report as cr
from scripts.complexity_report import Change


def branches(count: int, name: str = "f") -> str:
    body = "".join(f"    if x == {i}:\n        return {i}\n" for i in range(count))
    return f"def {name}(x):\n{body}    return -1\n"


def git_in(repo: Path, *args: str) -> None:
    identity = ["-c", "user.email=t@t", "-c", "user.name=t"]
    subprocess.run(["git", *identity, *args], cwd=repo, check=True, capture_output=True)


@pytest.fixture
def repo(tmp_path: Path) -> Path:
    git_in(tmp_path, "init", "-q", "-b", "main")
    (tmp_path / "old.py").write_text(branches(8))
    (tmp_path / "gone.py").write_text(branches(2))
    git_in(tmp_path, "add", ".")
    git_in(tmp_path, "commit", "-q", "-m", "base")
    return tmp_path


def run_problems(repo: Path, base: str | None = "main") -> list[str]:
    changes = cr.changes_since(base, repo) if base else cr.all_files(repo)
    return cr.problems(changes, base, repo)


def test_judge_fails_above_limit_even_for_new_file():
    assert "11 > limite 10" in cr.judge("a.py", 11, None)


def test_judge_fails_when_file_above_floor_gets_worse():
    assert "piorou de 8 para 9" in cr.judge("a.py", 9, 8)


def test_judge_accepts_equal_or_better_and_low_growth():
    assert cr.judge("a.py", 8, 8) is None
    assert cr.judge("a.py", 6, 3) is None
    assert cr.judge("a.py", 5, None) is None


def test_parse_name_status_keeps_rename_old_path_and_drops_non_source():
    text = "A\tnew.py\nM\tdocs/readme.md\nD\tgone.ts\nR087\told.py\tnew/name.py\nM\tnode_modules/x/y.ts\n"
    assert cr.parse_name_status(text) == [
        Change("A", "new.py", "new.py"), Change("D", "gone.ts", "gone.ts"), Change("R", "new/name.py", "old.py")]


def test_new_file_over_limit_is_reported(repo: Path):
    (repo / "fresh.py").write_text(branches(11))
    assert run_problems(repo) == ["fresh.py: complexidade 12 > limite 10"]


def test_new_file_within_limit_passes(repo: Path):
    (repo / "fresh.py").write_text(branches(9))
    assert run_problems(repo) == []


def test_modified_file_getting_worse_above_floor_fails(repo: Path):
    (repo / "old.py").write_text(branches(9))
    assert "piorou de 9 para 10" in run_problems(repo)[0]


def test_modified_file_getting_better_passes(repo: Path):
    (repo / "old.py").write_text(branches(3))
    assert run_problems(repo) == []


def test_deleted_file_is_ignored(repo: Path):
    (repo / "gone.py").unlink()
    assert run_problems(repo) == []


def test_renamed_file_is_compared_with_its_old_path(repo: Path):
    git_in(repo, "mv", "old.py", "renamed.py")
    (repo / "renamed.py").write_text(branches(9))
    assert "renamed.py: complexidade piorou de 9 para 10" in run_problems(repo)[0]


def test_no_base_ref_checks_absolute_limit_on_all_files(repo: Path, tmp_path_factory: pytest.TempPathFactory):
    (repo / "old.py").write_text(branches(11))
    empty = tmp_path_factory.mktemp("empty")
    git_in(empty, "init", "-q")
    assert cr.resolve_base("does-not-exist", empty) is None
    assert run_problems(repo, base=None) == ["old.py: complexidade 12 > limite 10"]


def test_resolve_base_prefers_requested_then_env(repo: Path, monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("COMPLEXITY_BASE", "main")
    assert cr.resolve_base(None, repo) == "main"
    assert cr.resolve_base("HEAD", repo) == "HEAD"


def test_source_at_returns_none_for_missing_path(repo: Path):
    assert cr.source_at("main", "nope.py", repo) is None
    assert "def f" in cr.source_at("main", "old.py", repo)


def test_measure_reads_typescript_through_eslint():
    sources = {"a.ts": "export const f = (x: number) => (x > 1 && x < 3 ? 1 : 2);\n"}
    assert cr.measure(sources) == {"a.ts": 3}


def test_measure_of_nothing_is_empty():
    assert cr.measure({}) == {}


def test_main_reports_failure_and_success(monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]):
    monkeypatch.setattr(cr, "resolve_base", lambda _: None)
    monkeypatch.setattr(cr, "all_files", lambda: [Change("A", "a.py", "a.py")])
    monkeypatch.setattr(cr, "problems", lambda *_: ["a.py: complexidade 12 > limite 10"])
    assert cr.main([]) == 1
    assert "sem base" in capsys.readouterr().out
    monkeypatch.setattr(cr, "problems", lambda *_: [])
    assert cr.main(["--base", "x"]) == 0
