# Web app

The web app is a static Expo export of `apps/mobile`. The old Rsbuild app (`apps/web`) is gone. The Tauri desktop app loads the same export.

## Build and serve

Run these from the repo root:

| Command | What it does |
|---|---|
| `npx nx run mobile:export-web` | Copies the crypto `.wasm`, runs `expo export -p web`, then `scripts/check-export.mjs dist`. |
| `npx nx run mobile:build-web` | Same build. The Tauri build calls this name. |
| `npx nx run mobile:serve-web` | Builds, then serves `apps/mobile/dist` on <http://localhost:8082>. |

`app.json` sets `web.output` to `static`. The result is plain files, so any static host can serve it.

`check-export.mjs` fails the build when `android/` or `ios/` is in the export, or when `matrix-crypto/*.wasm` is missing.

## Where the app lives

- `AppFrame` (`src/components/app-frame.web.tsx`) keeps one column, at most 720 px wide. There is no two-pane layout for wide windows.
- The wasm URL comes from `assetUrl()`. It prefixes `EXPO_BASE_URL`, which Expo sets from `experiments.baseUrl`. That keeps the path valid under a sub-path.
- Only the root path `/` has been checked. A sub-path deployment has not been tried.

## Adapters and state

- Web uses `create-messaging.web.ts`: the Matrix JS adapter. There is no demo adapter on web.
- The session and crypto store are in memory. A reload is a new device. See [matrix.md](matrix.md#where-the-session-and-keys-live).
- Set `EXPO_PUBLIC_BRIDGE_URL` to use `packages/bridge-adapter` for mesh chat instead. The bridge allows the web origins on ports 8081 and 8082. See [architecture.md](architecture.md#the-mesh-bridge).

## What the move dropped

- Messages and peers in `localStorage`. History is now in memory.
- `npm run dev:mock`, the MSW emulation of the bridge.
- The Rsbuild, MUI and Redux code. The shared `packages/*` replace it.

## Not verified

Unit tests and the export check pass. Nobody has loaded the export in a browser and signed in to matrix.org. The `ui` package's `.web.tsx` components have not been looked at in a browser either.
