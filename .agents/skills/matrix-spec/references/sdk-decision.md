# Matrix SDK decision

Retrieved 2026-12-12. Sources are linked per row. Anything not verified is marked UNVERIFIED.

## Status

Decided by the user on 2026-12-12: E2EE on every target, with two adapters behind one pair of ports. matrix-js-sdk 45.2.0 serves web and Tauri with classic `/sync`. `@unomed/react-native-matrix-sdk` serves iOS and Android with sliding sync. The text below is the evidence behind that. Nothing has run on a device yet.

## Recommendation

**Do not look for one SDK for all targets. Put a `MatrixPort` in `packages/messaging-domain` and write two adapters.**

- **Web (react-native-web) and Tauri webview: `matrix-js-sdk`.** It runs in a browser engine. WebAssembly exists there, so E2EE works.
- **Native iOS/Android (Hermes): keep `@unomed/react-native-matrix-sdk` (matrix-rust-sdk bindings).** It is the only candidate that gives E2EE on Hermes without WebAssembly.
- If the PoC drops E2EE on mobile, `matrix-js-sdk` can serve all three targets and the unomed adapter can go. Decide that first. It is the biggest lever.

Three strongest reasons:

1. `matrix-js-sdk` is maintained by Element for the Matrix.org Foundation, has Apache-2.0 license, ships TypeScript, and had a release on 2026-11-24 (v45.2.0) and an rc on 2026-12-08. Active.
2. `matrix-js-sdk` E2EE needs WebAssembly (`@matrix-org/matrix-sdk-crypto-wasm`). Browsers and Tauri webviews have it. Hermes does not (see risk).
3. The unomed package wraps matrix-rust-sdk, so it gets the maintained Rust crypto and sliding sync on native. But it is native only: no web, no Tauri.

Main risk: **E2EE on React Native.** `matrix-js-sdk` cannot run its crypto on Hermes. The unomed wrapper can, but it has a small maintainer base and a 253 MB npm package.

## Comparison

| | matrix-js-sdk | @unomed/react-native-matrix-sdk | matrix-rust-sdk (direct) |
|---|---|---|---|
| What it is | Pure JS/TS client | uniffi-bindgen-react-native TurboModule over matrix-rust-sdk | Rust crates. Swift and Kotlin bindings exist for Element X |
| Latest release | v45.2.0 on 2026-11-24, rc.1 on 2026-12-08 | 0.10.2 on 2026-09-30 | matrix-sdk 0.20.0 on 2026-11-25 |
| Last push | 2026-12-10 | 2026-09-30 | 2026-12-11 |
| License | Apache-2.0 | Apache-2.0 | Apache-2.0 |
| Stars / open issues | 2210 / 275 | 68 / 11 | 2378 / 349 |
| Maintainer | Element Creations Ltd. for the Matrix.org Foundation | `unomed-dev` org, 2 npm maintainers | Element Creations Ltd. for the Matrix.org Foundation |
| TypeScript types | Native TS | Generated from Rust via uniffi. See `src/index.ts` in its repo | none for RN |
| Size | npm unpacked 11.8 MB plus the crypto WASM (bundle size UNVERIFIED) | npm unpacked 253 MB (native libs for all ABIs) | n/a |
| React Native (Hermes) | Runs, E2EE does not (no WebAssembly) | Yes (native module) | No RN package from Element |
| Web / Tauri webview | Yes | No (native only) | Only the crypto crate ships to web, as WASM |
| E2EE | Rust crypto via WASM. Needs `initRustCrypto()` | Rust crypto, native | Yes |
| Sliding sync | `sliding-sync.ts` in repo, sets `useMsc4186: true` | From matrix-rust-sdk. UNVERIFIED which parts the wrapper exposes | Yes (`sliding_sync` module) |
| Expo 58 / RN 0.88 | Not applicable (pure JS) | UNVERIFIED. peerDependencies are `react: *`, `react-native: *` | n/a |

Sources:
- SDK list: https://matrix.org/ecosystem/sdks/ (matrix-js-sdk and matrix-rust-sdk are "Stable", Apache-2.0)
- js-sdk repo and releases: https://github.com/matrix-org/matrix-js-sdk and `gh api repos/matrix-org/matrix-js-sdk/releases`
- js-sdk crypto uses WASM: https://github.com/matrix-org/matrix-js-sdk#end-to-end-encryption (README lines about `matrix-rust-sdk-crypto-wasm` and `initRustCrypto()`)
- Hermes and WASM: https://github.com/matrix-org/matrix-js-sdk/issues/4150 ("no native wasm support detected" on Hermes, legacy Olm also needs WASM)
- Hermes polyfill bugs, both closed: https://github.com/matrix-org/matrix-js-sdk/issues/5308 and https://github.com/matrix-org/matrix-js-sdk/issues/5309 (closed 2026-05)
- Open RN support request: https://github.com/matrix-org/matrix-js-sdk/issues/657
- unomed repo, README, releases: https://github.com/unomed-dev/react-native-matrix-sdk (`gh api repos/unomed-dev/react-native-matrix-sdk/releases`), npm: https://www.npmjs.com/package/@unomed/react-native-matrix-sdk
- unomed depends on `uniffi-bindgen-react-native` `0.31.0-6`, a pre-release string (npm `dependencies`, retrieved 2026-12-12)
- matrix-rust-sdk: https://github.com/matrix-org/matrix-rust-sdk and https://docs.rs/matrix-sdk/
- Element and web: matrix-rust-sdk README says Element "has plans to introduce it to the web" (https://github.com/matrix-org/matrix-rust-sdk). Treat full-client WASM as not available. UNVERIFIED for 2026-12.

## The one thing that could kill each option

- **matrix-js-sdk:** no E2EE on Hermes. Without WebAssembly, `initRustCrypto()` cannot load. Check on our exact runtime with `typeof WebAssembly` in a dev build before relying on it. UNVERIFIED for RN 0.88 (the evidence is the 2024 issue #4150).
- **@unomed/react-native-matrix-sdk:** bus factor and freshness. 68 stars, two maintainers, last release 10 weeks before this check, and a 253 MB package. It also pins a pre-release of its binding generator. If it stalls, we are stuck on one matrix-rust-sdk version. It cannot run on web or Tauri at all.
- **matrix-rust-sdk direct:** there is no React Native package from Element, and no browser package for the full client. We would write and maintain our own bindings. Not worth it for a PoC.

## Other candidates checked from the Matrix.org list

| SDK | Verdict | Reason |
|---|---|---|
| Trixnity (Kotlin, Apache-2.0) | No | Kotlin multiplatform, not React Native. |
| Matrix Dart SDK (AGPL-3.0) | No | Dart, not React Native. AGPL. |
| matrix-nio, mautrix-python (Python) | Not for clients | Fit bridges and bots. Our Python bridge talks to the mesh SDK, not Matrix. |
| matrix-bot-sdk, Ruma, others | No | Bots or Rust-only. |

Source: https://matrix.org/ecosystem/sdks/

## What runs where

| Target | matrix-js-sdk | unomed (rust bindings) |
|---|---|---|
| iOS / Android (Hermes) | Yes, no E2EE (UNVERIFIED on RN 0.88) | Yes, with E2EE |
| Web (react-native-web) | Yes | No |
| Tauri webview | Yes | No |

## Homeserver notes

- Login and registration use stable endpoints. Registration tokens use UIA stage `m.login.registration_token` (spec `#token-authenticated-registration`). Whether each SDK drives that stage out of the box is UNVERIFIED. Test with continuwuity.
- Sliding sync: MSC4186 is merged as a proposal (2026-06-29) but not in spec v1.19. continuwuity has a v5 sync handler. Classic `/sync` is the stable path. Prefer classic `/sync` for the PoC unless list size forces sliding sync.
- Receipts: spec has read receipts only. See `pitfalls.md`.

## What would change this

- Hermes (RN 0.88) gains WebAssembly, or someone shows `initRustCrypto()` working on it: use `matrix-js-sdk` everywhere and delete the unomed adapter.
- PoC scope drops E2EE on mobile: same result.
- unomed ships nothing new for 6 months, or breaks on a new RN or Expo release: fork it or move native to a thin matrix-rust-sdk binding we own.
- Element ships an official RN or WASM full-client package: re-run this table.
- Sliding sync lands in a spec release and in continuwuity stable: switch both adapters to it.

## Disclosure

I did not run any SDK. This is evidence from repositories, npm metadata, issues and the spec. Run a spike (login, sync, send, receipt on iOS, Android, web, Tauri) before committing.
