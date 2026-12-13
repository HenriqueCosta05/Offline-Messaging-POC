# Project conventions

This file is the source of the rules the quality gate enforces and of the domain vocabulary. Long explanations that do not fit in a 2-line comment live here or in another file under `docs/`. For the monorepo map, see [architecture.md](architecture.md).

## Quality gate

One command runs every check. It exits with a non-zero code if any check fails:

```bash
python scripts/quality_gate.py
```

Turn on the hook once per clone. The gate then runs before every commit:

```bash
git config core.hooksPath .githooks
```

| Rule | `apps/bridge/` and `scripts/` (Python) | `apps/web/` (TS) | `apps/mobile/` and `packages/*` (TS) |
|---|---|---|---|
| Cyclomatic complexity ≤ 10 | ruff `C901` (`ruff.toml`) | oxlint `complexity` (`apps/web/.oxlintrc.json`) | ESLint `complexity` (`eslint.base.config.cjs`) |
| Clean code | ruff `N`, `B`, `SIM`, `PLR0912/0913/0915` (max 4 arguments, 10 branches, 40 statements) | `max-params 4`, `max-depth 3`, `max-lines-per-function 40`, `no-nested-ternary` | same rules, from `eslint.base.config.cjs` |
| DDD layers | `scripts/check_layers.py` | review | Nx `@nx/enforce-module-boundaries` between projects; ESLint `no-restricted-imports` per folder in `apps/mobile/eslint.config.js` |
| Types | — | `npm run typecheck` (outside the gate) | `tsc --noEmit` |
| Tests | pytest with line and branch coverage ≥ 80% | vitest with v8 coverage ≥ 80% | vitest with v8 coverage ≥ 80% (`vitest.base.mts`) |
| Comments ≤ 2 lines | `scripts/check_comments.py` | same | same |

In the mobile app, coverage measures `adapters/`, `state/` and `lib/`. Screens (`app/`) and components need a native renderer, so they stay out. That is why logic does not live in them.

The web app uses oxlint instead of ESLint because `typescript-eslint` does not support TypeScript 7 yet. This also means the Nx module-boundary rule does not run on `apps/web`.

Test files may have long functions (`describe` blocks). They follow every other rule.

### Pull-request checks

Six more checks run in the same gate. Details, commands and fixes are in [quality-gate.md](quality-gate.md).

| Check | Rule |
|---|---|
| PR complexity report | Fails above 10, or when a file already above 7 on the base gets worse |
| Nx tag check | Every Nx project has a `scope:` or `type:` tag |
| Import cycles | No cycle inside a project |
| Domain vocabulary | No Matrix terms in `packages/messaging-domain/src`, except the allowlist |
| Duplicate code (jscpd) | No block of 5 lines and 50 tokens or more is copied |
| Unused code (knip) | No unused files, exports, types or dependencies in TypeScript |

Lint also rejects duplicate, cyclic and self imports. CI runs the gate as the required check `Quality gate`. Known gaps are listed in [quality-gate.md](quality-gate.md#known-gaps).

## Comments

<a id="comentários"></a>

- A block is a run of consecutive comment lines. Blocks and docstrings have at most 2 lines.
- The comment explains why. The names of functions and variables explain what.
- Need more room? Write it in `docs/` and point to it in one line: `# See docs/CONVENTIONS.md#layers.`

## Clean code

Apply the `clean-code` skill: names that reveal intent, small functions with one job, guard clauses instead of nested `if`, no magic error codes. The numeric limits above are the automatic floor. Review covers the rest.

## Layers

<a id="camadas"></a>

Each module belongs to one layer. Dependencies point inward only.

```
adapters (SDK, WebSocket, Matrix, CLI) ──▶ ports (Protocols) ──▶ domain (pure rules)
```

### Bridge (Python)

| Layer | May import | Current modules |
|---|---|---|
| Domain + ports | stdlib, other domain modules | `apps/bridge/protocol.py` (`MeshPort`, frame validation), `apps/bridge/provisioning.py` (`Registrar`, `PhoneDirectory`, account rules) |
| Adapters | domain, ports, external libraries | `apps/bridge/manager.py` (SDK), `apps/bridge/server.py` (WebSocket), `apps/bridge/registrar.py`, `apps/bridge/phone_directory.py`, `apps/bridge/provision_http.py` |
| Composition | everything | `apps/bridge/__main__.py`, `apps/bridge/provision_config.py` |

A new domain module goes into `DOMAIN_MODULES` in `scripts/check_layers.py`. The check fails if that module imports `offline_protocol_sdk`, `websockets`, `nio`, `aiohttp` or an adapter.

### Mobile

Inside `apps/mobile/src/`, the folder is the layer. ESLint fails when an import leaves what the table allows. Test files (`*.test.ts[x]`) are exempt. Details and data flow: [mobile-architecture.md](mobile-architecture.md).

| Layer | Folder | May import |
|---|---|---|
| Adapters | `adapters/` | `@/adapters`, `react-native`, `expo-*`, Matrix SDK |
| UI state | `state/` | `@/state`, `react` |
| Composition and UI | `app/`, `components/`, `constants/`, `lib/` | everything |

Domain, ports and application services moved to `packages/messaging-domain`. Nx project tags and the `@nx/enforce-module-boundaries` rule guard them. The allowed directions are in [architecture.md](architecture.md#allowed-dependencies).

## Ubiquitous language

<a id="linguagem-ubíqua"></a>

Use these words in code, tests and docs. Where a term is also a code identifier, it appears in `code font`.

| Term | Meaning |
|---|---|
| Mesh | The Offline Protocol network between nearby devices (BLE, Wi-Fi Direct) or through a relay |
| Peer | A participant in the mesh, identified by `user_id` (the SDK profile) |
| Neighbor | A peer that can be reached directly right now (`neighbor_discovered` / `neighbor_lost`) |
| Bridge | The Python process that hosts the SDK and exposes it to the browser over WebSocket |
| Frame | A JSON message between browser and bridge (`send_message`, `message_received`, …) |
| Delivery status | The delivery state of a message: `pending`, `sent`, `delivered`, `failed` |
| Gateway | The bridge component that forwards messages between the mesh and Matrix |
| Room | A Matrix room. In the gateway, one DM per pair (Matrix user, peer) |
| Conversation | A direct or group chat as the app shows it, with its messages and unread count. A Matrix room backs it in the gateway |
