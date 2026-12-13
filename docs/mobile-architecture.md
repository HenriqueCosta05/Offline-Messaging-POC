# Mobile architecture

The mobile app (`apps/mobile/`, Expo 58) keeps business rules apart from frameworks. ESLint enforces the direction of imports (see [Mobile layers](CONVENTIONS.md#mobile)). For the monorepo as a whole, see [architecture.md](architecture.md).

```
app/ (screens, composition) ──▶ state/ (React) ──▶ application/ ──▶ ports/ ──▶ domain/
                   └──────▶ adapters/ (Matrix SDK, expo-*, HTTP) ──▶ ports/
```

- `domain/`: plain TypeScript. No React and no Expo.
- `application/`: services with immutable state and a `subscribe` method. Tests use fakes of the ports.
- `adapters/`: real and demo implementations. The demo runs in Expo Go and on the web.
- `state/`: connects a service to React with `useSyncExternalStore`.
- `apps/mobile/src/app/_layout.tsx` is the only place that picks concrete adapters.

Since the Nx move, the domain, ports and application services live in `packages/messaging-domain`, and the Matrix adapters in `packages/matrix-adapter`. Query state is in `packages/state`, strings in `packages/i18n` and shared components in `packages/ui`. The mobile app keeps its own `adapters/`, `state/` (onboarding), `app/`, `components/` and `lib/` folders. See [architecture.md](architecture.md) for the current map.
