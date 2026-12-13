# Mobile app

The Expo app for iOS, Android and web. It signs in to a Matrix homeserver and chats with end-to-end encryption. Screens live in `src/app/` (Expo Router). Adapters, which are the only code that touches SDKs and OS services, live in `src/adapters/`.

```bash
npm start              # copies the crypto .wasm, then starts Expo. Press w for web.
npx expo prebuild --clean && npm run android   # native dev build
npm test               # vitest
npm run lint && npm run typecheck
```

Expo Go cannot run the encrypted chat on a device. It needs a development build. Without the native library the app shows the demo chat and a notice.

Web is a static export (`web.output` is `static`). Build it with `npx nx run mobile:export-web` and serve it with `npx nx run mobile:serve-web` on port 8082. See [Web](../../docs/web.md). The Tauri desktop app in `apps/desktop` loads the same export.

The adapter for each platform is picked by file extension (`create-messaging.native.ts`, `.web.ts`), never by `Platform.OS`. Configuration is through `EXPO_PUBLIC_*` variables.

Read these next:

- [Architecture](../../docs/architecture.md): packages, ports and the provider tree.
- [Matrix](../../docs/matrix.md): servers, sign-in, encryption and the live tests.
- [Web](../../docs/web.md) and [Desktop](../desktop/README.md).
- [EAS builds](../../docs/eas.md).
- [State](../../docs/state.md) and [i18n](../../docs/i18n.md).
- [Mobile layers](../../docs/mobile-architecture.md).
