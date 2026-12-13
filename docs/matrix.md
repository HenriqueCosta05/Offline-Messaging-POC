# Matrix

The app signs in to a Matrix homeserver and chats with end-to-end encryption on iOS, Android and web. This page records the decisions, their limits and how to test against a real server. For the code layout see [architecture.md](architecture.md).

The spec facts are in `.agents/skills/matrix-spec/`. Check a claim against <https://spec.matrix.org/v1.19/> before you build on it.

## The matrix.org decision

The demo server is the public **matrix.org**. We did not run our own homeserver for this phase.

On 2026-12-12 we probed it:

| Probe | Result |
|---|---|
| `GET /_matrix/client/v3/login` | Offers `m.login.password`, `m.login.sso` (marked `oauth_aware_preferred`) and `m.login.token`. |
| `GET /_matrix/client/v1/auth_metadata` | OAuth server metadata. The issuer is `https://account.matrix.org`. |
| `POST /_matrix/client/v3/register` | `M_FORBIDDEN`: "Only m.login.application_service registrations are allowed". |

**These results can change.** matrix.org is not ours. It may close password login, change its OAuth rules or rate-limit the app. Re-run the probes before you rely on them. The app reads the server's answers at run time and shows only what the server offers, so a change in the list needs no code change. A change in how a method behaves can.

The homeserver comes from config, not from code. `EXPO_PUBLIC_MATRIX_SERVER` sets the default (`matrix.org` if unset), and the person can type another server on the server screen. The app reads `/.well-known/matrix/client`, so `matrix.org` resolves to `https://matrix-client.matrix.org`. A self-hosted server works the same way. Plain `http` is accepted for `localhost`, `*.local` and private addresses only.

## Sign-in

| Method | When it is shown | Notes |
|---|---|---|
| OAuth (authorization code with PKCE) | The server has `auth_metadata` with `S256` and the code grant, and `EXPO_PUBLIC_OAUTH_CLIENT_URI` is set. | The preferred path. Opens the system browser. |
| Password | The server offers `m.login.password`. | A temporary fallback. The screen says so when OAuth is also on offer. |
| Phone number | Provisioning is configured (`EXPO_PUBLIC_PROVISION_URL` and `EXPO_PUBLIC_PROVISION_SERVER`). | The bridge-based flow in the README. Not for matrix.org. |

OAuth caveats:

- It needs `EXPO_PUBLIC_OAUTH_CLIENT_URI`. This is the client's public page, sent when the app registers itself with the server. Without it, OAuth is off.
- The redirect is a private-use scheme made of the reverse-DNS of the client URI host, plus `:/oauth2-callback` (Matrix spec v1.19, "Native clients"). With the placeholder client URI `https://poc.offlineprotocol.com` it is `com.offlineprotocol.poc:/oauth2-callback`. The client URI comes from `apps/mobile/src/adapters/oauth/oauth-client.json`, and Expo and Tauri both read it, so there is one place to change it. **The domain is a placeholder. Replace it with one you own before you ship.** The server may still reject the scheme. We have not tried it on a real device, and the desktop flow has not run against a real server.
- If OAuth fails, password login is the way in. If password login is also refused, the app cannot sign in to matrix.org.

## Why the app has no registration

The server rejects registration from any client that is not an application service. So the app can never create a matrix.org account. This is on purpose on their side, and we do not work around it.

When the server has OAuth, the sign-in screen shows **Create account**. It opens the issuer (`https://account.matrix.org`) in the system browser. The person makes the account there and comes back to sign in.

## End-to-end encryption

Both adapters use the Rust crypto of the Matrix project: `matrix-js-sdk` on web, `matrix-rust-sdk` on iOS and Android. The web crypto runs as WebAssembly, served from `matrix-crypto/` under the app base URL (`assetUrl()` and `EXPO_BASE_URL`).

What you get:

- Encrypted rooms are read and written in the clear only on the device.
- A message that cannot be decrypted yet shows as "undecryptable" and updates when the keys arrive.
- A key backup, restored with a recovery key.

What you do not get:

- **No interactive verification.** The app cannot verify a device with emoji or a QR code. The thread shows an "unverified" badge until the SDK reports the device as verified.
- **No rate-limit retry.** The app does not wait and retry when the server rate-limits a request.
- **No typing indicators.**

### Where the session and keys live

| Target | Session (tokens) | Crypto keys |
|---|---|---|
| iOS, Android | `expo-secure-store` (Keychain, Keystore) | The matrix-rust-sdk store on the device. Survives restarts. |
| Web | Memory only | Memory only |

On web, a reload signs you out and the next sign-in is a **new device** with no keys. The recovery key is the only way to read earlier history. We chose memory because a browser has no store we can defend for tokens and keys. Each sign-in also leaves a device on the account, so test accounts collect devices over time.

On native, the app asks for sliding sync and needs a development build. It does not run in Expo Go, and it needs `npx expo prebuild --clean` after the native dependencies change. There is no x86_64 Android build of the native library. On an x86_64 emulator the app shows a notice and falls back to the demo chat.

On web, the adapter uses classic `/sync`. Sliding sync (MSC4186) is not in spec v1.19.

### The recovery key

- The key is a `Secret`. It is created when the person turns on backup, and it is shown once.
- It is kept in memory only, never in the query cache, a log or storage.
- If the person leaves the screen before they confirm they saved it, the key is lost. It cannot be shown again.
- Copying it uses the clipboard and clears it after 60 seconds. That clearing is best effort. Another app can read the clipboard in that time, and the clear skips if the clipboard changed.
- To read history on a new device, the person pastes the key on the security screen.

## Delivery status

Matrix has no delivery receipt in spec v1.19. It has read receipts (`m.read`) only. So the adapter maps like this:

| Status | When |
|---|---|
| `pending` | The message is local. It waits for the connection or for the server. |
| `sent` | The server accepted it. |
| `delivered` | Another member's read receipt covers it, or it is a message from someone else. |
| `failed` | The send was refused or errored. |

`delivered` therefore means **read by someone**, not "arrived on a device". Never describe it as device delivery in the UI or in docs. The domain has no `read` status. Adding one is a product decision that is still open. Until then the UI shows `✓✓` for `delivered`, so on Matrix it means read.

The mesh has real delivery acknowledgements. The two meanings share one status in the domain today.

## Run the live tests

The live test is opt-in. It is not part of the quality gate and not part of `npm run check`.

You need two test accounts on the server. Make them in a browser (see "Why the app has no registration"). Use throwaway accounts, not yours.

```bash
export MATRIX_TEST_USER_A='username_a:password_a'
export MATRIX_TEST_USER_B='username_b:password_b'
npx nx run matrix-adapter:test:live
```

- The format is `username:password`. The password may contain colons.
- `MATRIX_TEST_SERVER` overrides the server. The default is `https://matrix-client.matrix.org`.
- With the variables unset, the test is skipped.
- It signs both accounts in with a password, creates an encrypted direct room, sends one message from A and checks that B reads it. Then it signs both out.
- Do not put the values in a file in the repo, and keep them out of your shell history. `read -s MATRIX_TEST_USER_A` is one way.

**Status:** this test has not been run against matrix.org. If matrix.org refuses password login, it fails at sign-in. That is a real finding about the server, not a bug in the test.

## Privacy on a public homeserver

matrix.org is run by a third party. Even with encryption on, the server sees:

- who the accounts are, their display names and their IP addresses,
- which rooms exist and who is in them,
- when messages are sent, and how large they are,
- the devices on the account.

Encryption protects message content only in rooms where it is turned on. It does not hide this metadata. Do not use real contacts or real conversations in the demo. Self-host a homeserver if the metadata matters.

## Known gaps

- Nothing here ran on a device. Native code is covered by unit tests with fakes and by type checks.
- The live test did not run against matrix.org.
- Interactive verification, typing indicators and rate-limit retry are not built.
- `@unomed/react-native-matrix-sdk` is still a `devDependency` of `matrix-adapter`, and `mobile` lists it as a dependency that knip ignores. See [quality-gate.md](quality-gate.md#known-gaps).
- The web crypto `.wasm` is served from a root-relative path. It breaks under a sub-path. This matters for Phase 4.
