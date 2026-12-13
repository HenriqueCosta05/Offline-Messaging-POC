# Instructions for agents

- Read `docs/CONVENTIONS.md` before you write code. It covers the quality gate, the DDD layers and the ubiquitous language.
- Apply the `clean-code` skill to all new or changed code.
- Cyclomatic complexity ≤ 10. Comments and docstrings ≤ 2 lines. Put detail in `docs/`.
- Every new function has a test. Minimum 80% coverage in `apps/bridge/`, `apps/mobile/` and `packages/`.
- Run `python scripts/quality_gate.py`. Call the task done only if it passes.
