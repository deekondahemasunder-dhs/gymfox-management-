# GYMFOX module status

**Status key** · **Usable path** means working code exists for a bounded workflow. **Partial** means key flows or verification remain. **Preview only** means the current production configuration gates the screen or keeps it empty. A module can have a usable path without being release-ready.

| Product module | Status | Current behavior and missing work |
| --- | --- | --- |
| Authentication | Partial | Email/password login and registration, callback, Google initiation, and sign-out action exist. Password recovery initiation has no password-update completion. Verify configured SMTP/OAuth, role navigation, and expired sessions. |
| Gym onboarding | Usable path | Atomic gym, first branch, owner, plans, and audit setup. Business/branch code defaults rely on `0012`. Team invitations, registration retry policy, branding setup, and quotas need work. |
| Owner dashboard | Partial | Live query paths for members, enrolments, payments, attendance and enquiries. Uses UTC for most periods and due dates, large JavaScript reductions, and a browser-local banner. Trend and plan distribution need live wiring. |
| Member management | Usable path | List, creation with transactional subscription, search/filter of loaded rows, freeze state, CSV export. Missing identity invite/claim, editing, transfers, lifecycle-aware freeze, bulk import, renewal, and durable pagination. |
| Membership plans | Usable path | List, create, activate/deactivate. Complete editing, plan version/history, linked renewals, and branch authorization verification remain. |
| Payments and invoices | Partial | Basic invoice, manual and partial settlement, hosted Stripe Checkout, webhook verification, and browser print. Missing verified entitlement renewal, supported invoice/member linkage in the form, itemized PDF/receipts, audited refund/dispute operations and operator reconciliation UI. |
| Attendance | Usable pilot path | Printed QR, PDF/PNG, issue/revoke, authenticated self check-in, staff kiosk, manual reason/audit, date filtering, member search, cursor history, private photos, and owner Realtime signal with poll fallback. Geofence, rotation, check-out, and live device/load verification remain. |
| Trainers | Partial | Read and create profiles, specialization and commission fields. No full edit/archive, assignment UI, working availability, sessions or payout ledger. |
| Workout and diet | Preview only | Forms and write actions exist. No production list/assignment/adherence read path. Fitness policy and schema work is groundwork. |
| Enquiry CRM | Usable path | Create, list, stage updates and filters. Missing linked conversion, real follow-up scheduling and notifications, edits/archive, and scalable pagination. |
| WhatsApp | Preview only | Sample template/log UI and a queue-log action exist. No manual click-to-chat entry point, real preferences, supported consent history, worker or delivery callback. Start with staff-initiated shortcuts. |
| Inventory | Preview only | UI and create/adjust actions exist. No production read flow, transactional stock ledger, invoice-linked POS, or history. |
| Expenses and reports | Preview only | Expense write action, calculation helper and export exist. Fixture revenue, seeded expenses, missing live P&L, private receipt and tax reports. |
| Multi-branch | Partial | Data model, owner membership, branch scopes, creation action and attendance filtering/QR management are present. Branch management page is preview-only. No safe global gym/branch switcher, team branch assignment flow, or full CRUD. |
| MERU Super Admin | Usable path | Admin-gated live directory and atomic audited gym status changes. Missing real MRR, audited subscription/tier lifecycle, routine audit review and quotas. Directory has no cursor. |
| Member application | Partial | Live check-in and own history with month count, streak and expiry warnings. The fixture `/app/*` pages stay gated with configured Supabase. No native builds, live profile/workouts/payments, or offline check-in. |
| AI assistant | Preview only | Rule-based sample insight UI. Current action fails closed in configured mode. No authorized live aggregates or model. |
| Marketplace | Preview only | Demo directory, search and request form. Live directory is empty. The public trial RPC grant is revoked in draft `0010`. No publishing and moderation workflow. |

**Cross-cutting gaps** · Workspace Settings has informational role and subscription cards, plus basic read-only gym details. Real staff management, notification inbox and preferences, FCM registration, durable background processing, recovery readiness, and native application screens are outside the current working flows.

## Broken or incomplete navigation and interactions

| Entry point | Behavior observed in source | Follow-up |
| --- | --- | --- |
| Sidebar or mobile links to `/whatsapp`, `/inventory`, `/reports`, `/branches`, `/workouts`, `/assistant` | Pages use `notFound()` outside explicit dev preview. Links remain in layout, quick links or modules. | Gate unavailable destinations and remove or disable their related controls with release flags. |
| `/settings?tab=subscription` → Manage Branches | Links to the preview-only branch page. Some role-specific tabs render links even when direct access redirects by role. | Align route authorization and visible capabilities. |
| Mobile Payments entry | The mobile tab list is unconditional. Trainer access to `/payments` is rejected by the route guard. | Filter mobile navigation with the same capability map as the server. |
| Header bell icons | The owner bell links to the preview-only assistant. The member fixture bell toggles sample reminders. Neither is a live inbox. | Wire the existing control to the authorized inbox when notification reads are available. |
| Dashboard Renew/Collect/Follow up actions | Navigate to generic lists, without selecting the entity or completing the named workflow. | Route by authorized entity with an explicit workflow and outcome. |
| Dashboard and fixture views | Local preview only under `next dev` with explicit preview and no Supabase configuration. Landing page showcase, member reminders and profile, report metrics, demo branches/products/workouts/templates and trainer commission examples are fixtures. | Keep intentional marketing examples labeled. Keep all fixture actions out of customer routes. |
| `/forgot-password` / password callback | Password reset email sends. There is no password update form and save action after the callback. | Add a recovery-specific route and end-to-end test. |
| Public Explore | Live directory receives an empty list. Actual trial enquiry routing is unavailable under draft public grants. | Keep hidden or provide a clear empty/unavailable state until the publish-to-CRM path is implemented. |
| Billing print and membership description | Browser `window.print()` prints the page. The invoice member field collects a display name, and the stored optional member ID is not selected by this form. | Add authorized member selection and a scoped invoice/receipt render. |
| Dashboard in local dev | A supported route returned HTTP 200 but emitted an instant-shell `searchParams` warning outside a `Suspense` boundary in the preceding preview run. | Verify navigation in the supported Next.js version and wrap the request-dependent segment. |

[Dashboard navigation](../src/config/navigation.ts) · [Dashboard shell](../src/components/layout/dashboard-shell.tsx) · [Settings](<../src/app/(dashboard)/settings/page.tsx>) · [Member route gate](<../src/app/(member)/app/layout.tsx>) · [Public directory](<../src/app/(marketing)/explore/page.tsx>)

This is a source-based inventory. A configured browser role matrix remains a release requirement, including owner, branch manager, staff, trainer, member, and MERU administrator.
