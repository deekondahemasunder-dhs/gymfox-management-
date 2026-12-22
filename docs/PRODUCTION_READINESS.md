# GYMFOX production readiness and QA

**Verdict:** Hold production launch and live collections. The current source builds and the local suite passes, while deployed database state, provider integrations, operational recovery and target-size capacity remain unverified.

## Phase 9 execution record

- Branch `feat/phase-9-production-readiness` was created from local `ac3abd4c701a3bd78679d38d822887987874f7a5`, carrying existing unpublished edits and draft migrations unchanged. The audits describe that local snapshot, which is ahead of the committed baseline in the working tree.
- Audited `AGENTS.md`, documentation, route and action code, shared components, Supabase SQL and tests. Only the eight requested documentation reports were added. No application code, UI or migration was changed for this audit. No migration was applied, no production data was touched, and nothing was merged or deployed.

## Actual checks

Windows, Node `24.18.0`, npm `11.16.0`, Next.js `16.5.3`. Checks used the existing local dependencies and excluded live Supabase and Stripe credentials.

| Check | Result | What the result establishes |
| --- | --- | --- |
| `npm run lint` | **Pass** | Zero errors. One existing `@next/next/no-img-element` warning at `src/app/(member)/app/home/page.tsx:61`. |
| `npm run build` | **Pass** | Next.js/Turbopack compiled, ran TypeScript and completed all 36 prerender work items. This uses local configuration and proves no provider connectivity. |
| `npm run typecheck` | **Pass after build** | Standalone `tsc --noEmit` passed with generated Next route types. Ensure clean CI generates those types before the check. |
| `npm test` | **Pass with skip** | 39 tests, 38 passed, 0 failed, 1 skipped. Covers validation, date/time and cursor helpers, locally signed Stripe event handling, QR/receipt handling, rendered PDF/PNG and calculations. Node emitted existing module-type warnings. |
| `npm audit --omit=dev` | **Zero reported** | The npm advisory registry returned zero reported vulnerabilities for production dependencies in this snapshot. This check has no coverage of application-specific security findings. |
| `node --test tests/printed-attendance.integration.test.ts` | **Skipped by configuration** | One test skipped. It requires an approved staging URL, synthetic QR fixtures and member identities, and creates an attendance record. It was left disabled under the audit constraints. |
| SQL review | **Syntax passed without execution** | A PostgreSQL 15 grammar parser parsed all 13 migration files. A PL/pgSQL parser also parsed 14 function bodies. Runtime RLS, locks, function grants, and rollout compatibility still require staging tests. |
| Local production HTTP smoke | **11 checks passed** | Health, sign-in and scan page returned 200. Protected workspace pages, attendance writes and Stripe webhook returned 503 without configuration. Anonymous poster download returned 401. The passing health response in this setup confirms it is a liveness signal. |

Prior development smoke tests and disposable fixtures informed the review. They do not substitute for authorized staging verification. This audit did not issue live provider calls, run destructive/restorative jobs, or test on the production data plane.

## Readiness gates by area

| Area | Current gate | Pass criteria |
| --- | --- | --- |
| Application deployment | **Blocked** | Freeze a reviewed source commit and migration manifest. Confirm the configured Vercel environment, secret separation, primary application URLs, Auth callbacks and environment fail-closed behavior. Gate preview-only destinations in configured builds. |
| Tenant safety and member activation | **Blocked** | Run two-gym and multi-branch tests under Auth, RLS, direct API grants, Storage and Realtime. Test suspended gyms, outdated grants, role updates on open sockets, recovery completion, invitation/link proof and scoped identity revocation. |
| Payment collection | **Blocked** | Reconcile historical currency, ledgers, provider IDs and approved refund/dispute handling. Run Stripe test-mode checkout, signed callback, out-of-order/retried events, manual payments, partials, concurrent writers and an operator escalation drill. |
| Printed QR pilot | **Blocked on staging evidence** | Validate member identity links and migration cutover. Run the concurrent test, branch isolation, revocation, audit/rollback and duplicate-key checks. Confirm PDF and PNG scanning on Android and iOS and that the fallback respects staff scope. |
| Notifications and native apps | **Architecture only** | Build and verify the inbox/preferences and manual WhatsApp flows after core tenant/financial gates. Add native APIs and FCM only once mobile authentication, device permissions, retry and token lifecycle are verified. |
| Scalability and recovery | **Unverified** | Establish plan/quotas, load test target data and peak profiles, check query plans/queues, rehearse an isolated recovery, prove database and Storage restore, and record measured RPO/RTO. |

## Prioritized implementation roadmap

1. **P0 — Baseline and secure tenant release.** Approve the source snapshot and database preflight. Confirm applied migrations, privileges, duplicate branch/member data and historical FKs. Complete member linking and password recovery, close excess data permissions, and add staging role-matrix and direct-access tests.
2. **P0 — Financial correctness.** Use the shared transactional ledger and native Stripe webhook verification. Add invoice/member/renewal binding, stable idempotent issuance, scoped summaries, recovery from provider delays, and refund/reconciliation procedures. Enable nothing live before staged races and ledger reconciliation pass.
3. **P1 — Printed QR pilot and harden operations.** Verify device scans, member eligibility, concurrency, owner refresh and revocation. Separate ready features from hidden preview UI. Add liveness/readiness distinction, error and audit alerts, retention jobs and a rollback runbook.
4. **P1 — Data and MVP completion.** Implement keyset pagination, trusted database-side KPIs, gym business dates, stock transactions, branch/role workflow, and scoped reports. Run representative load and recovery exercises before expanding pilot traffic.
5. **P2 — Shared mobile and notification surface.** Add versioned Next Route Handlers, secure native Supabase auth, in-app notifications and manual WhatsApp. Stage Expo Android/iOS builds and then enable approved FCM flows, rotating QR, geofencing and checkout in controlled phases.

## Decisions and approval required

| Decision | Founder approval needed |
| --- | --- |
| Source promotion and environment | Confirm the intended baseline including pending local changes, the first pilot roles/gyms, and the authorized existing Supabase staging destination. Approve use of synthetic identities and test-mode provider credentials through secure configuration. |
| Database changes | Separately approve a read-only database inventory, legacy reconciliation, and any later staging or production migration with recovery criteria. No audit approval authorizes data changes. |
| Billing policy | Choose pilot payment methods, provider account/mode and currencies. Approve renewal activation, overpayment, void, refund/dispute, refund authority and unresolved capture ownership. |
| Membership and attendance | Approve safe member account activation, branch eligibility/grace rules, and the printed QR pilot. Decide optional location retention, rotating display TTL, attendance receipt retention and scale acceptance targets. |
| Operations and messaging | Approve target RPO/RTO, private Storage backup retention, observability/alert owners, messaging templates/consent/quiet hours, and any later native distribution or FCM setup. Manual WhatsApp only initially. |

Next authorized work is application fixes or staging work only after explicit approval. [Main audit](PROJECT_AUDIT.md) · [Security and payment controls](SECURITY_AUDIT.md) · [Scale and recovery gates](SCALABILITY_ARCHITECTURE.md)
