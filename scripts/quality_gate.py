"""Runs every quality check of the repo and exits non-zero if any fails.
Rules enforced: docs/CONVENTIONS.md#quality-gate."""
import os
import shutil
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PY = sys.executable


@dataclass(frozen=True)
class Check:
    package: str
    name: str
    command: list[str] | None
    cwd: str = "."
    pending_reason: str = ""


def npm_command(*args: str) -> list[str]:
    npm = shutil.which("npm")
    if npm:
        return [npm, *args]
    if shutil.which("fnm"):
        shell = ["cmd", "/c"] if os.name == "nt" else []
        return ["fnm", "exec", "--using=default", *shell, "npm", *args]
    raise SystemExit("quality_gate: npm não encontrado (instale Node ou fnm)")


def nx_run(projects: str, *targets: str) -> list[str]:
    """Full run-many locally and on main; `nx affected` when CI/hook sets NX_BASE (PRs, pre-commit)."""
    verb = "affected" if os.environ.get("NX_BASE") else "run-many"
    return npm_command("exec", "--", "nx", verb, "-t", *targets, f"--projects={projects}")


PACKAGES = "messaging-domain,matrix-adapter,state,i18n,ui,boundaries-check"


def python_module(module: str, *args: str) -> list[str]:
    return [PY, "-m", module, *args]


def architecture_checks() -> list[Check]:
    return [
        Check("repo", "complexidade do PR vs base (piora acima de 7)", python_module("scripts.complexity_report")),
        Check("repo", "projetos Nx com tag scope:/type:", python_module("scripts.check_architecture", "tags")),
        Check("repo", "ciclos de import dentro de cada projeto", python_module("scripts.check_architecture", "cycles")),
        Check("repo", "linguagem ubíqua: sem Matrix no domínio", python_module("scripts.check_domain_language")),
        Check("repo", "código duplicado (jscpd)", npm_command("run", "dup")),
        Check("repo", "imports/exports/dependências não usados (knip)", npm_command("run", "knip")),
    ]


def checks() -> list[Check]:
    pytest = [PY, "-m", "pytest", "apps/bridge/tests", "-c", "apps/bridge/pytest.ini", "--rootdir=.", "-q",
              "--cov=bridge", "--cov-branch", "--cov-report=term-missing", "--cov-fail-under=80"]
    covered = ("complexity_report", "check_architecture", "check_domain_language", "quality_gate")
    gate_scripts = [PY, "-m", "pytest", "scripts/tests", "-q", *(f"--cov=scripts.{m}" for m in covered),
                    "--cov-branch", "--cov-fail-under=80"]
    return [
        Check("bridge", "complexidade + clean code (ruff)", [PY, "-m", "ruff", "check", "."]),
        Check("bridge", "camadas DDD", [PY, "scripts/check_layers.py"]),
        Check("bridge", "testes + cobertura 80%", pytest),
        Check("repo", "comentários <= 2 linhas", [PY, "scripts/check_comments.py"]),
        Check("repo", "testes dos scripts do gate + cobertura 80%", gate_scripts),
        Check("web", "complexidade + clean code + imports (oxlint)", nx_run("web", "lint")),
        Check("web", "testes + cobertura 80%", nx_run("web", "test:coverage")),
        Check("mobile", "complexidade + clean code + camadas + imports (eslint)", nx_run("mobile", "lint")),
        Check("mobile", "tipos (tsc)", nx_run("mobile", "typecheck")),
        Check("mobile", "testes + cobertura 80%", nx_run("mobile", "test:coverage")),
        Check("packages", "lint + fronteiras Nx + imports + tipos", nx_run(PACKAGES, "lint", "typecheck")),
        Check("packages", "testes + cobertura 80%", nx_run(PACKAGES, "test:coverage")),
        *architecture_checks(),
    ]


def run(check: Check) -> str:
    if check.command is None:
        return "pendente"
    print(f"\n=== {check.package}: {check.name} ===", flush=True)
    result = subprocess.run(check.command, cwd=ROOT / check.cwd, check=False)
    return "ok" if result.returncode == 0 else "FALHOU"


def main() -> int:
    sys.stdout.reconfigure(encoding="utf-8")
    results = [(check, run(check)) for check in checks()]
    print("\n=== quality gate ===")
    for check, status in results:
        note = f"  ({check.pending_reason})" if check.pending_reason else ""
        print(f"{status:<9} {check.package:<7} {check.name}{note}")
    return 1 if any(status == "FALHOU" for _, status in results) else 0


if __name__ == "__main__":
    sys.exit(main())
