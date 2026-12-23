# GYMFOX — Security & Compliance Specification

**Scope:** Multi-Tenant SaaS Security Architecture, Threat Mitigations, and Operational Controls.

---

## 1. Authentication & Session Security

- **Supabase Auth:** All authentication handled via Supabase Auth (PKCE flow for OAuth, secure HTTP-only cookies via `@supabase/ssr`).
- **No Client-Trusted Claims:** Never trust `gym_id`, `branch_id`, or `role` from URL parameters, request bodies, or client cookies. Always derive authorization context server-side from `auth.uid()` joined against `gym_users` / `profiles`.
- **Super Admin Protection:** `profiles.is_super_admin` is protected by column/RLS rules so users cannot self-promote.

---

## 2. Role-Based Access Control (RBAC) Matrix

| Capability | `super_admin` | `gym_owner` | `branch_manager` | `staff` | `trainer` | `member` |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| Manage SaaS Tenants & Flags | Yes | - | - | - | - | - |
| Gym Settings & Multi-Branch | - | Yes | Read | - | - | - |
| Manage Staff & Roles | - | Yes | Branch Only | - | - | - |
| Members (Create/Edit) | - | Yes | Branch | Branch | - | Self Read |
| Plans & Pricing | - | Yes | Read | Read | - | Public Read |
| Invoices & Record Cash/UPI | - | Yes | Branch | Branch | - | Self Read |
| Attendance Check-In | - | Yes | Branch | Branch | Branch | Self QR |
| Workout & Diet Plans | - | Yes | Branch | - | Assigned | Self Read |
| Enquiry CRM | - | Yes | Branch | Branch | - | - |
| Inventory & POS | - | Yes | Branch | Branch | - | - |
| Expenses & P&L Reports | - | Yes | Branch | - | - | - |
| Audit Logs | Platform | Org Read | - | - | - | - |

---

## 3. Tenant Isolation & PostgreSQL RLS

- **Mandatory RLS:** Every table containing tenant data has `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;` and `FORCE ROW LEVEL SECURITY;`.
- **Zero Public Default:** Without a matching policy, PostgreSQL denies all access.
- **Cross-Tenant ID Enumeration Prevention:** UUIDs are used for all primary keys, and Server Actions verify `gym_id` membership before returning `404`/`403`.
- **Service Role Isolation:** `SUPABASE_SERVICE_ROLE_KEY` is **never** prefixed with `NEXT_PUBLIC_`, never imported in client components, and restricted exclusively to `src/lib/supabase/admin.ts` for verified webhooks, cron jobs, and `super_admin` operations.

---

## 4. Payment & Webhook Integrity (No Fake Confirmations)

- **Stripe Checkout:** The payment dialog opens a hosted card checkout when Stripe is configured. The server reserves the current invoice balance in minor units and binds the reservation to the provider's session ID. Use Stripe's API key and signing secret from the same standalone account and mode. Configure `checkout.session.completed` and `checkout.session.expired` on `/api/webhooks/payments`. Settlement uses the Stripe SDK's raw-body verification and requires a completed, paid session in the configured mode with the expected amount and currency. The initial currency allowlist is INR, USD, EUR, and GBP.
- **Settlement and retries:** Manual settlement and Stripe event handling lock the invoice. A successful transaction records the payment, recalculates the invoice balance and status, and records the audit event. Manual attempts carry an idempotency ID. Stripe retries use the event ID and the unique provider payment ID. A verified capture requiring review is recorded in `stripe_payment_events` with an audit entry. Monitor `payment.stripe_review` before enabling collections.
- **Operational review:** An open hosted checkout temporarily reserves the balance for online payment. Review outstanding captures, provider expirations, and any invoice with a ledger mismatch before issuing another payment request. Reconcile refunds and disputes externally until their lifecycle is implemented.
- **Manual provenance:** Offline cash, UPI, card, and bank transfer entries use `verified_via = 'manual_staff'` and the signed-in actor ID.

---

## 5. Private Storage Policies

Supabase Storage buckets are split by sensitivity:
1. **`gym-private`** *(Private bucket — signed URLs only, short TTL)*:
   - Member profile photos, health/PAR-Q documents, expense receipts, generated invoice PDFs.
   - Path convention: `{gym_id}/{entity_type}/{entity_id}/{filename}`.
   - Storage RLS checks `split_part(name, '/', 1)::uuid IN (SELECT auth_gym_ids())`.
2. **`marketplace-public`** *(Public read, tenant-authenticated write)*:
   - Opt-in gym storefront logos and facility gallery images for published marketplace listings.

---

## 6. Input Validation, Rate Limiting & Audit Logging

- **Server-Side Zod Validation:** Every Server Action and API route validates payloads with strict Zod schemas, rejecting unknown fields and enforcing numeric bounds (e.g., `amount > 0`, `discount <= subtotal`).
- **Rate Limiting:** Sliding-window rate limiting on auth attempts, QR check-in endpoints, WhatsApp dispatch triggers, AI Assistant queries, and public Marketplace enquiry submissions (preventing spam/abuse).
- **Immutable Audit Logs:** Financial mutations (payments, refunds, invoice voids), role changes, member deletions/exports, and Super Admin actions write to `audit_logs` (append-only).
- **CSV / Export Sanitization:** Prevent CSV formula injection by prefixing cells starting with `=`, `+`, `-`, `@` with a single quote during export.

---

## 7. Security & Implementation Risk Register

| Risk | Severity | Mitigation |
| :--- | :---: | :--- |
| Cross-tenant data leak via missing RLS or server bug | Critical | Enforce RLS on every table + automated multi-tenant RLS integration tests in CI |
| Fake payment confirmation from client-side redirect | Critical | Transition online payments to `verified` only inside signature-checked webhook handler |
| Service-role key exposure in client bundle | Critical | Keep key in server-only `.env.local`, use `server-only` package guard in `admin.ts` |
| QR pass screenshot sharing / replay | Medium | Signed short-lived QR tokens (rotating every 60s when online) + duplicate check-in cooldown |
| WhatsApp spam / account ban | High | Enforce explicit member opt-in, template-only messaging, and per-tenant daily rate limits |
| AI Assistant leaking PII or cross-tenant metrics | High | Parameterized RLS-scoped RPCs only; no raw SQL generation by LLM; aggregate before prompting |
| Marketplace lead spam | Medium | Rate-limit public enquiry endpoint + honeypot/turnstile-ready validation |

## 8. Tenant isolation and settlement rollout

- Use the ordered migration history through `0011`. The legacy combined setup ends at `0008`.
- Inventory legacy tenant and branch references before rollout. Migration `0010` adds scoped foreign keys as `NOT VALID` so existing rows are preserved and new writes are constrained. Reconcile old mismatches and validate those constraints in an approved database maintenance window.
- Verify that each invoice's stored paid amount agrees with its verified payment ledger and that related payments use the invoice's gym and branch. A mismatch prevents new settlement until reviewed. Confirm the backfilled invoice currency against historical provider records if a gym's currency changed.
- The app uses one deterministic active gym membership for workspace reads and writes. Staff, manager, and trainer memberships require an active branch. Review memberships that previously relied on a null branch before rollout.
- For `gym-private`, owners retain gym-wide file access. Branch location must be the second path segment for staff access. Legacy paths remain owner-accessible while branch ownership is resolved.
- An isolated local preview requires `GYMFOX_PREVIEW_MODE=1` under `next dev` with both public Supabase variables unset. Missing configuration in production returns an unavailable response for protected routes. Fixture-only operational pages require preview until their live reads are ready.
- Before release, exercise the two-gym role and branch matrix, scoped Storage, tenant suspension, parallel and retried payments, late Stripe event delivery, and reconciliation in an approved staging environment.
