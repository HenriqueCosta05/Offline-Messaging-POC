# EAS builds

`apps/mobile/eas.json` holds the build and submit profiles. Nothing has been built on EAS yet.

## Profiles

| Profile | Output | Use |
|---|---|---|
| `development` | Android APK, iOS simulator build | Dev client with the native Matrix library. Expo Go cannot run it. |
| `development-device` | Same, but iOS for real devices | Needs a paid Apple Developer account. |
| `preview` | Android APK, internal distribution | Share a build with testers. |
| `production` | Android AAB, store distribution | Play Store. Build number goes up on its own (`autoIncrement`). |

`appVersionSource` is `remote`, so EAS owns the version counter.

## First run

1. `npx eas-cli login`, then `cd apps/mobile && npx eas-cli init`. It writes the `projectId` into the app config.
2. `npx eas-cli build -p android --profile development`.
3. For iOS simulators: `npx eas-cli build -p ios --profile development`. No Apple account is needed.

## What is not set up

- iOS device and store builds. They need an Apple Developer account, a bundle identifier you own and credentials. Add an `ios` block under `submit.production` when you have them.
- Android submit needs a Google Play service account key. `submit.production.android.track` is `internal`.
- The Android native library has no x86_64 build. An x86_64 emulator runs the demo chat. Use an arm64 device or image.
- There are no Nx targets for EAS. Run the commands above from `apps/mobile`.
