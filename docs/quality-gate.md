# Quality gate

The gate is one command. It runs 16 checks and exits with a non-zero code if any of them fails.

```bash
python scripts/quality_gate.py
```

The same command runs in CI. The thresholds for the basic lint, type and coverage checks are in [CONVENTIONS.md](CONVENTIONS.md#quality-gate). This page covers the checks added for pull requests, the CI workflow and the known gaps.

You need `ruff` and `pytest` on your PATH. `pip install -r apps/bridge/requirements.txt` installs both. You also need Node (see `.nvmrc`) and `npm install` at the repo root.

## The checks

Each section says what the check catches, its threshold and why, how to run it alone, and how to fix a failure.

### PR complexity report

- **What it catches:** a function that is too complex in a file the change touches.
- **Threshold:** it fails when any function scores above 10. It also fails when a file whose worst function scored above 7 on the base branch gets worse. The first rule is the hard limit. The second one stops files that are already complex from growing, without forcing a cleanup of old code.
- **How it measures:** ruff `C901` for Python and ESLint `complexity` for TypeScript, both with the limit set to 0 so they report every score. These are the same tools as the lint checks, so the numbers match.
- **Which files:** the files changed against the base. With no base available, it checks every file against the hard limit only.
- **Run alone:** `python -m scripts.complexity_report` (add `--base <ref>` to pick the base). The base is `--base`, then `$COMPLEXITY_BASE`, then `origin/main`, then `main`.
- **Fix:** split the function into smaller ones. Use guard clauses instead of nested `if`.

### Nx projects must have tags

- **What it catches:** a project with no `scope:` or `type:` tag. Without a tag, the [module-boundary rules](architecture.md#allowed-dependencies) do not apply to it.
- **Why:** it asks Nx for the full project graph, so projects that Nx infers from a `package.json` are checked too. Nx's own `npm:private` tag does not count.
- **Run alone:** `python -m scripts.check_architecture tags`
- **Fix:** add `tags` to the project's `project.json`. Pick them from `eslint.base.config.cjs`.

### Import cycles inside a project

- **What it catches:** file A imports file B, and B leads back to A, inside one project. Cycles between projects are already caught by the Nx boundary rule.
- **How:** dependency-cruiser (`.dependency-cruiser.cjs`) runs once for each project that has its own `tsconfig.json`. A small Python check finds cycles in `apps/bridge`. Type-only imports do not count, because the build erases them and they cannot cause a runtime cycle.
- **Why not madge:** madge needs TypeScript 5, and the repo uses TypeScript 6 and 7.
- **Run alone:** `npm run cycles -- <folder>` for one TypeScript folder, or `python -m scripts.check_architecture cycles` for all of them.
- **Fix:** move the shared piece into a third module that both sides import.

### Ubiquitous language in the domain

- **What it catches:** a Matrix-specific word inside `packages/messaging-domain/src`. The domain must stay neutral, because Matrix is [one implementation of the ports](architecture.md#ports-and-adapters).
- **Banned words:** `matrix`, `homeserver`, `localpart`, `@unomed` and `nio`. The match ignores case.
- **Allowlist:** `scripts/domain-language.allowlist.json` lists identifiers that may stay for now. It has two: `homeserver` and `localpartOf`. This is tracked debt. Rename them to neutral terms, then empty the list.
- **Run alone:** `python -m scripts.check_domain_language`
- **Fix:** rename the identifier to a term from the [ubiquitous language](CONVENTIONS.md#ubiquitous-language). Put Matrix-specific code in `packages/matrix-adapter`. Do not add to the allowlist to make a check pass.

### Duplicate code (jscpd)

- **What it catches:** copied blocks of code.
- **Threshold:** a block of at least 5 lines and 50 tokens counts. These are jscpd's defaults. The allowed duplication is 0%. Today the check passes with no exceptions apart from test files, fixtures, generated code and build output. One pattern ignores `import` statements, because import blocks are not real duplication.
- **Run alone:** `npm run dup`. The settings are in `.jscpd.json`.
- **Fix:** extract the shared code into a function or component.

### Unused code in TypeScript (knip)

- **What it catches:** unused files, exports, types and dependencies in every npm workspace.
- **Run alone:** `npm run knip`. The settings are in `knip.jsonc`.
- **Fix:** delete the unused item. If an export is only used inside its own file, remove the `export` keyword.
- **Ignores:** the `apps/mobile` workspace ignores 6 dependencies. Five are native modules that Expo links on its own, so no file imports them: `@unomed/react-native-matrix-sdk`, `expo-device`, `expo-glass-effect`, `expo-image` and `expo-status-bar`. This is tracked debt, owned by mobile. The sixth, `expo-updates`, is a false alarm from knip's Expo plugin. knip also prints a hint that the `packages/matrix-adapter` entry pattern `src/testing/index.ts` matches no file. The hint does not fail the check. The root workspace also lists `eslint.complexity.config.cjs` as an entry file, because the complexity report loads it by path.

### Import rules in lint

These run inside the normal lint step, so they need no separate command.

| Rule | Where | What it catches |
|---|---|---|
| `no-duplicates` | all TypeScript | The same module imported twice in one file |
| `no-cycle` | all TypeScript | Import cycles, including across files |
| `no-self-import` | all TypeScript | A file importing itself |
| `no-useless-path-segments` | packages, tools, mobile (ESLint) | Paths like `./a/../b` |

All TypeScript projects use `eslint-plugin-import-x` with the settings in `eslint.base.config.cjs`. Run it with `npx nx run <project>:lint`. To fix a failure, merge duplicate imports, shorten the path, or break the cycle as described above.

## What the gate does not run

- **Live Matrix tests.** `npx nx run matrix-adapter:test:live` needs two real accounts and `MATRIX_TEST_USER_A` / `MATRIX_TEST_USER_B`. It is opt-in. See [matrix.md](matrix.md#run-the-live-tests).
- **Anything on a device.** The gate runs unit tests with fakes, lint and type checks. No iOS, Android or browser run is part of it.
- **The desktop app.** `apps/desktop` is Rust and needs system libraries. `.github/workflows/desktop.yml` runs `nx run desktop:check`, `nx run desktop:test:rust` and a debug Tauri build on pull requests. The gate does not.
- **Docs.** No check lints prose or links in `docs/`. Check them by hand.

## Run it in CI

The workflow is `.github/workflows/quality-gate.yml`. It runs on every pull request and on every push to `main`. It checks out the full history, installs Node (version from `.nvmrc`, now 24) and Python 3.12, then runs `python scripts/quality_gate.py`. All actions are pinned to full commit hashes.

On pull requests, the complexity report compares against `origin/main`, which the workflow fetches in full. Nx always runs every project, and its cache keeps reruns fast.

The pre-commit hook does the same locally, against `HEAD`, to stay fast:

```bash
git config core.hooksPath .githooks
```

## Make the check required in GitHub

The workflow has one job, named **Quality gate**. That is the only status check you need to require. It covers all 16 checks.

1. Open the repository on GitHub, then **Settings** and **Branches**.
2. Under **Branch protection rules**, add a rule for `main` (or edit the existing one).
3. Turn on **Require status checks to pass before merging**.
4. In the search box, type `Quality gate` and select it. GitHub lists a check only after the workflow has run at least once.
5. Save the rule.

## Known gaps

These are open on purpose. Do not read the gate as stronger than it is.

- **The workflow has not run on GitHub yet.** It passed `actionlint` with no findings, and the gate passes locally. Nothing more is proven.
- **Node 24 in CI is unverified.** The local run used Node 26.
- **The complexity ratchet has never run on real code.** No file is above 7 today. The 9 → 10 case was tested in a throwaway repo through the same functions.
- **A new file at complexity 8 to 10 passes.** The ratchet compares only against a base, and the hard limit is 10.
- **Some duplication is not enforced.** At 4 lines and 35 tokens, jscpd would still flag the bodies of the `phone` and `username` onboarding screens and the permission-row variants.
- **Python has no unused-code detector.** ruff `F401` and `F811` cover imports only. Bridge cycle detection sees `import x` and `from .x import y`, but not `from . import x`.
- **Baselines are tracked debt.** There are 6 mobile dependency ignores in knip (5 native modules and 1 false alarm) and a 2-item domain allowlist. Both have an owner in a `TODO` comment or note. Each one should shrink, not grow.
