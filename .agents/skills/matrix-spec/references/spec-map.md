# Matrix spec map (v1.19)

Every URL below was fetched on 2026-12-12 and the `#anchor` was found in the page HTML. Base: `https://spec.matrix.org/v1.19`. Use the same version in all links. Check https://spec.matrix.org/latest for a newer release before you finish a proposal.

## Top level

| Topic | URL |
|---|---|
| Spec home, architecture, namespacing, versioning | `/` |
| Specification versions and endpoint versioning | `/#specification-versions`, `/#endpoint-versioning` |
| Namespacing (`m.*` vs `org.matrix.msc*` vs reverse-DNS) | `/#namespacing` |
| Spec change proposals (how MSCs become spec) | `/#spec-change-proposals` |
| Changelog index | `/changelog/` (latest: `/changelog/v1.19/`) |
| Proposals page (MSC process and status table) | `/proposals/` |
| Appendices (identifier grammar, hashing, signing) | `/appendices/` |
| Room versions | `/rooms/` (v1 to v12: `/rooms/v12/`) |
| Server-server API (only if we run or debug federation) | `/server-server-api/` |
| Application service API (bridges, bots) | `/application-service-api/` |
| Push gateway API | `/push-gateway-api/` |
| Olm and Megolm (E2EE primitives) | `/olm-megolm/`, `/olm-megolm/megolm/` |

## Client-server API (`/client-server-api/`)

Page: `https://spec.matrix.org/v1.19/client-server-api/`. Add the anchor.

| Topic | Anchor |
|---|---|
| Which spec versions and unstable flags a server supports | `#get_matrixclientversions` |
| Server discovery (`.well-known`) | `#server-discovery`, `#well-known-uris`, `#getwell-knownmatrixclient` |
| Server capabilities | `#get_matrixclientv3capabilities` |
| Client authentication, access tokens | `#client-authentication` |
| Login | `#login`, `#post_matrixclientv3login`, `#legacy-login` |
| Logout, whoami | `#post_matrixclientv3logout`, `#get_matrixclientv3accountwhoami` |
| Registration | `#account-registration`, `#post_matrixclientv3register`, `#legacy-account-registration` |
| User-interactive auth (UIA) | `#user-interactive-authentication-api` |
| Registration token stage (`m.login.registration_token`) | `#token-authenticated-registration` |
| OAuth 2.0 API and account management | `#oauth-20-api`, `#oauth-20-aware-clients`, `#oauth-20-account-management` |
| Devices | `#device-management`, `#get_matrixclientv3devices` |
| Standard error response and codes | `#standard-error-response` |
| Rate limiting (`M_LIMIT_EXCEEDED`, `retry_after_ms`) | `#rate-limiting` |
| Sync (classic) | `#syncing`, `#get_matrixclientv3sync` |
| Sync extensions | `#extensions-to-sync`, `#e2e-extensions-to-sync` |
| Room creation | `#post_matrixclientv3createroom` |
| Joining, inviting, leaving | `#joining-rooms`, `#post_matrixclientv3roomsroomidjoin`, `#post_matrixclientv3joinroomidoralias`, `#post_matrixclientv3roomsroomidinvite`, `#post_matrixclientv3roomsroomidleave` |
| Direct messaging (`is_direct`, `m.direct`) | `#direct-messaging` |
| Room members, joined rooms | `#get_matrixclientv3roomsroomidmembers`, `#get_matrixclientv3joined_rooms` |
| Send an event (needs `txnId`) | `#put_matrixclientv3roomsroomidsendeventtypetxnid` |
| Transaction identifiers (idempotency) | `#transaction-identifiers` |
| State events | `#put_matrixclientv3roomsroomidstateeventtypestatekey`, `#get_matrixclientv3roomsroomidstate` |
| Get one event, get history | `#get_matrixclientv3roomsroomideventeventid`, `#get_matrixclientv3roomsroomidmessages` |
| Event format | `#room-event-format` |
| Message event (`m.room.message`) | `#mroommessage` |
| Edits, relations, threads | `#event-replacements`, `#relationship-types`, `#threading` |
| Read receipts (`m.receipt`, public and private) | `#receipts`, `#mreceipt`, `#private-read-receipts`, `#threaded-read-receipts`, `#post_matrixclientv3roomsroomidreceiptreceipttypeeventid` |
| Fully read markers | `#fully-read-markers` |
| Typing | `#typing-notifications`, `#mtyping`, `#put_matrixclientv3roomsroomidtypinguserid` |
| Presence | `#presence`, `#put_matrixclientv3presenceuseridstatus` |
| Profiles | `#get_matrixclientv3profileuserid` |
| Account data | `#account-data` |
| Media upload and download | `#content-repository`, `#post_matrixmediav3upload`, `#get_matrixmediav3downloadservernamemediaid`, `#get_matrixclientv1mediaconfig` |
| Push notifications | `#push-notifications`, `#get_matrixclientv3pushrules` |
| E2EE overview | `#end-to-end-encryption` |
| Encrypted message event | `#mroomencrypted` |
| Key upload, query, claim | `#post_matrixclientv3keysupload`, `#post_matrixclientv3keysquery`, `#post_matrixclientv3keysclaim` |
| To-device messages | `#put_matrixclientv3sendtodeviceeventtypetxnid` |
| Cross-signing, device verification | `#cross-signing`, `#key-verification-framework` |
| Secret storage, key backup | `#secret-storage`, `#server-side-key-backups` |
| Room upgrades | `#room-upgrades` |
| Reporting content | `#post_matrixclientv3roomsroomidreporteventid` |
| Public room directory | `#get_matrixclientv3publicrooms` |
| All optional modules | `#modules` |

## Appendices (`/appendices/`)

| Topic | Anchor |
|---|---|
| Identifier grammar (user, room, event ids) | `#identifier-grammar`, `#user-identifiers`, `#room-ids`, `#event-ids` |
| Namespaced identifier grammar | `#common-namespaced-identifier-grammar` |

## Proposals (MSCs)

- Process and status: `https://spec.matrix.org/v1.19/proposals/`
- Source repo: https://github.com/matrix-org/matrix-spec-proposals
- Look up one MSC: `gh api repos/matrix-org/matrix-spec-proposals/pulls/<number> --jq '{merged,merged_at,state,title}'`
- An MSC can be merged but still missing from the spec. Label `spec-pr-missing` on the MSC issue means this. Example checked 2026-12-12: MSC4186 (Simplified Sliding Sync) merged 2026-06-29, and `#sliding` text is absent from the v1.19 client-server page (0 matches for "sliding" or "4186").

## Changelog reading

1. Open `/changelog/v1.19/` (and earlier ones back to the version the feature needs).
2. Search for the endpoint or event name.
3. The entry says "as per MSCxxxx". That ties the stable name to the unstable prefix.
4. v1.19 headline items (retrieved 2026-12-12): `GET /_matrix/client/v1/mutual_rooms` (MSC2666), `m.key_backup` account data (MSC4287), image packs (MSC2545), encrypted history sharing (MSC4268).

## Homeserver capability check

```
curl -s https://<homeserver>/_matrix/client/versions
```

Read `versions` (for example `v1.19`) and `unstable_features` (for example MSC flags). Source for the endpoint: `#get_matrixclientversions`.

Evidence for continuwuity (retrieved 2026-12-12):
- Its `versions.rs` lists spec versions up to `v1.19`: https://github.com/continuwuity/continuwuity/blob/main/src/core/matrix/versions.rs
- It has a sliding sync v5 handler (MSC4186): https://github.com/continuwuity/continuwuity/blob/main/src/api/client/sync/v5.rs
- It marks Simplified Sliding Sync as "Expected for spec v1.20/v2.0" in `unstable_features`. UNVERIFIED: the exact flag string it returns at runtime. Run the curl above against our server and record it.
