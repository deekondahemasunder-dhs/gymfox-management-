# Smart QR attendance

## Printed QR pilot

Members follow the printed QR to `/check-in` or open that route after signing in to scan with the phone camera. The scan survives the existing login flow in the same browser tab. The API accepts same-origin, cookie-authenticated web requests and Supabase bearer tokens for native clients. It records a visit only after the member confirms and the database returns a receipt.

Owners and branch managers use **Branch check-in poster** on the existing Attendance screen. Enable the branch QR, then download its branded PDF or PNG. Replacing or revoking a QR invalidates existing printed copies. The staff desk keeps manual, RFID, and legacy member-pass entry. Manual attendance requires a reason and writes an audit event with the visit.

The database uses the scanned branch and the authenticated user's linked member record. The pilot requires an active subscription for the assigned branch, with no cross-branch entitlement overrides. Membership dates and the daily count use the gym timezone. All check-in sources share the member row lock and the 15-minute rolling cooldown.

## Staging prerequisites

- Apply reviewed migrations through `0012` in an explicitly authorized environment. Coordinate application cutover with the migration because it restricts direct writes to `attendance_logs`.
- Review duplicate normalized branch codes and duplicate `(gym_id, user_id)` member links before adding uniqueness. Assign a valid IANA timezone to each gym. Staging members need a linked profile, active `gym_users` member role, assigned branch, and a current subscription.
- Set the public application URL to the canonical HTTPS origin. Keep the Supabase service-role key on the server. Local development can use a loopback HTTP origin.
- No location permission is used in this phase. Validate both poster formats from printed copies and the scanner on Android, iOS, and an installed PWA.
- Before scaling, establish retention and pruning for attendance request receipts and enforce an edge request limit for unauthenticated traffic. The database already limits eligible authenticated attempts per actor across app instances.

## Staging test

The fixture-driven test is skipped by default. Run it only against dedicated staging users and QR fixtures. It creates one real visit for the eligible test member. Use a member without a visit in the previous 15 minutes and ensure its current and revoked QR belong to its assigned branch. The second token must belong to a member of an unrelated gym.

Set `GYMFOX_ATTENDANCE_STAGING=1` with `GYMFOX_ATTENDANCE_TEST_URL`, `GYMFOX_ATTENDANCE_TEST_MEMBER_TOKEN`, `GYMFOX_ATTENDANCE_TEST_OTHER_GYM_TOKEN`, `GYMFOX_ATTENDANCE_TEST_HANDLE`, and `GYMFOX_ATTENDANCE_TEST_REVOKED_HANDLE`. Then run:

```text
node --test tests/printed-attendance.integration.test.ts
```

The test checks unrelated gym access, QR revocation, simultaneous requests for the same member, and an exact retry of the committed receipt.

## Attendance history and live updates

The dashboard filters by branch, member name or code, and a date window of up to 93 days. History uses a timestamp and ID cursor so visits at the same instant stay on separate pages. Photos use signed links from the existing private Storage bucket and fall back to initials. Put member photos under `gym_id/branch_id/members/member_id/filename` for appropriately scoped branch viewers. The legacy `gym_id/members/member_id/filename` layout remains owner-scoped under the existing Storage policy.

Members open **Attendance history** from `/check-in`. They can select their linked gym and view their own visits, monthly count, streak, and membership expiry warning. A streak includes consecutive gym-local dates through today or yesterday. Multiple visits on one date count as one streak day.

Migration `0013` adds server-side history functions and private Supabase Broadcast authorization. A broadcast contains only a refresh event. The dashboard re-reads rows under RLS and refreshes periodically if the socket is unavailable. Role, branch, and gym status changes advance the affected gym's topic version so old sockets stop receiving new events. In authorized staging, verify private channel joins and delivery on Supabase, including scope changes during an open socket and delivery failures during reconnect.

## Subsequent phases

Geofencing, rotating branch displays, and optional check-out build on the same attendance log and write path.
