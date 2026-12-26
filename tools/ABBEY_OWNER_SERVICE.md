# Abbey Commons owner-hosted prototype (review only)

This dependency-free Node HTTP process is **not the live website or a multiplayer server**. It binds literal 127.0.0.1 only. It demonstrates the first authoritative shared record for the fixed 28-tile Lantern Rest practice camp, using the exact existing frontend draft validator and deterministic terrain generator. The public website still uses the separate v15 browser-local draft and cannot write to this process. Starter island, estate, cottages and resident shelves are untouched.

## Local staging operation
- From the website review checkout, use Node 24 (no package install). Configure an **absolute** local state-file path outside the checkout in the environment variable `ABBEY_STATE_FILE`; privately generate a random credential at least 32 printable non-space characters in `ABBEY_STEWARD_SECRET`. Do not enter a GitHub PAT, put a credential in the command history/shared files, or commit the state file. `ABBEY_PORT` defaults to 8787; the process binds 127.0.0.1 only.
- Run `node tools/abbey-owner-service.cjs` in that environment. Stop via Ctrl+C. No public/LAN/reverse-proxy bind, TLS setup, PC install, or browser sign-in is authorized by this prototype. Plain HTTP is for loopback tests only.
- The process takes an exclusive writer lock next to the state file. If an unexpected termination leaves a lock, verify that no process holds the state and preserve/copy the state file before removing the stale lock manually. Invalid existing data fails closed; the file is not reset or overwritten.
- One bounded JSON file holds monotonically increasing revision and canonical sorted camp placements. Changes write a private-mode temporary file in the same directory, fsync its bytes, rename, and update in memory only after success. Directory fsync is best effort. No promise of Windows power-loss durability; back up a stopped staging state before future migrations. Sessions never persist to disk.

## API (all routes JSON)
| Method and route | Permission / contract |
|---|---|
| GET /health | Visitor, minimal process health. |
| GET /api/world | Visitor, deterministic seed, world bounds, revision and current camp. |
| GET /api/chunk?cx=12&cy=4 | Visitor, exactly one 32×32 frontier chunk; row-major tile/elevation values and intersecting camp props, revision. Negative coordinates supported; out-of-domain/overlapping authored hub chunks rejected. |
| GET /api/session | Current role, visitor unless a valid server-issued session. |
| POST /api/session | Exact same local Origin; JSON object with a single secret field. Successful sign-in sets an opaque HttpOnly, SameSite=Strict, short-lived cookie. Failed attempts bounded; no submitted role accepted. |
| POST /api/logout | Same Origin; revoke server-side session and clear cookie. |
| PUT /api/camp | Same Origin, valid Steward session, JSON body with only revision and draft. Reuse the exported v15 camp JSON as draft. Reject invalid/out-of-camp/duplicate/oversized placements and stale revision; 409 exposes current revision for refresh, never silently overwrite an intervening save. Identical state is a no-op. |

Visitors may read, but may not change this state or claim a plot. Only the Steward role may replace the **practice-camp** draft; no route modifies the hub, a personal cottage, title, shelf, floor, other resident or arbitrary frontier cells. The shared JSON keeps lane boundaries, but this staging service does not track active player positions or implement dynamic multiplayer collision; those require a future presence service and real authorization. Existing local player-overlap protection remains intact in the browser draft.

Exact Host/Origin checks, no cross-origin permission, body and session limits, hashed ephemeral session tokens, same-process revision checks, restart/invalid-file/reset tests. Never expose the prototype by forwarding a port. Before production, adopt secure authenticated TLS session transport, a real identity system, CSRF defense, backup/recovery testing on the owner's OS, explicit plot grants by Steward, and authorized staging client integration. The current static site and legacy Steward controls are unchanged. 

## Evidence
Run `node --test tests/abbey-owner-service.test.cjs` (real loopback HTTP requests, fictitious ephemeral credentials and disposable test directories). Run the existing four Abbey test files as regression checks. Browser/device, LAN hosting, TLS and public-site acceptance remain outstanding; this milestone changes no public deployment.
