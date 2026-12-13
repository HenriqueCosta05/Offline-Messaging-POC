# Architecture

This repository is an Nx monorepo. It holds three apps, one domain and five shared packages. This page shows the map, the dependency rules, how the mobile app is wired and the plan.

## Monorepo map

| Path | Nx project | Tags | What it is |
|---|---|---|---|
| `apps/mobile` | `mobile` | `scope:mobile`, `type:app` | Expo app for iOS, Android and web. Chats over Matrix with end-to-end encryption. The web build is a static export ([web.md](web.md)). |
| `apps/desktop` | `desktop` | `scope:desktop`, `type:app` | Tauri 2 shell around the static web export of `mobile`. Rust, no JS dependencies. See [apps/desktop/README.md](../apps/desktop/README.md). |
| `apps/bridge` | `bridge` | `scope:bridge`, `type:app` | Python WebSocket service. Hosts the mesh SDK for the browser. |
| `domains/messaging` | `messaging-domain` | `scope:messaging`, `type:domain` | Pure TypeScript: domain rules, ports and application services. The npm name is `@offline/messaging-domain`. |
| `packages/matrix-adapter` | `matrix-adapter` | `type:adapter` | Sign-in, provisioning and two Matrix messaging adapters. |
| `packages/bridge-adapter` | `bridge-adapter` | `type:adapter` | `MessagingPort` for the mesh, over the bridge WebSocket. Opt-in. |
| `packages/state` | `state` | `type:state` | TanStack Query cache, hooks and the one state provider. See [state.md](state.md). |
| `packages/i18n` | `i18n` | `type:i18n` | Catalogs in English, Portuguese (Brazil) and Spanish. See [i18n.md](i18n.md). |
| `packages/ui` | `ui` | `type:ui` | Shared components with native and web renderers, plus theme tokens. |
| `tools/boundaries` | `boundaries-check` | `scope:tooling`, `type:tooling` | Tests that prove the boundary rules reject bad imports. |

`mobile` imports the domain and all five packages. `matrix-adapter`, `bridge-adapter`, `state` and `ui` import `messaging-domain`, and `ui` also imports `i18n`. `desktop` is Rust, and it depends on `mobile` only through the build. The bridge is Python, so Nx tags do not constrain it. `scripts/check_layers.py` guards it instead.

## Overview

A standalone version of this overview is in [diagrams/architecture-overview.html](diagrams/architecture-overview.html).

```mermaid
flowchart TB
  subgraph apps
    mobile["apps/mobile<br/>Expo: iOS, Android, web"]
    desktop["apps/desktop<br/>Tauri shell"]
    bridge["apps/bridge<br/>Python WebSocket"]
  end
  subgraph shared["packages"]
    ui["ui"]
    state["state"]
    i18n["i18n"]
    matrix["matrix-adapter"]
    bridgeAdapter["bridge-adapter"]
  end
  subgraph domains
    messaging["domains/messaging<br/>ports and rules"]
  end
  homeserver[("Matrix homeserver")]
  mesh(("Offline Protocol mesh<br/>BLE, Wi-Fi Direct"))

  mobile --> ui & state & i18n & matrix & bridgeAdapter
  desktop -. "loads the web export" .-> mobile
  ui & state & matrix & bridgeAdapter --> messaging
  matrix -- "Matrix client API" --> homeserver
  bridgeAdapter -- "JSON frames, ws://127.0.0.1:8765" --> bridge
  bridge -- "Python bindings" --> mesh
```

## Allowed dependencies

The rules live in `eslint.base.config.cjs` (`depConstraints`). An arrow means "may import".

```mermaid
flowchart LR
  app["type:app<br/>mobile"]
  ui["type:ui<br/>ui"]
  state["type:state<br/>state"]
  adapter["type:adapter<br/>matrix-adapter, bridge-adapter"]
  domain["type:domain<br/>domains/messaging"]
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
- Apps cannot import other apps, and they cannot deep-import into a package. Import from the package entry point. The adapter package has two documented sub-entries, `@offline/matrix-adapter/js` and `@offline/matrix-adapter/native`.

`tools/boundaries/src/boundaries.test.ts` checks these rules with sample imports that must fail.

The rule applies to every TypeScript project: `domains/*`, `packages/*`, `apps/mobile` and `tools/boundaries`. The bridge and the desktop shell are outside this system.

## Ports and adapters

The messaging domain defines the ports. It knows nothing about Matrix.

| Port | Job |
|---|---|
| `MessagingPort` | Conversations, messages, send, mark read, and a stream of events. |
| `SecurityPort` | Key status, backup and restore from a recovery key. Optional: the demo has none. |
| `AuthPort` | Discover a server, sign in, restore and renew a session. |
| `CredentialStore` | Keep the session between launches. |
| `ProvisioningPort`, `PermissionsPort` | Phone-number provisioning and OS permissions. |

The words in the domain are Conversation, Peer and Delivery status. Matrix words such as Room, receipt and `txnId` stay in `packages/matrix-adapter`. See [CONVENTIONS.md](CONVENTIONS.md#ubiquitous-language) and [matrix.md](matrix.md).

### Two Matrix adapters, one pair of ports

`packages/matrix-adapter` has two implementations of `MessagingPort` and `SecurityPort`:

| Adapter | Entry | SDK | Used on |
|---|---|---|---|
| JS | `@offline/matrix-adapter/js` | `matrix-js-sdk` with the crypto wasm | Web, and the Tauri app (it loads the web export) |
| Native | `@offline/matrix-adapter/native` | `@unomed/react-native-matrix-sdk` (matrix-rust-sdk) | iOS and Android |

Both share one layer in `src/shared/` (event hub, mapping, paging, security failure) and one contract test suite. An adapter that fails the contract does not ship.

The app picks the adapter by file extension, never by `Platform.OS`. Metro resolves one of these in `apps/mobile/src/adapters/`:

| File | Platform | What it builds |
|---|---|---|
| `create-messaging.native.ts` | iOS, Android | Native adapter. Falls back to the demo with a notice if the library cannot load. |
| `create-messaging.web.ts` | Web and Tauri | JS adapter, memory-only session. Mesh adapter instead when `EXPO_PUBLIC_BRIDGE_URL` is set. There is no demo adapter on web. |
| `create-messaging.ts` | Anything else, and tests | Demo adapter. |

The `ui` package uses the same trick for components (`button.ios.tsx`, `button.android.tsx`, `button.web.tsx`).

### The mesh bridge

The mesh SDK has no browser build. The bridge (`apps/bridge`) hosts the Python SDK and speaks JSON frames over `ws://127.0.0.1:8765`. It binds to loopback only.

```
apps/mobile (web)  <-- JSON frames over WebSocket -->  apps/bridge  <-- Python bindings -->  Offline Protocol mesh
```

`packages/bridge-adapter` implements `MessagingPort` over that socket. `create-messaging.web.ts` uses it only when `EXPO_PUBLIC_BRIDGE_URL` is set. Mesh chat and Matrix chat are still two separate modes, not joined in one app. The adapter keeps history in memory, so a reload clears it. An `invalid_recipient` error names no message, so it fails the oldest sent message to a non-`off1…` address. That is a guess.

**Bridge origins.** The bridge allows `localhost` and `127.0.0.1` on ports 8081 and 8082 and the Tauri origins (`DEFAULT_ORIGINS` in `apps/bridge/server.py`). `--allow-origin` adds more. This is covered by unit tests only. No browser or desktop window has connected to a live bridge.

The bridge is described in the [README](../README.md#use-the-real-mesh), and the SDK facts are in `.agents/skills/offline-protocol-sdk/`.

## Provider tree (mobile)

`apps/mobile/src/app/_layout.tsx` is the composition root. It is the only place that picks concrete adapters.

```mermaid
flowchart TD
  locale["LocaleProvider<br/>language, I18nProvider"]
  theme["ThemeProvider<br/>light or dark"]
  onboarding["OnboardingProvider<br/>OnboardingFlow, sign-in state"]
  account["AccountState<br/>creates the adapters for one account"]
  demo["DemoControlsProvider, ServicesInfoProvider"]
  app["AppStateProvider key=selfId<br/>query cache, ports, UI store, sync"]
  stack["Expo Router stack<br/>(onboarding) or (app)"]

  locale --> theme --> onboarding --> account --> demo --> app --> stack
```

`AppStateProvider` is keyed by the account id. A new sign-in remounts it, so one account's chats never show up under another. See [state.md](state.md).

## Send flow

A standalone version of this sequence is in [diagrams/send-flow.html](diagrams/send-flow.html).

```mermaid
sequenceDiagram
  participant UI as ui and screens
  participant State as state (query cache)
  participant Port as MessagingPort
  participant Adapter as matrix-adapter or bridge-adapter
  participant Net as homeserver or mesh
  UI->>State: send message
  State->>State: add message as pending
  State->>Port: send
  Port->>Adapter: send
  Adapter->>Net: deliver
  Net-->>Adapter: result or event
  Adapter-->>State: delivery status (sent, delivered, failed)
  State-->>UI: render
```

## How to add a domain

A domain is a bounded context: pure TypeScript, its own ports and its own vocabulary. Messaging is the only one today. Offline protocol and calls would be next.

1. Create `domains/<name>` with `package.json` (`@offline/<name>-domain`), `project.json`, `tsconfig.json`, `tsconfig.lib.json`, `vitest.config.mts` and `src/index.ts`. Copy `domains/messaging`.
2. Tag it `scope:<name>` and `type:domain` in `project.json`.
3. Add the path alias to `tsconfig.base.json` and the project name to `PACKAGES` in `scripts/quality_gate.py`.
4. Add a `scope:<name>` rule to `depConstraints` in `eslint.base.config.cjs`, so the new domain cannot import `scope:messaging`. Do this with the second domain. Until then the type rule is all that separates them.
5. `scripts/check_domain_language.py` scans every `domains/*/src`. Known leftovers go in `scripts/domain-language.allowlist.json`.
6. Run `npm install`, then `python scripts/quality_gate.py`.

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

## Phases

| Phase | Goal | Status |
|---|---|---|
| 2 | Shared UI, i18n and TanStack state in the mobile app | Done |
| 2.5 | Real Matrix: sign-in, end-to-end encryption on every target, mesh bridge hardening | Built and unit-tested. Not run on a device or against matrix.org. |
| 3 | Web app built with Expo web | Built. `apps/web` is deleted. Not verified end to end. See [web.md](web.md). |
| 4 | Tauri desktop app that loads the web build | Built. `tauri dev` opens and the login crash is fixed. Sign-in against a homeserver is not confirmed. See [apps/desktop/README.md](../apps/desktop/README.md). |
| 5 | Store builds on EAS | Android profiles are ready. iOS needs an Apple Developer account. See [eas.md](eas.md). |

"Not verified" means unit tests, type checks and `cargo check` pass. Nobody has opened the export against a real homeserver, built a bundle, signed in through the desktop OAuth flow or started a second instance.

### Known gaps

- **Expo UI has no web renderer.** `@expo/ui` draws native SwiftUI and Jetpack Compose views. The `ui` package has `.web.tsx` fallbacks. Nobody has checked them in a browser.
- **The mesh SDK has no browser build.** A browser cannot use BLE or Wi-Fi Direct through the SDK. Web and desktop need the bridge (see above).
- **No two-pane desktop layout.** `AppFrame` keeps one 720 px column. A wide window shows the same single-column app.
- **The OAuth client domain is a placeholder.** `poc.offlineprotocol.com` in `oauth-client.json` must become a domain the project owns. See [matrix.md](matrix.md#sign-in).
