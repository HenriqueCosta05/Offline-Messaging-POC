"""Fails when a Matrix-specific term leaks into any domains/*/src (ubiquitous language).
Known leftovers live in scripts/domain-language.allowlist.json; see docs/CONVENTIONS.md#linguagem-ubíqua."""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DOMAINS_DIR = "domains"
ALLOWLIST = "scripts/domain-language.allowlist.json"
MATRIX_TERMS = re.compile(r"matrix|homeserver|localpart|@unomed|(?<![A-Za-z])nio(?![a-z])", re.IGNORECASE)


def load_allowlist(path: Path) -> list[str]:
    return json.loads(path.read_text(encoding="utf-8"))["identifiers"]


def strip_allowed(line: str, allowed: list[str]) -> str:
    for identifier in allowed:
        line = re.sub(rf"\b{re.escape(identifier)}\b", "", line)
    return line


def violations_in(text: str, allowed: list[str]) -> list[tuple[int, str]]:
    found = []
    for number, line in enumerate(text.splitlines(), start=1):
        match = MATRIX_TERMS.search(strip_allowed(line, allowed))
        if match:
            found.append((number, match.group(0)))
    return found


def scan(domain_dir: Path, allowed: list[str]) -> list[str]:
    report = []
    for file in sorted(domain_dir.rglob("*.ts")):
        hits = violations_in(file.read_text(encoding="utf-8"), allowed)
        report += [f"{file.relative_to(ROOT)}:{n}: termo Matrix '{term}' no domínio" for n, term in hits]
    return report


def main() -> int:
    sys.stdout.reconfigure(encoding="utf-8")
    allowed = load_allowlist(ROOT / ALLOWLIST)
    report = [line for src in sorted((ROOT / DOMAINS_DIR).glob("*/src")) for line in scan(src, allowed)]
    print("\n".join(report))
    print(f"check_domain_language: {len(report)} violação(ões), {len(allowed)} na allowlist (TODO renomear)")
    return 1 if report else 0


if __name__ == "__main__":
    sys.exit(main())
