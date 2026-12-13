# Offline Protocol messaging PoC

[![Quality gate](https://github.com/HenriqueCosta05/Offline-Messaging-POC/actions/workflows/quality-gate.yml/badge.svg)](https://github.com/HenriqueCosta05/Offline-Messaging-POC/actions/workflows/quality-gate.yml)
[![Desktop build](https://github.com/HenriqueCosta05/Offline-Messaging-POC/actions/workflows/desktop.yml/badge.svg)](https://github.com/HenriqueCosta05/Offline-Messaging-POC/actions/workflows/desktop.yml)
![Status: proof of concept](https://img.shields.io/badge/status-proof%20of%20concept-orange)
![Expo SDK 58](https://img.shields.io/badge/Expo-SDK%2058-000020?logo=expo)
![React Native 0.88](https://img.shields.io/badge/React%20Native-0.88-61DAFB?logo=react&logoColor=white)
![Tauri 2](https://img.shields.io/badge/Tauri-2-24C8DB?logo=tauri&logoColor=white)
![Python 3.12](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)
![Nx](https://img.shields.io/badge/monorepo-Nx-143055?logo=nx)
![Coverage gate 80%](https://img.shields.io/badge/coverage%20gate-%E2%89%A5%2080%25-brightgreen)
![License: MIT](https://img.shields.io/badge/license-MIT-blue)

A proof of concept for messaging that works without the internet. Devices talk over the Offline Protocol mesh (Bluetooth LE and Wi-Fi Direct). Accounts and encrypted chats use Matrix.

## Status

The quality gate passes. Nothing has run on a real iOS or Android device, and the app has not signed in to matrix.org.

| Target | State |
|---|---|
| Mobile (Android, iOS) | Unit-tested. Never run on a device. An x86_64 emulator gets the demo chat, because the native library has no x86_64 build. |
| Web | Static export builds. The dev server runs. Sign-in is not confirmed against a homeserver. |
| Desktop (Tauri) | `tauri dev` opens the window. The prototype-freeze login crash is fixed. No production bundle has been built. |
| Bridge (Python) | Tested with a fake mesh. Never run against the real SDK or live peers. |
| EAS builds | Profiles exist ([docs/eas.md](docs/eas.md)). No build has been uploaded. iOS device builds need an Apple Developer account. |

More in [Known gaps](#known-gaps).

## Architecture

```mermaid
flowchart LR
  subgraph clients["Clients"]
    mobile["apps/mobile<br/>iOS, Android, web"]
    desktop["apps/desktop<br/>Tauri shell"]
  end
  domain["domains/messaging<br/>ports and rules"]
  matrixAdapter["matrix-adapter"]
  bridgeAdapter["bridge-adapter"]
  bridge["apps/bridge<br/>Python"]
  hs[("Matrix homeserver")]
  mesh(("Offline Protocol mesh"))

  desktop -. "loads web export" .-> mobile
  mobile --> matrixAdapter --> hs
  mobile --> bridgeAdapter -- "WebSocket" --> bridge --> mesh
  matrixAdapter --> domain
  bridgeAdapter --> domain
```

Which SDK each target uses:

```mermaid
flowchart TD
  app["create-messaging, chosen by file extension"]
  native[".native.ts<br/>matrix-rust-sdk<br/>iOS, Android"]
  web[".web.ts<br/>matrix-js-sdk + crypto wasm<br/>web, Tauri"]
  demo[".ts<br/>demo adapter<br/>tests, fallback"]
  app --> native
  app --> web
  app --> demo
  native -. "library missing" .-> demo
  web -. "EXPO_PUBLIC_BRIDGE_URL set" .-> mesh["bridge-adapter"]
```

Standalone versions of these diagrams, with a light and an editorial layout, live in [docs/diagrams/](docs/diagrams/): [architecture overview](docs/diagrams/architecture-overview.html) and [SDK per target](docs/diagrams/sdk-per-target.html). Open them in a browser. The Mermaid blocks above stay as a fallback for GitHub.

The repository is an Nx monorepo. For the full map and the dependency rules, read [docs/architecture.md](docs/architecture.md).

| Path | What it is |
|---|---|
| `apps/mobile/` | Expo app for iOS, Android and web. Signs in to Matrix and chats with end-to-end encryption. The web build is a static Expo export. |
| `apps/desktop/` | Tauri 2 shell around the static web export. See [apps/desktop/README.md](apps/desktop/README.md). |
| `apps/bridge/` | Python WebSocket service that hosts the SDK for the browser. |
| `domains/messaging/` | The messaging domain: rules, ports and application services. Pure TypeScript. Offline protocol and calls would get their own folder here. |
| `packages/*` | Shared TypeScript packages: `matrix-adapter`, `bridge-adapter`, `state`, `i18n`, `ui`. |
| `docs/` | Architecture, Matrix, state, i18n, conventions and the quality gate. |
| `tools/boundaries/` | Tests for the module-boundary rules. |

The SDK has no browser build. The mobile app can reach the mesh through the bridge over `ws://127.0.0.1:8765`. This is opt-in (see [Mesh chat in the app](#mesh-chat-in-the-app)):

```
apps/mobile (web) <-- JSON frames over WebSocket --> apps/bridge <-- Python bindings --> Offline Protocol mesh
```

## Install

You need Node.js (version in `.nvmrc`) and Python 3.12. Run this at the repo root. It installs every npm workspace and the bridge's Python dependencies:

```bash
npm install
pip install -r apps/bridge/requirements.txt
```

## Run the apps

**Bridge.** It needs no hardware in `--fake` mode. The fake mesh echoes your messages back.

```bash
cd apps && python -m bridge --fake
```

**Mobile and web (Expo).** This copies the crypto `.wasm` into `public/` and starts the Expo dev server. Press `w` for the browser:

```bash
cd apps/mobile && npm start
```

On iOS and Android the encrypted chat uses a native library, so Expo Go cannot run it. You need a development build:

```bash
cd apps/mobile && npx expo prebuild --clean
npm run android        # expo run:android
npm run ios            # expo start --dev-client, after a dev client is installed
```

In Expo Go and on a device without the native library, the app falls back to a demo chat and shows a notice. The Android build has no x86_64 library, so an x86_64 emulator gets the demo chat too.

The same targets work through Nx from the repo root, for example `npx nx run mobile:start`.

**EAS builds.** Profiles for Android and iOS are in `apps/mobile/eas.json`. iOS device builds need an Apple Developer account. See [docs/eas.md](docs/eas.md).

**Web export.** The web app is a static export of `apps/mobile`. It has no server code. The commands run from the repo root:

```bash
npx nx run mobile:build-web   # export to apps/mobile/dist, then scripts/check-export.mjs
npx nx run mobile:serve-web   # build, then serve dist/ on http://localhost:8082
```

`mobile:export-web` is the same build. The check fails if `android/` or `ios/` is in the export, or if the crypto `.wasm` is missing. Details are in [docs/web.md](docs/web.md).

**Desktop.** `npx nx run desktop:build` builds the web export and wraps it with Tauri. Setup, the security model and the checks are in [apps/desktop/README.md](apps/desktop/README.md).

**Config.** Set these as `EXPO_PUBLIC_*` variables before you start Expo. Details are in [docs/matrix.md](docs/matrix.md).

| Variable | Meaning |
|---|---|
| `EXPO_PUBLIC_MATRIX_SERVER` | Default homeserver. Falls back to `matrix.org`. |
| `EXPO_PUBLIC_OAUTH_CLIENT_URI` | Public page of this client. OAuth sign-in needs it. |
| `EXPO_PUBLIC_BRIDGE_URL` | WebSocket address of the bridge. Turns on mesh chat on web and desktop. Optional. |
| `EXPO_PUBLIC_PROVISION_URL`, `EXPO_PUBLIC_PROVISION_SERVER`, `EXPO_PUBLIC_PROVISION_TOKEN` | Phone-number provisioning through the bridge. Optional. |

## Test and check

Run the quality gate. It is the single check every change must pass. CI runs it too. The rules are in [docs/CONVENTIONS.md](docs/CONVENTIONS.md).

```bash
python scripts/quality_gate.py
```

Other commands:

- `npm run check` runs lint, typecheck and tests on every Nx project that has those targets.
- Desktop is not in the gate. `.github/workflows/desktop.yml` runs `nx run desktop:check`, `nx run desktop:test:rust` and a debug Tauri build on pull requests.
- Bridge tests: `python -m pytest apps/bridge/tests -c apps/bridge/pytest.ini --rootdir=.`

## Use the real mesh

`python -m bridge` without `--fake` uses the SDK's Python bindings through `apps/bridge/manager.py`. The SDK has prebuilt wheels for macOS arm64 (macOS 14 or newer), Linux x86_64 and aarch64 (glibc 2.34 or newer) and Windows x86_64, on Python 3.10 or newer. Install the pinned version (0.35.1):

```bash
pip install -r apps/bridge/requirements-mesh.txt
cd apps && python -m bridge --ble --user-id <your-id>
```

The real mesh needs a transport. Pass `--ble`, or `--relay ws://host:port`, or both. Other hosts (Intel macOS, Alpine, old glibc) have no wheel, and you must build the SDK from source. The SDK's own README lists the steps. It needs uniffi 0.32.2.

Bridge flags:

| Flag | Meaning |
|---|---|
| `--fake` | Loopback mesh. No SDK and no radio. |
| `--user-id` | Your peer id (the SDK `profile`). It never goes on the wire. |
| `--app-label` (alias `--app-id`) | Cleartext routing label. Default `offline-web`. |
| `--ble`, `--relay WS_URL` | Enable the BLE transport, or an Internet relay. |
| `--pending-ttl-ms` | How long a message waits for an unreachable peer. Default 24 h, the SDK default. |
| `--no-require-encryption` | Allow plaintext. For loopback demos only. |
| `--state-root`, `--port` | Where state is kept (default `.bridge-state`), and the WebSocket port (default 8765). |

The bridge listens on `127.0.0.1` only. The frame `identity` carries your `off1…` address. A recipient that is not an `off1…` address gets the error code `invalid_recipient` (not in `--fake` mode).

**Not verified:** the `SdkMesh` adapter has been exercised only through a fake mesh and unit tests on the event translation. It has not run against the real bindings or live peers.

### Mesh chat in the app

Set `EXPO_PUBLIC_BRIDGE_URL` (for example `ws://127.0.0.1:8765`) before you start or export the web app. The web adapter then uses `packages/bridge-adapter` instead of Matrix. History is kept in memory and is gone after a reload. An `invalid_recipient` error names no message, so the adapter marks the oldest sent message to a non-`off1…` address as failed.

**Origins:** the bridge accepts WebSocket connections from `localhost` and `127.0.0.1` on ports 8081 (Expo dev) and 8082 (static web build), and from the Tauri window (`tauri://localhost`, `http(s)://tauri.localhost`). Add more with `--allow-origin ORIGIN` (repeatable). Nothing has connected from a real browser or the desktop window yet.

## Matrix account provisioning

This is for a homeserver you run yourself. It cannot work on matrix.org, which closes registration (see [docs/matrix.md](docs/matrix.md#why-the-app-has-no-registration)). The mobile onboarding asks the bridge to create a Matrix account for a phone number. The bridge registers the account on your homeserver with a registration token. It returns a password derived from the phone number (HMAC), so it stores no passwords. The file `.bridge-state/phones.json` maps phone numbers to Matrix IDs.

```bash
export PROVISION_TOKEN=<shared with the app>  PROVISION_SECRET=<long random>  MATRIX_REGISTRATION_TOKEN=<from the homeserver>
cd apps && python -m bridge --fake --matrix-homeserver http://localhost:6167 \
  --matrix-public-url http://<your-lan-ip>:6167 --provision-host 0.0.0.0
```

Without a homeserver, `--fake-matrix` uses an in-memory registrar. Then you only need `PROVISION_TOKEN` and `PROVISION_SECRET`. Set `--matrix-public-url` to an address the phone can reach too, or login will fail.

Registration assumes the homeserver's only UIA stage is `m.login.registration_token`. This is true for continuwuity.

**Not for production:** the password travels as plain HTTP on the LAN. The app's `PROVISION_TOKEN` is embedded in its bundle. Anyone with `PROVISION_SECRET` can compute every account's password. Phone numbers are not verified. **Anyone with the app (which carries the token) and your phone number can sign in as you.** Rotating `PROVISION_SECRET` breaks login for every existing account.

## Behaviour worth knowing

- **Delivery states:** pending (queued), sent (handed to the transport), delivered or failed (reported by the mesh). "Sent" has no acknowledgement. On Matrix, "delivered" means read by someone. See [docs/matrix.md](docs/matrix.md#delivery-status) and [docs/state.md](docs/state.md#offline-sends).
- **Offline sends:** the query cache is in memory. A message still `pending` when the app closes is lost. The old web app kept messages in `localStorage` and the dev mock in MSW. Both were removed with `apps/web`.
- **Security:** the bridge binds to loopback only. It rejects WebSocket connections whose Origin is not on its allow-list (see above).

## Known gaps

- Nothing has run on an iOS or Android device. Native code is covered by unit tests with fakes and by type checks.
- The live test against matrix.org has not run. It needs two test accounts, and password login may be refused. See [docs/matrix.md](docs/matrix.md#run-the-live-tests).
- Interactive device verification, typing indicators and rate-limit retry are not built.
- Phases 3 (web) and 4 (desktop) are built and unit-tested. `tauri dev` opens. Nobody has opened the web export against matrix.org, built a Tauri bundle, signed in through the desktop OAuth flow or started a second instance.
- Desktop runs with `freezePrototype` off, because `matrix-widget-api` assigns `toString` on a plain object. See [apps/desktop/README.md](apps/desktop/README.md). See [docs/web.md](docs/web.md) and [apps/desktop/README.md](apps/desktop/README.md).
- On web, the session and crypto store are in memory. A reload is a new device, and only the recovery key restores history.
- The recovery key is shown once and kept in memory. If you leave the screen before you confirm, it is lost.
- `@unomed/react-native-matrix-sdk` is still a `devDependency` of `matrix-adapter`.
- Composer drafts in the shared UI are not restored after the app restarts. The language picker is a row of buttons.

## More documentation

- [docs/architecture.md](docs/architecture.md): monorepo map, diagrams, dependency rules, ports, provider tree, how to add a domain, phases.
- [docs/matrix.md](docs/matrix.md): the matrix.org decision, sign-in, encryption limits, delivery status and the live tests.
- [docs/state.md](docs/state.md): hooks, the one query cache keyed by account, offline sends.
- [docs/i18n.md](docs/i18n.md): add a string or a locale, and the parity rules.
- [docs/CONVENTIONS.md](docs/CONVENTIONS.md): quality gate rules and ubiquitous language.
- [docs/quality-gate.md](docs/quality-gate.md): every gate check, the CI workflow and how to require it on GitHub.
- [docs/mobile-architecture.md](docs/mobile-architecture.md): layers inside the mobile app.
- [docs/web.md](docs/web.md): the static web export.
- [docs/eas.md](docs/eas.md): EAS build and submit profiles.
- Each app has a short README: [apps/mobile](apps/mobile/README.md), [apps/desktop](apps/desktop/README.md).
