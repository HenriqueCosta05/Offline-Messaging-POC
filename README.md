# Offline Protocol messaging PoC

A proof of concept for messaging that works without the internet. Devices talk over the Offline Protocol mesh (Bluetooth LE and Wi-Fi Direct). Accounts and encrypted chats use Matrix.

**Status:** the code is unit-tested, but nothing has run on a real iOS or Android device, and the app has not signed in to matrix.org. See [Known gaps](#known-gaps).

The repository is an Nx monorepo. For the full map and the dependency rules, read [docs/architecture.md](docs/architecture.md).

| Path | What it is |
|---|---|
| `apps/mobile/` | Expo app for iOS, Android and web. Signs in to Matrix and chats with end-to-end encryption. |
| `apps/web/` | React 19 single-page app (Rsbuild, MUI, Redux Toolkit, react-i18next, MSW). |
| `apps/bridge/` | Python WebSocket service that hosts the SDK for the browser. |
| `packages/*` | Shared TypeScript packages: `messaging-domain`, `matrix-adapter`, `state`, `i18n`, `ui`. |
| `docs/` | Architecture, Matrix, state, i18n, conventions and the quality gate. |
| `tools/boundaries/` | Tests for the module-boundary rules. |

The SDK has no browser build, so the web app talks to the bridge over `ws://127.0.0.1:8765`:

```
browser (apps/web) <-- JSON frames over WebSocket --> apps/bridge <-- Python bindings --> Offline Protocol mesh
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

**Web.** Start the bridge first, then run this in a second terminal. It serves <http://localhost:5173>.

```bash
cd apps/web && npm run dev
```

You can also skip Python. `npm run dev:mock` emulates the bridge in the browser with MSW:

```bash
cd apps/web && npm run dev:mock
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

The same targets work through Nx from the repo root, for example `npx nx run mobile:start`. `npx nx run mobile:export-web` builds the web export.

**Config.** Set these as `EXPO_PUBLIC_*` variables before you start Expo. Details are in [docs/matrix.md](docs/matrix.md).

| Variable | Meaning |
|---|---|
| `EXPO_PUBLIC_MATRIX_SERVER` | Default homeserver. Falls back to `matrix.org`. |
| `EXPO_PUBLIC_OAUTH_CLIENT_URI` | Public page of this client. OAuth sign-in needs it. |
| `EXPO_PUBLIC_PROVISION_URL`, `EXPO_PUBLIC_PROVISION_SERVER`, `EXPO_PUBLIC_PROVISION_TOKEN` | Phone-number provisioning through the bridge. Optional. |

## Test and check

Run the quality gate. It is the single check every change must pass. CI runs it too. The rules are in [docs/CONVENTIONS.md](docs/CONVENTIONS.md).

```bash
python scripts/quality_gate.py
```

Other commands:

- `npm run check` runs lint, typecheck and tests on every Nx project that has those targets.
- Web: `npm test`, `npm run typecheck` and `npm run build`, run inside `apps/web`.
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

The bridge listens on `127.0.0.1` only. The browser frame `identity` carries your `off1…` address. A recipient that is not an `off1…` address gets the error code `invalid_recipient` (not in `--fake` mode).

**Not verified:** the `SdkMesh` adapter has been exercised only through a fake mesh and unit tests on the event translation. It has not run against the real bindings or live peers.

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

- **Offline-first (web app):** messages and peers persist in `localStorage`. If you send while the bridge is down, the message is queued as pending. It is sent in order when the bridge reconnects.
- **Delivery states:** pending (queued), sent (handed to the bridge), delivered or failed (reported by the mesh). "Sent" has no acknowledgement. A message handed to a bridge that dies right after stays "sent". On Matrix, "delivered" means read by someone. See [docs/matrix.md](docs/matrix.md#delivery-status).
- **Security:** the bridge binds to loopback only. It rejects WebSocket connections whose Origin is not `http://localhost:5173` or `http://127.0.0.1:5173`.
- **Config:** `PUBLIC_BRIDGE_URL` overrides the WebSocket address.

## Known gaps

- Nothing has run on an iOS or Android device. Native code is covered by unit tests with fakes and by type checks.
- The live test against matrix.org has not run. It needs two test accounts, and password login may be refused. See [docs/matrix.md](docs/matrix.md#run-the-live-tests).
- Interactive device verification, typing indicators and rate-limit retry are not built.
- On web, the session and crypto store are in memory. A reload is a new device, and only the recovery key restores history.
- The recovery key is shown once and kept in memory. If you leave the screen before you confirm, it is lost.
- `@unomed/react-native-matrix-sdk` is still a `devDependency` of `matrix-adapter`.
- Composer drafts in the shared UI are not restored after the app restarts. The language picker is a row of buttons.

## More documentation

- [docs/architecture.md](docs/architecture.md): monorepo map, dependency rules, ports, provider tree, phases.
- [docs/matrix.md](docs/matrix.md): the matrix.org decision, sign-in, encryption limits, delivery status and the live tests.
- [docs/state.md](docs/state.md): hooks, the one query cache keyed by account, offline sends.
- [docs/i18n.md](docs/i18n.md): add a string or a locale, and the parity rules.
- [docs/CONVENTIONS.md](docs/CONVENTIONS.md): quality gate rules and ubiquitous language.
- [docs/quality-gate.md](docs/quality-gate.md): every gate check, the CI workflow and how to require it on GitHub.
- [docs/mobile-architecture.md](docs/mobile-architecture.md): layers inside the mobile app.
- Each app has a short README: [apps/mobile](apps/mobile/README.md).
- `docs/superpowers/`: historical specs and plans, written in Portuguese before the Nx move.
