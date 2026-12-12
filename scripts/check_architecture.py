"""Architecture checks per Nx project: scope/type tags and import cycles inside a project.
Rules and rationale: docs/CONVENTIONS.md#quality-gate."""
import ast
import json
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path

from scripts.check_layers import imported_modules
from scripts.quality_gate import npm_command

ROOT = Path(__file__).resolve().parent.parent
TAG_PREFIXES = ("scope:", "type:")
PYTHON_PACKAGES = {"bridge": "apps/bridge"}


@dataclass(frozen=True)
class Project:
    name: str
    root: str
    tags: tuple[str, ...]


def parse_projects(graph_json: str) -> list[Project]:
    nodes = json.loads(graph_json)["graph"]["nodes"].values()
    return [Project(n["name"], n["data"]["root"], tuple(n["data"].get("tags") or ())) for n in nodes]


def load_projects() -> list[Project]:
    nx = npm_command("exec", "--", "nx", "graph", "--print")
    out = subprocess.run(nx, cwd=ROOT, check=True, capture_output=True, text=True).stdout
    return parse_projects(out)


def untagged(projects: list[Project]) -> list[Project]:
    return [p for p in projects if not any(t.startswith(TAG_PREFIXES) for t in p.tags)]


def python_import_graph(package_dir: Path, package: str) -> dict[str, set[str]]:
    sources = {_module_name(f, package_dir, package): f for f in package_dir.glob("*.py")}
    graph: dict[str, set[str]] = {}
    for module, file in sources.items():
        tree = ast.parse(file.read_text(encoding="utf-8"))
        graph[module] = {m for _, m in imported_modules(tree) if m in sources}
    return graph


def _module_name(file: Path, package_dir: Path, package: str) -> str:
    stem = file.relative_to(package_dir).stem
    return package if stem == "__init__" else f"{package}.{stem}"


def find_cycles(graph: dict[str, set[str]]) -> list[list[str]]:
    """Strongly connected components with a cycle (Tarjan), each sorted for stable output."""
    state = _Tarjan(graph)
    for node in graph:
        if node not in state.index:
            state.visit(node)
    return sorted(c for c in state.components if len(c) > 1 or c[0] in graph[c[0]])


class _Tarjan:
    def __init__(self, graph: dict[str, set[str]]):
        self.graph, self.index, self.low = graph, {}, {}
        self.stack: list[str] = []
        self.components: list[list[str]] = []

    def visit(self, node: str) -> None:
        self.index[node] = self.low[node] = len(self.index)
        self.stack.append(node)
        for nxt in sorted(self.graph[node]):
            self._follow(node, nxt)
        if self.low[node] == self.index[node]:
            self._close(node)

    def _follow(self, node: str, nxt: str) -> None:
        if nxt not in self.index:
            self.visit(nxt)
            self.low[node] = min(self.low[node], self.low[nxt])
        elif nxt in self.stack:
            self.low[node] = min(self.low[node], self.index[nxt])

    def _close(self, node: str) -> None:
        component = []
        while not component or component[-1] != node:
            component.append(self.stack.pop())
        self.components.append(sorted(component))


def depcruise_command(project: Project) -> list[str] | None:
    root = ROOT / project.root
    if not (root / "tsconfig.json").exists():
        return None
    source = f"{project.root}/src" if (root / "src").is_dir() else project.root
    return npm_command("exec", "--", "depcruise", "--config", ".dependency-cruiser.cjs",
                       "--ts-config", f"{project.root}/tsconfig.json", source)


def check_tags(projects: list[Project]) -> int:
    missing = untagged(projects)
    for p in missing:
        print(f"{p.root}/project.json: projeto '{p.name}' sem tag scope: ou type: (ver eslint.base.config.cjs)")
    print(f"check_architecture tags: {len(projects)} projetos, {len(missing)} sem tag")
    return 1 if missing else 0


def check_python_cycles() -> int:
    cycles = [c for pkg, path in PYTHON_PACKAGES.items() for c in find_cycles(python_import_graph(ROOT / path, pkg))]
    for cycle in cycles:
        print(f"ciclo de imports em Python: {' <-> '.join(cycle)}")
    return len(cycles)


def check_cycles(projects: list[Project]) -> int:
    failures = check_python_cycles()
    for project in projects:
        command = depcruise_command(project)
        if command and subprocess.run(command, cwd=ROOT, check=False).returncode != 0:
            print(f"ciclo de imports dentro de '{project.name}'")
            failures += 1
    print(f"check_architecture cycles: {failures} projeto(s) com ciclo")
    return 1 if failures else 0


def main(argv: list[str]) -> int:
    sys.stdout.reconfigure(encoding="utf-8")
    which = argv[0] if argv else "all"
    projects = load_projects()
    results = []
    if which in ("tags", "all"):
        results.append(check_tags(projects))
    if which in ("cycles", "all"):
        results.append(check_cycles(projects))
    return 1 if any(results) else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
