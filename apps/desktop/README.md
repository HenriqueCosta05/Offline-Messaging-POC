# apps/desktop

Tauri v2 shell around the static web build of `apps/mobile` (`frontendDist` = `apps/mobile/dist`). No JS dependencies: the CLI is pinned in `project.json`.

| Target | What it does |
| --- | --- |
| `nx run desktop:dev` | `tauri dev` against the Expo web dev server (`http://localhost:8081`, started by `beforeDevCommand`) |
| `nx run desktop:build` | `nx run mobile:build-web`, then `tauri build` |
| `nx run desktop:check` | `cargo check --all-targets` (needs the GTK/WebKit dev libs, see below) |
| `nx run desktop:test:rust` | `cargo test` (URL allow-list and OAuth redirect filter) |

## Security model

- Capabilities: `core:default` only, for the `main` window. No shell, fs, opener or deep-link permissions reach the webview.
- CSP (production): `script-src 'self' 'wasm-unsafe-eval'` (matrix-js-sdk crypto WASM), `connect-src 'self' ipc: https: ws://127.0.0.1:*`, `object-src/frame-src 'none'`. `https:` is open because the homeserver is user-configured; `ws://127.0.0.1` is the bridge. `style-src 'unsafe-inline'` is needed by react-native-web. `devCsp` also allows the Expo dev server and `unsafe-eval`.
- `freezePrototype` is off. `matrix-widget-api` (a matrix-js-sdk dependency) assigns `toString` on a plain object, which throws once `Object.prototype` is frozen. The CSP is the defence against injected script.
- Links: the webview calls `invoke("open_external", { url })`. Rust only opens `https://account.matrix.org/...` (no port, no userinfo) through the opener plugin.
- OAuth redirect: private-use scheme `com.offlineprotocol.poc:/oauth2-callback` (Matrix spec v1.19, "Native clients": the scheme must be the reverse-DNS of the client URI host, so a bare `offlineprotocolpoc` is invalid). The single-instance plugin forwards the deep link to the running window, which receives the `oauth-redirect` event (payload: the URL string). Cold-start redirects are not replayed. The scheme comes from one config, `apps/mobile/src/adapters/oauth/oauth-client.json` (`clientUri`). Expo reads it through `app.config.js`. The Rust side repeats it in `OAUTH_SCHEME` (`src-tauri/src/redirect.rs`) and in `identifier` and `plugins.deep-link` (`tauri.conf.json`), and the test `redirect-scheme.test.ts` in `apps/mobile` fails when they drift. `poc.offlineprotocol.com` is a placeholder. Replace it with a domain you own, then update the Rust side to match.
- On Linux the deep-link handler is registered at runtime (`register_all`): it writes a `.desktop` file and a `mimeapps.list` entry. Installed bundles register it through the generated `.desktop`.

## Dev notes: no sudo (Debian/Ubuntu)

`src-tauri/scripts/user-sysroot.sh setup` downloads the `-dev` and runtime debs (`apt-get download`, no root) into `~/.local/tauri-sysroot` and extracts them with `dpkg -x`. Then, per shell:

```sh
export PATH="$HOME/.cargo/bin:$PATH"
source apps/desktop/src-tauri/scripts/user-sysroot.sh env   # PKG_CONFIG_PATH, PKG_CONFIG_SYSROOT_DIR, RUSTFLAGS -L, LD_LIBRARY_PATH
nx run desktop:check
```

With sudo, install `libwebkit2gtk-4.1-dev libsoup-3.0-dev libgtk-3-dev librsvg2-dev libssl-dev libxdo-dev` instead (see `.github/workflows/desktop.yml`). `src-tauri/target/` and `src-tauri/gen/` are git-ignored.

## Not verified

Run so far: `desktop:check`, `desktop:test:rust` and the drift test. Not run: `tauri dev`, a bundle build, a real OAuth sign-in, and a second launch that should hit the single-instance plugin. The desktop app is not in `scripts/quality_gate.py`. CI runs `.github/workflows/desktop.yml` instead.

The web export's mesh mode (`EXPO_PUBLIC_BRIDGE_URL`) is allowed by the bridge (`tauri://localhost` is in its origin list) but has not been tried from the desktop window.
