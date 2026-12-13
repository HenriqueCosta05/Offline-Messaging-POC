import pytest

from scripts import quality_gate as qg


def test_nx_run_always_uses_run_many_with_the_project_filter(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("NX_BASE", "abc")
    command = qg.nx_run("mobile", "lint")
    assert "run-many" in command and "affected" not in command and "--projects=mobile" in command


def test_every_architecture_check_is_part_of_the_gate():
    names = {check.name for check in qg.checks()}
    assert {check.name for check in qg.architecture_checks()} <= names
    assert len(qg.architecture_checks()) == 6


def test_run_reports_pending_ok_and_failure():
    assert qg.run(qg.Check("x", "p", None)) == "pendente"
    assert qg.run(qg.Check("x", "ok", [qg.PY, "-c", "pass"])) == "ok"
    assert qg.run(qg.Check("x", "bad", [qg.PY, "-c", "raise SystemExit(1)"])) == "FALHOU"
