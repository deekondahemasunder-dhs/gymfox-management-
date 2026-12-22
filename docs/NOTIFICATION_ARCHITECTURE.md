# GYMFOX notification architecture

## Decision

Use the existing Supabase PostgreSQL database for an outbox, an in-app inbox, preferences and delivery history. A bounded Vercel job can expand and deliver queued events. Use Firebase Cloud Messaging for later push only. Manual WhatsApp opens a staff-controlled prefilled message. The current repository has sample reminder UI and a WhatsApp preview/log action. It does not have an inbox, preferences, scheduling worker, production WhatsApp shortcut or push registration. [WhatsApp action](../src/modules/whatsapp/actions.ts) · [Automation schema](../supabase/migrations/0006_crm_whatsapp_inventory.sql)

## Producers and event identity

| Event | Source and eligibility | Proposed dedupe identity |
| --- | --- | --- |
| Membership expiry | Scheduled query over active subscriptions in gym business time. Recheck activation, renewal, opt-in and quiet hours at processing time. Pilot offsets of seven, three and one day are configurable. | Subscription, effective end date and offset |
| Pending fees | Scheduled scan of unpaid/partial, due invoices with a positive confirmed balance. Skip void, completed, or refunded states as policy requires. | Invoice and reminder cycle |
| Successful payment | Publish from the committed manual or provider settlement transaction. Send to the linked member only when verified and appropriate. | Ledger payment ID |
| Attendance confirmation | The synchronous receipt confirms entry. Create a separate asynchronous event only after the visit commits. | Attendance ID |
| Inactive member | Scheduled query using last eligible visit or enrolment date if there has been no visit. Use gym-configured inactivity thresholds, suppress repeats and check that the membership remains active. | Member, threshold policy version and inactivity episode |
| New enquiry | Publish after enquiry creation. Resolve the assigned branch or current assigned owner at processing time. | Enquiry ID |
| Birthday | Run in local business time for opted-in members with a recorded birthday. Avoid year-of-birth disclosure and define a leap-day policy. | Member and occurrence year |

Each event also carries a tenant, optional branch, event/schema version, actor or system reason, occurrence timestamp and entity identifier. Resolve current recipients from authorized records at delivery and read time. Duplicate rows are blocked by a normalized tenant/event key at ingestion and recipient/channel uniqueness at delivery.

## Persistence and authorization

- **Outbox** · Write `notification_outbox` in the same transaction as the triggering business action. Scheduled jobs upsert reminders into the outbox with deterministic occurrence keys. Record `available_at`, attempts, lease state, typed error codes and a dead-letter status.
- **Inbox** · Materialize `notifications` by tenant and recipient. Include a template and safe display payload, `created_at`, `read_at` and the linked entity. The inbox API pages with `(created_at,id)` and marks read only for the authorized recipient. Recheck current tenant, branch and recipient access so former staff stop seeing sensitive history.
- **Preferences** · Store per-user, per-gym channel and category preferences, quiet hours in IANA timezones, and explicit consent history for promotional/birthday messages. Gym defaults can disable a channel, while an individual opt-out takes precedence. Separate required account/security notices from optional messages under founder-approved product rules. Log the reason for suppressed delivery where useful without logging message content.
- **Deliveries** · Record one `notification_delivery` per event, recipient and channel using a unique key. Store provider status and correlation ID with redacted error metadata. Apply narrow RLS to recipient data and keep queue claims, device tokens and delivery operations behind server-only permissions.

## Background processing

Use an indexed ready queue on `(available_at,id)` for pending or retryable events. Claim a bounded batch and a lease in a short transaction with row locks and `SKIP LOCKED`, then commit before network I/O. Finalize with the lease token, bounded exponential backoff and a dead-letter threshold. Make retries and overlapping cron invocations safe by design. Schedule in UTC and derive due/quiet-hour windows in the gym or recipient timezone, with tests around midnight, daylight saving, downtime and renewal cancellations.

Use a Vercel Cron request protected with the platform secret to run a short batch against the existing database. Check the selected plan's schedule granularity and function duration before setting reminder targets. A missed invocation should catch up from durable `available_at` instead of discarding reminders. Expose queue lag, error/skip counts, dead letters and retry age to operators. [Vercel Cron guidance](https://vercel.com/docs/schedules/cron-jobs/manage-cron-jobs) · [PostgreSQL SELECT locking](https://www.postgresql.org/docs/15/sql-select.html)

## Channels

| Channel | Architecture and boundary |
| --- | --- |
| In-app first | Render unread count and a paginated list in existing owner/member layouts as those screens go live. An optional private recipient invalidation refreshes the inbox. The inbox remains the source of truth regardless of push delivery. |
| FCM later | Register authenticated device installations with platform, token, timestamp and last-seen state. Deregister on sign-out/account change, handle token rotation, and remove invalid registrations. Send minimal payloads through the FCM HTTP v1 API from the approved server runtime. For iOS FCM, configure APNs credentials and use a compatible native Firebase Messaging integration in an Expo development build. Keep all token and service credentials server-side or platform-secure as appropriate. |
| Manual WhatsApp | For an authorized staff action, build a click-to-chat link from the validated international recipient number and an approved, URL-encoded prefill. Show recipient and message before opening WhatsApp. The staff user sends it from WhatsApp. Record the shortcut being opened and no automatic sent or delivered state. Keep private health, payment and account details out of the link. |

Provider sends can be retried after an uncertain response. Internal inbox delivery should be deduplicated and push should carry an opaque notification ID for client-side collapsing. A provider acceptance is distinct from receipt or read. Use FCM only for push, without introducing a separate infrastructure platform. [FCM token management](https://firebase.google.com/docs/cloud-messaging/manage-tokens) · [Firebase Apple setup](https://firebase.google.com/docs/cloud-messaging/ios/get-started) · [Expo platform notification integration](https://docs.expo.dev/push-notifications/sending-notifications-custom/)

## Delivery sequence

1. Approve the preference defaults, permitted recipients, template text and event retention. Implement the outbox and inbox for successful payments and new enquiries in staging.
2. Add due and expiry schedules with business-time semantics and manual WhatsApp shortcuts. Prove duplicate suppression, cancellations, retries and historical event backfill rules.
3. Add inactive and birthday reminders after consent and quiet-hour verification. Add FCM after Expo native auth, device permissions, token lifecycle and provider tests are ready.

Approval for an official WhatsApp integration, if desired later, is separate. This phase has no paid WhatsApp provider dependency.
