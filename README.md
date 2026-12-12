# Offline Protocol messaging PoC

A proof of concept for messaging that works without the internet. Devices talk over the Offline Protocol mesh (Bluetooth LE and Wi-Fi Direct). Accounts and chat rooms use Matrix.

The repository is an Nx monorepo. For the full map and the dependency rules, read [docs/architecture.md](docs/architecture.md).

| Path | What it is |
|---|---|
| `apps/mobile/` | Expo / React Native app. Uses `@offline-protocol/mesh-sdk` directly. |
| `apps/web/` | React 19 single-page app (Rsbuild, MUI, Redux Toolkit, react-i18next, MSW). |
| `apps/bridge/` | Python WebSocket service that hosts the SDK for the browser. |
| `packages/*` | Shared TypeScript packages: `messaging-domain`, `matrix-adapter`, `state`, `i18n`, `ui`. |
| `tools/boundaries/` | Tests for the module-boundary rules. |

The SDK has no browser build, so the web app talks to the bridge over `ws://127.0.0.1:8765`:

```
browser (apps/web) <-- JSON frames over WebSocket --> apps/bridge <-- Python bindings --> Offline Protocol mesh
```

## Install

You need Node.js and Python 3. Run this at the repo root. It installs every npm workspace:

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

**Mobile.** This starts the Expo dev server:

```bash
cd apps/mobile && npm start
```

The same targets work through Nx from the repo root, for example `npx nx run mobile:start`.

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

`python -m bridge` without `--fake` uses the SDK's desktop Python bindings through `apps/bridge/manager.py`. They have no prebuilt wheel, so build them from source:

1. Install Rust (<https://rustup.rs>), then run `cargo install uniffi --version 0.30.0 --features cli --locked`.
2. Clone <https://github.com/Offline-Protocol/offline-protocol-sdk>, then run `cd bindings/python && bash scripts/build-desktop.sh && pip install -e .`.
3. From `apps/`, run `python -m bridge --user-id <your-id>`.

**Not verified:** the `SdkMesh` adapter has only been exercised through a fake mesh. Its event translation follows the SDK README. It may need changes against the real bindings and live peers.

## Matrix account provisioning

The mobile onboarding asks the bridge to create a Matrix account for a phone number. The bridge registers the account on your homeserver with a registration token. It returns a password derived from the phone number (HMAC), so it stores no passwords. The file `.bridge-state/phones.json` maps phone numbers to Matrix IDs.

```bash
export PROVISION_TOKEN=<shared with the app>  PROVISION_SECRET=<long random>  MATRIX_REGISTRATION_TOKEN=<from the homeserver>
cd apps && python -m bridge --fake --matrix-homeserver http://localhost:6167 \
  --matrix-public-url http://<your-lan-ip>:6167 --provision-host 0.0.0.0
```

Without a homeserver, `--fake-matrix` uses an in-memory registrar. Then you only need `PROVISION_TOKEN` and `PROVISION_SECRET`. Set `--matrix-public-url` to an address the phone can reach too, or login will fail.

Registration assumes the homeserver's only UIA stage is `m.login.registration_token`. This is true for continuwuity.

**Not for production:** the password travels as plain HTTP on the LAN. The app's `PROVISION_TOKEN` is embedded in its bundle. Anyone with `PROVISION_SECRET` can compute every account's password. Phone numbers are not verified. **Anyone with the app (which carries the token) and your phone number can sign in as you.** Rotating `PROVISION_SECRET` breaks login for every existing account.

## Behaviour worth knowing

- **Offline-first:** messages and peers persist in `localStorage`. If you send while the bridge is down, the message is queued as pending. It is sent in order when the bridge reconnects.
- **Delivery states:** pending (queued), sent (handed to the bridge), delivered or failed (reported by the mesh). "Sent" has no acknowledgement. A message handed to a bridge that dies right after stays "sent".
- **Security:** the bridge binds to loopback only. It rejects WebSocket connections whose Origin is not `http://localhost:5173` or `http://127.0.0.1:5173`.
- **Config:** `PUBLIC_BRIDGE_URL` overrides the WebSocket address.

## More documentation

- [docs/architecture.md](docs/architecture.md): monorepo map, dependency rules, planned phases.
- [docs/CONVENTIONS.md](docs/CONVENTIONS.md): quality gate rules and ubiquitous language.
- [docs/quality-gate.md](docs/quality-gate.md): every gate check, the CI workflow and how to require it on GitHub.
- [docs/mobile-architecture.md](docs/mobile-architecture.md): layers inside the mobile app.
- `docs/superpowers/`: historical specs and plans, written in Portuguese before the Nx move.
