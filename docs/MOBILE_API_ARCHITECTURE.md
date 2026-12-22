# GYMFOX mobile API architecture

## Decision and current contract

Use one Next.js application on Vercel and the existing Supabase Auth, PostgreSQL, and Storage project. Owner web remains Next.js. Build future owner and member applications with React Native and Expo. Keep financial settlement and atomic attendance in the existing database operations. Native clients must not depend on Next.js Server Action serialization or have privileged database keys.

| Client | Authentication | Application access |
| --- | --- | --- |
| Owner web | Supabase SSR cookies, same-origin mutation and server-side session checks | Existing Server Components and Server Actions call shared authorized services. Keep the current design and workspace flow. |
| Owner mobile | Supabase Auth user access token in `Authorization: Bearer` | Versioned Next Route Handlers for scoped dashboard, members, invoices, attendance, branches and enquiries. The initial mobile scope should match approved, verified web roles. |
| Member mobile | Supabase Auth plus a verified link to a gym member identity | Own attendance, plan/expiry, published profile fields and authorized invoice/receipt access. Add device registration and notification preferences later. |

`POST /api/attendance/check-in` already handles Bearer and same-origin cookie requests. It is a viable first vertical slice. `/api/attendance/poster` is a web-session download today. `/check-in/history` renders approved member-history fields in the web app and is not a native JSON endpoint. Stripe webhook delivery stays server-to-server. [Attendance API](../src/app/api/attendance/check-in/route.ts) · [Poster API](../src/app/api/attendance/poster/route.ts) · [Member history](../src/app/check-in/history/page.tsx) · [Webhook](../src/app/api/webhooks/payments/route.ts)

## Extract existing actions by domain

Keep web actions as thin wrappers. Each native handler and its web counterpart should call the same server-only use case or role-checked SQL RPC. Keep validation and error mapping shared. Keep UI state, redirects, cache revalidation and browser-form handling within the web adapter.

| Existing action group | Proposed native interface | Launch requirement |
| --- | --- | --- |
| `signInAction`, `signUpAction`, `forgotPasswordAction`, `signOutAction`, onboarding | Supabase native auth flows plus `GET /api/v1/me`, tenant list, verified member claim and onboarding endpoints | Finish recovery, define invite expiry, validate redirects/deep links, and leave password handling with Supabase. |
| `createMemberAction`, `toggleFreezeMemberAction`, `createPlanAction`, `togglePlanStatusAction` | `/api/v1/members`, `/members/{id}/freeze`, `/plans` | Cursor pagination, gym/branch authorization, linked identity lifecycle, renewal and schema validation. |
| `createInvoiceAction`, `recordManualPaymentAction`, `startStripeCheckoutAction` | `/api/v1/invoices`, `/invoices/{id}/payments`, `/invoices/{id}/checkout`, hosted Stripe URL | Idempotency, member linkage, audit and provider test mode. The client may request settlement and display server receipts. Payment confirmation comes from the ledger or verified provider event. |
| `checkInMemberAction`, `changeBranchQrAction` and printed QR | Keep self-scan compatibility. Add `/api/v1/attendance`, `/attendance/manual`, scoped QR issue/revoke and poster download, and `/me/attendance` | Reuse `commit_attendance`, scope staff and self reads, include pagination and safe retry UX. Add geofence and rotating code only after the pilot. |
| `createBranchAction`, `createTrainerAction`, CRM create/stage, expense creation and inventory writes | `/api/v1/branches`, `/trainers`, `/enquiries`, `/expenses`, `/inventory` | Enable only workflows with complete scoped reads and validated writes. Fix inventory concurrency first, and preserve the audit actor. |
| Fitness plan creation, WhatsApp, assistant, marketplace and MERU controls | Deferred APIs according to supported workflow | Keep MERU administration web-only initially. Separate preview fixtures from live contracts. Manual WhatsApp launches a staff-controlled composer. |

[Server Actions and modules](../src/modules) · [Supabase mobile client guide](https://supabase.com/docs/guides/getting-started/quickstarts/react-native)

## Contract and authorization rules

- Verify the Supabase identity on every privileged request. Tokens prove the principal. Resolve active gym, branch, role and scoped record access server-side and within the relevant RPC. A gym or branch supplied by a device identifies the requested resource and never grants access. Native clients choose a workspace explicitly from authorized memberships. Recheck pending actions if the workspace changes.
- Give mobile apps only the public Supabase client key plus their user tokens. Store session secrets in OS-backed secure storage with a reviewed Expo adapter. Test token rotation, expiry, revocation, account switching, app reinstall and sign-out. Send tokens only over HTTPS and keep them out of crash reports, notifications and URLs. [Expo SecureStore](https://docs.expo.dev/versions/latest/sdk/securestore/) · [Supabase Auth sessions](https://supabase.com/docs/guides/auth/sessions)
- Use strict Zod input schemas, bounded payload sizes and cursor limits. Return stable action-specific error codes and a request ID. Keep field validation, authentication failure, permission denial, conflicts and throttling distinct. Return safe DTOs instead of raw database rows. Scope caching to the signed-in identity and workspace, and use `private, no-store` for sensitive receipts and payment results.
- Persist request keys with actor, tenant, operation and normalized request identity. Return the same committed receipt for the same authorized retry. Preserve the key across native timeouts and offline transitions. Send a transfer, renewal or attendance request only when the intended scope still matches the current actor.
- Push notifications and link destinations must be advisory. When opened, a native app reauthenticates if needed and loads current authorized state. Deep links use allowlisted app routes and a verified web fallback. Start with one web/API domain and no additional cloud runtime.

## Delivery gates

First verify authentication, explicit tenant selection, bearer-enabled printed attendance, scoped history, and a stable error contract. Next ship owner read models and member-facing payment status read APIs. Add sensitive commands after ledger and concurrency checks pass. Require app-to-web parity tests, expired and cross-tenant token cases, router/deep-link tests, retry across app restart, and Android/iOS device verification before store distribution.
