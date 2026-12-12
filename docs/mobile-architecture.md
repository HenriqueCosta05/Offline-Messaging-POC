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

Since the Nx move, the domain, ports, application services and Matrix adapters live in `packages/messaging-domain` and `packages/matrix-adapter`. The mobile app keeps its own `adapters/`, `state/`, `app/`, `components/`, `constants/` and `lib/` folders. See [architecture.md](architecture.md) for the current map.
