# GYMFOX smart QR attendance architecture

## Current working-tree implementation

`attendance_logs` is the visit ledger. Draft `0012` adds stable business and branch codes, a revocable printed QR identifier, authenticated self-scan, branch-scoped poster administration, and PDF/PNG downloads. The member check-in endpoint verifies Supabase identity, resolves the scanned gym and branch, and calls the same server-controlled commit path used by staff. Draft `0013` adds attendance history, member monthly counts and streaks, expiry warnings, scoped photos, owner Broadcast invalidations and fallback polling. The live member routes are `/check-in` and `/check-in/history`. [Printed QR SQL](../supabase/migrations/0012_printed_qr_attendance.sql) · [History and Realtime SQL](../supabase/migrations/0013_attendance_history_realtime.sql) · [Existing rollout notes](ATTENDANCE.md)

## Mode and proof model

| Mode | What is implemented or planned | Authorization rule |
| --- | --- | --- |
| Printed QR | Implemented in the working tree. A branded poster carries a GYMFOX HTTPS link with an opaque, versioned branch QR identifier in the fragment. Owner or authorized branch manager can issue, revoke or replace it. | Valid branch QR, verified identity, active gym and branch, member linked in the scanned gym, matching branch, active subscription and cooldown. A printed link can be copied, so it does not prove physical presence. |
| Smart QR with geofence | Planned. Add an optional branch policy with center, radius, accuracy threshold and version. The app asks for foreground location only after an authenticated preflight indicates it is required. | Server verifies a recent, bounded location reading against the configured branch and stores the outcome and policy version. Denials, poor accuracy, timeouts and accessibility fallback need explicit handling. Avoid persistent raw member location. A handset reading is a signal, not a guarantee. |
| Rotating branch display | Planned. An authorized display requests an expiring branch code from the same service. The display rotates and can be revoked independently. Start with a pilot window of 30–60 seconds and measure usability. | Validate branch, mode, expiry and configured requirements server-side. Allow separate eligible members to use a valid display code during its window. Refuse expired or revoked codes. Keep a shared business authorization and dedupe path. |

Business codes belong to gyms and branch codes belong to branches. They are support and directory identifiers. QR identifiers only resolve a branch in the attendance workflow. Do not put member data, credentials or private DB identifiers into posters or dynamic codes. Use camera access and geolocation only on explicit user actions. [Geolocation permission requirements](https://developer.mozilla.org/en-US/docs/Web/API/Geolocation/getCurrentPosition) · [PostGIS distance check](https://postgis.net/docs/ST_DWithin.html)

## Atomic visit flow

1. Verify active user identity server-side. Resolve the gym and branch using the scanned QR and find the authenticated user's member link specifically in that gym. Apply active branch and permitted plan rules. Offer an authorized, audited manual desk fallback. Missing member linking is a blocker for real self-check-in.
2. Apply the 15-minute rolling cooldown by gym member across printed QR and staff desk workflows. The database locks the member row, uses its own timestamp, checks the linked active subscription and gym-local eligibility dates, and writes one visit. The chosen branch scope is assigned-branch-only in this phase. Any cross-branch entitlement extension needs explicit plan rules and tests.
3. Retain idempotency receipts for an approved retry horizon. The request UUID, verified actor and normalized request context define one attempt. Return the same committed receipt for an authorized replay. Never accept a device timestamp or offline queued success as evidence of attendance.
4. Realtime owners subscribe only to authorized private gym/branch topics. Broadcast a refresh signal, re-read the visible rows under RLS, and refresh the snapshot on reconnect. Today’s **visits** count uses the gym business date. Confirmations and history are safe when a realtime signal is missed.
5. Member realtime is future work. Publish only an own-account/gym invalidation when needed and fetch scoped state on refresh. Keep names, photos, geofence data, QR handles and ledger details out of push and Broadcast payloads. Optional check-out updates one open visit idempotently and never creates a second check-in.

## Validation and rollout

- Before release, reconcile normalized branch-code duplicates, duplicate account links, invalid IANA timezones, and old material outside scoped foreign keys. Coordinate the new application with draft SQL that removes direct attendance write privileges. Review receipt cleanup and edge abuse controls before volume testing.
- Execute the staged tenant-role matrix and simultaneous calls from distinct devices or sessions. Cover duplicates across request IDs, exact retries after a response timeout, wrong branch, expired membership, gym suspension, revoked QR and staff manual audit. Check Realtime access while a viewer's role changes.
- Scan physical printed PDFs and PNGs on Android and iOS in browser and PWA. Validate device permission denial, low-quality prints, lighting, weak networks and offline pending state. For geofencing, test boundary/accuracy cases without treating GPS as attendance authority. For rotation, test expiry at the display boundary and bursts of legitimate members.
- Use the common capacity targets and cursor, aggregation and partitioning recommendations in [Scalability architecture](SCALABILITY_ARCHITECTURE.md). Run the fixture-driven attendance integration only in an approved non-production environment. [Integration test](../tests/printed-attendance.integration.test.ts)

Release the printed pilot after verification. Add geofencing, rotating displays, own-account Realtime and checkout incrementally within the existing attendance module.
