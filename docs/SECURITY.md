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

- **Server-Verified Only:** Online gateway payments (`razorpay`, `stripe`) remain `pending` until the `/api/webhooks/payments` endpoint validates the provider's cryptographic HMAC signature against the raw request body.
- **Idempotency:** `payments.provider_payment_id` has a `UNIQUE` constraint so duplicate webhook retries cannot double-credit an invoice or extend a subscription twice.
- **Manual Payments:** Staff-recorded cash/offline UPI payments are explicitly tagged `verified_via = 'manual_staff'` with `recorded_by = auth.uid()` and logged to `audit_logs`.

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
