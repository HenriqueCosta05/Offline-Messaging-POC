# Build, install, permissions, limits (v0.35.1)

Tag `v0.35.1`, retrieved 2026-12-12. Repo: https://github.com/Offline-Protocol/offline-protocol-sdk.

## Install

| Platform | Command | Source |
|---|---|---|
| React Native | `npm install @offline-protocol/mesh-sdk`, then `cd ios && pod install`. Android ships prebuilt libs. | `bindings/react-native/README.md` |
| Python | `pip install offline-protocol-sdk` (extras: `'offline-protocol-sdk[lan,http]'`) | `bindings/python/README.md` |
| Browser | `npm i @offline-protocol/web` | `bindings/web/README.md` |
| Rust | `cargo add offline-protocol` | `README.md` |

## Python wheels (this changes our docs)

`bindings/python/README.md` and `docs/python-distribution.md` list prebuilt wheels for Python 3.10+:

| Host | Tag |
|---|---|
| macOS arm64 | `macosx_14_0_arm64` (macOS 14+) |
| Linux x86_64 | `manylinux_2_34_x86_64` (glibc 2.34+) |
| Linux aarch64 | `manylinux_2_34_aarch64` |
| Windows x86_64 | `win_amd64` |

No wheel: Intel macOS, musl Linux (Alpine), glibc older than 2.34. There is no sdist, so pip finds nothing there. Build from source on those hosts.

Our repo comments (`apps/bridge/manager.py`, README) say "no prebuilt wheel". That was true for older versions. It is wrong for v0.35.1. See `bridge-mismatches.md`.

## Build from source

Prerequisites (`README.md`): Rust via rustup; `cargo install uniffi --version 0.32.2 --features cli --locked`; `cargo install uniffi-bindgen-java --version 0.5.2 --locked`; Android NDK (`ANDROID_NDK_HOME`) for Android; Xcode for iOS.

```
# Python desktop
git clone https://github.com/Offline-Protocol/offline-protocol-sdk
cd offline-protocol-sdk/bindings/python
bash scripts/build-desktop.sh
pip install -e .

# React Native native libs
cd bindings/react-native
npm run build:uniffi:all     # or :ios / :android

# Regenerate all bindings after a UDL change
./scripts/generate-bindings.sh   # one script, five languages, commit all together
```

Do not run these in our repo worktree. Use a scratch directory.

## React Native requirements

- RN >= 0.70, iOS >= 13, Android API >= 24 (`bindings/react-native/README.md`). The package's own dev dependency is RN `^0.88.0`. Compatibility with Expo 58 is UNVERIFIED. Run `npx --no-install mesh-sdk-doctor`.
- Expo Go is not supported. Use `expo-dev-client` or `npx expo run:ios|android`.
- New native module: needs a rebuilt native app after install.

## Permissions

Canonical guide: `docs/mobile-permissions.md`.

| Need | Permission |
|---|---|
| BLE, Android 12+ | `BLUETOOTH_SCAN`, `BLUETOOTH_CONNECT`, `BLUETOOTH_ADVERTISE` |
| BLE, Android 11 and lower | `ACCESS_FINE_LOCATION` (declare it yourself) |
| Wi-Fi Direct, Android 13+ | `NEARBY_WIFI_DEVICES` |
| Wi-Fi Direct, Android 12 and lower | `ACCESS_FINE_LOCATION` |
| LAN discovery, Android targeting API 37+ | `ACCESS_LOCAL_NETWORK` in your manifest plus a runtime grant |
| iOS BLE | `NSBluetoothAlwaysUsageDescription`, `UIBackgroundModes` |
| iOS LAN or peer stream | `NSLocalNetworkUsageDescription`, `NSBonjourServices` |
| Background mesh on Android | A foreground service (see `docs/mobile-permissions.md#android-foreground-service-background-mesh`) |

You still own the runtime prompts.

## Known limits

- Browser build is experimental and needs a secure context (`bindings/web/README.md`). Tauri is not documented (UNVERIFIED).
- Swift and Kotlin packages are previews with unstable APIs (`README.md`).
- BLE and Wi-Fi Direct do not work in simulators. Use a device.
- Python: no wheel for Intel macOS, musl, old glibc. Keyring backend must exist or MLS keys sit in plaintext or calls fail (`bindings/python/README.md`, Secure Storage).
- Python BLE peripheral role: macOS and Linux only.
- Licence: AGPL-3.0-only or commercial (`LICENSE`, `LICENSE-COMMERCIAL.md`). Export notes in `EXPORT.md`.
- Upgrades: `docs/UPGRADING.md`. The storage-split release is not safely downgradable.
