"""PR complexity report: fails above LIMIT, or when a file already above RATCHET_FLOOR got worse than base.
Usage: python -m scripts.complexity_report [--base REF]. Rules: docs/CONVENTIONS.md#quality-gate."""
import argparse
import json
import os
import re
import subprocess
import sys
import tempfile
from dataclasses import dataclass
from pathlib import Path

from scripts.quality_gate import PY, npm_command

ROOT = Path(__file__).resolve().parent.parent
LIMIT = 10
RATCHET_FLOOR = 7
SOURCE_SUFFIXES = {".py", ".ts", ".tsx"}
SKIP_PARTS = {"node_modules", "dist", ".expo", "coverage", "__pycache__", ".nx"}
RUFF_MEASURE = ["--isolated", "--select", "C901", "--config", "lint.mccabe.max-complexity=0", "--output-format", "json"]
ESLINT_MEASURE = ["eslint", "--no-config-lookup", "-c", str(ROOT / "eslint.complexity.config.cjs"), "-f", "json"]


@dataclass(frozen=True)
class Change:
    status: str
    path: str
    old_path: str


def git(*args: str, cwd: Path = ROOT) -> str:
    return subprocess.run(["git", *args], cwd=cwd, check=True, capture_output=True, text=True).stdout


def is_source(path: str) -> bool:
    parts = Path(path).parts
    return Path(path).suffix in SOURCE_SUFFIXES and not SKIP_PARTS.intersection(parts)


def parse_name_status(text: str) -> list[Change]:
    changes = []
    for line in filter(None, text.splitlines()):
        status, *paths = line.split("\t")
        changes.append(Change(status[0], paths[-1], paths[0]))
    return [c for c in changes if is_source(c.path)]


def resolve_base(requested: str | None, cwd: Path = ROOT) -> str | None:
    for ref in filter(None, [requested, os.environ.get("COMPLEXITY_BASE"), "origin/main", "main"]):
        verify = ["git", "rev-parse", "--verify", "-q", f"{ref}^{{commit}}"]
        probe = subprocess.run(verify, cwd=cwd, capture_output=True)
        if probe.returncode == 0:
            return ref
    return None


def changes_since(base: str, cwd: Path = ROOT) -> list[Change]:
    tracked = parse_name_status(git("diff", "--name-status", "-M", "--merge-base", base, cwd=cwd))
    untracked = git("ls-files", "--others", "--exclude-standard", cwd=cwd).splitlines()
    return tracked + [Change("A", p, p) for p in untracked if is_source(p)]


def all_files(cwd: Path = ROOT) -> list[Change]:
    return [Change("A", p, p) for p in git("ls-files", cwd=cwd).splitlines() if is_source(p) and (cwd / p).exists()]


def source_at(base: str, path: str, cwd: Path = ROOT) -> str | None:
    shown = subprocess.run(["git", "show", f"{base}:{path}"], cwd=cwd, capture_output=True, text=True)
    return shown.stdout if shown.returncode == 0 else None


def ruff_worst(json_text: str, workdir: Path) -> dict[str, int]:
    worst: dict[str, int] = {}
    for item in json.loads(json_text or "[]"):
        score = int(re.search(r"\((\d+) > 0\)", item["message"]).group(1))
        name = Path(item["filename"]).resolve().relative_to(workdir).as_posix()
        worst[name] = max(worst.get(name, 0), score)
    return worst


def eslint_worst(json_text: str, workdir: Path) -> dict[str, int]:
    worst: dict[str, int] = {}
    for result in json.loads(json_text or "[]"):
        name = Path(result["filePath"]).resolve().relative_to(workdir).as_posix()
        found = (re.search(r"complexity of (\d+)", msg["message"]) for msg in result["messages"])
        scores = [int(m.group(1)) for m in found if m]
        if scores:
            worst[name] = max(scores)
    return worst


def run_in(workdir: Path, command: list[str]) -> str:
    return subprocess.run(command, cwd=workdir, capture_output=True, text=True, check=False).stdout


def measure(sources: dict[str, str]) -> dict[str, int]:
    """Worst function complexity per file, measured by the same linters the gate uses."""
    with tempfile.TemporaryDirectory() as tmp:
        workdir = Path(tmp).resolve()
        for name, text in sources.items():
            (workdir / name).parent.mkdir(parents=True, exist_ok=True)
            (workdir / name).write_text(text, encoding="utf-8")
        py = [n for n in sources if n.endswith(".py")]
        ts = [n for n in sources if not n.endswith(".py")]
        worst = ruff_worst(run_in(workdir, [PY, "-m", "ruff", "check", *RUFF_MEASURE, *py]), workdir) if py else {}
        if ts:
            worst |= eslint_worst(run_in(workdir, [*npm_command("exec", "--", *ESLINT_MEASURE), *ts]), workdir)
        return worst


def judge(path: str, head_worst: int, base_worst: int | None) -> str | None:
    if head_worst > LIMIT:
        return f"{path}: complexidade {head_worst} > limite {LIMIT}"
    if base_worst is not None and base_worst > RATCHET_FLOOR and head_worst > base_worst:
        return f"{path}: complexidade piorou de {base_worst} para {head_worst} (base já acima de {RATCHET_FLOOR})"
    return None


def head_sources(changes: list[Change], cwd: Path = ROOT) -> dict[str, str]:
    live = [c for c in changes if c.status != "D" and (cwd / c.path).is_file()]
    return {c.path: (cwd / c.path).read_text(encoding="utf-8") for c in live}


def base_sources(changes: list[Change], base: str | None, cwd: Path = ROOT) -> dict[str, str]:
    if base is None:
        return {}
    found = {c.path: source_at(base, c.old_path, cwd) for c in changes if c.status in "MR"}
    return {path: text for path, text in found.items() if text is not None}


def problems(changes: list[Change], base: str | None, cwd: Path = ROOT) -> list[str]:
    head = measure(head_sources(changes, cwd))
    before = measure(base_sources(changes, base, cwd))
    verdicts = (judge(path, worst, before.get(path)) for path, worst in sorted(head.items()))
    return [v for v in verdicts if v]


def main(argv: list[str]) -> int:
    sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser()
    parser.add_argument("--base", help="git ref to compare with (default: $COMPLEXITY_BASE, origin/main, main)")
    base = resolve_base(parser.parse_args(argv).base)
    changes = changes_since(base) if base else all_files()
    mode = f"contra {base}" if base else "sem base: só o limite absoluto, em todos os arquivos"
    found = problems(changes, base)
    print("\n".join(found))
    print(f"complexity_report ({mode}): {len(changes)} arquivo(s), {len(found)} problema(s)")
    return 1 if found else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
