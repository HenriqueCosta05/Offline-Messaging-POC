# Architecture

This repository is an Nx monorepo. It holds three apps and five shared packages. This page shows the map, the dependency rules and the plan.

## Monorepo map

| Path | Nx project | Tags | What it is |
|---|---|---|---|
| `apps/mobile` | `mobile` | `scope:mobile`, `type:app` | Expo / React Native app. Uses the Matrix SDK and the Offline Protocol mesh SDK. |
| `apps/web` | `web` | `scope:web`, `type:app` | React 19 single-page app (Rsbuild, MUI, Redux Toolkit). Talks to the bridge. |
| `apps/bridge` | `bridge` | `scope:bridge`, `type:app` | Python WebSocket service. Hosts the mesh SDK for the browser. |
| `packages/messaging-domain` | `messaging-domain` | `type:domain` | Pure TypeScript: domain rules, ports and application services. |
| `packages/matrix-adapter` | `matrix-adapter` | `type:adapter` | Matrix SDK and provisioning adapters (real and demo). |
| `packages/state` | `state` | `type:state` | Bridges an external store to React. |
| `packages/i18n` | `i18n` | `type:i18n` | Translation helper. |
| `packages/ui` | `ui` | `type:ui` | Shared UI helpers (today: spacing). |
| `tools/boundaries` | `boundaries-check` | `scope:tooling`, `type:tooling` | Tests that prove the boundary rules reject bad imports. |

Today `mobile` is the only app that imports packages (`messaging-domain` and `matrix-adapter`). `matrix-adapter` imports `messaging-domain`. The other packages have no consumers yet. `web` has no `@offline/*` dependency, and `bridge` is Python, so Nx tags do not constrain it. `scripts/check_layers.py` guards the bridge instead.

## Allowed dependencies

The rules live in `eslint.base.config.cjs` (`depConstraints`). An arrow means "may import".

```mermaid
flowchart LR
  app["type:app<br/>mobile, web"]
  ui["type:ui<br/>ui"]
  state["type:state<br/>state"]
  adapter["type:adapter<br/>matrix-adapter"]
  domain["type:domain<br/>messaging-domain"]
  i18n["type:i18n<br/>i18n"]

  app --> ui
  app --> state
  app --> adapter
  app --> domain
  app --> i18n
  ui --> i18n
  ui --> domain
  adapter --> domain
  state --> domain
```

Each type may also import its own type. `domain` and `i18n` depend on nothing else. Three more rules:

- `type:domain` may not import `react`, `react-*`, `expo`, `expo-*`, `@expo/*`, `@unomed/*` or `matrix-*`.
- A package may not import sideways. For example, `state` cannot import `ui`, and `adapter` cannot import `state`.
- Apps cannot import other apps, and they cannot deep-import into a package. Import from the package entry point.

`tools/boundaries/src/boundaries.test.ts` checks these rules with sample imports that must fail.

The rule applies to TypeScript projects linted with ESLint: `packages/*`, `apps/mobile` and `tools/boundaries`. The web app is linted with oxlint, so these module boundaries are not enforced there yet. The bridge is outside this system too.

## Matrix is one implementation of the domain ports

The domain package defines ports: interfaces such as `auth-port`, `provisioning-port`, `credential-store` and `permissions-port`. It knows nothing about Matrix. `matrix-adapter` is one implementation of those ports. A demo adapter is another. The app picks the concrete adapter in one place (`apps/mobile/src/app/_layout.tsx`).

This keeps the domain testable with fakes. It also means a second chat backend would be a new adapter package, not a change to the domain.

## How to add a package

1. Pick the tag that matches its job: `type:domain`, `type:adapter`, `type:state`, `type:i18n` or `type:ui`. If none fits, the dependency map needs a design decision first. Change `depConstraints` in `eslint.base.config.cjs` only on purpose.
2. Copy the folder layout of a similar package (for example `packages/state`): `package.json`, `project.json`, `tsconfig.json`, `tsconfig.lib.json`, `vitest.config.mts` and `src/index.ts`.
3. Set `name` in `package.json` to `@offline/<name>` and `tags` in `project.json`. Export the public API from `src/index.ts` only.
4. Add the package name to the `PACKAGES` list in `scripts/quality_gate.py`, so the gate checks it.
5. Run `npm install` at the root so npm links the workspace, then `npx nx run-many -t lint typecheck test`.

## How to add an app

1. Create `apps/<name>` with a `project.json` tagged `type:app` and a `scope:<name>` tag.
2. If it is a JavaScript app, add it to `workspaces` in the root `package.json`.
3. Give it `lint`, `typecheck` and `test` targets, and a `test:coverage` target that enforces 80%.
4. Add its checks to `scripts/quality_gate.py`.

## Planned phases

None of these phases exist yet. They are plans, not built features.

| Phase | Goal | Status |
|---|---|---|
| 2 | Shared components with Expo UI, plus i18n, vitest and TanStack state | Planned |
| 3 | Web app built with Expo web | Planned |
| 4 | Tauri desktop app that points at the web build | Planned |

### Known gaps

- **Expo UI has no web renderer.** `@expo/ui` draws native SwiftUI and Jetpack Compose views. Phase 3 needs fallback components for the web.
- **The mesh SDK has no browser build.** A browser cannot use BLE or Wi-Fi Direct through the SDK. The web and desktop apps need the bridge to reach the mesh.
