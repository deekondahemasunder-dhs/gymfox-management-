# GYMFOX — Database Design (PostgreSQL / Supabase)

**Database Engine:** PostgreSQL 15+ (Supabase)  
**Isolation Model:** Shared-schema multi-tenancy with `gym_id` + mandatory Row Level Security (RLS) on every tenant table.

---

## 1. Core Conventions

- **Primary Keys:** `uuid DEFAULT gen_random_uuid()`.
- **Timestamps:** `created_at timestamptz NOT NULL DEFAULT now()`, `updated_at timestamptz NOT NULL DEFAULT now()` (managed via trigger).
- **Soft Deletes / Archiving:** Critical business entities (`gyms`, `branches`, `members`, `membership_plans`, `trainers`, `products`) use `status` or `archived_at` rather than hard deletes to preserve invoice and audit integrity.
- **Currency Storage:** Monetary amounts stored as `integer` (smallest currency unit, e.g., paise/cents) or `numeric(12,2)` consistently paired with `currency char(3)` on the `gyms` table. We standardize on `numeric(12,2)` with explicit rounding rules for clear multi-currency reporting.

---

## 2. Entity-Relationship Overview

```mermaid
erDiagram
    gyms ||--o{ branches : has
    gyms ||--o{ gym_users : employs_or_enrolls
    profiles ||--o{ gym_users : belongs_to
    branches ||--o{ members : hosts
    gyms ||--o{ membership_plans : offers
    members ||--o{ member_subscriptions : holds
    membership_plans ||--o{ member_subscriptions : defines
    members ||--o{ invoices : billed_to
    invoices ||--o{ payments : settled_by
    members ||--o{ attendance_logs : records
    branches ||--o{ attendance_logs : at
    gyms ||--o{ trainers : has
    trainers ||--o{ member_trainer_assignments : coaches
    members ||--o{ member_trainer_assignments : coached_by
    gyms ||--o{ workout_plans : owns
    gyms ||--o{ diet_plans : owns
    branches ||--o{ enquiries : receives
    gyms ||--o{ whatsapp_logs : sends
    branches ||--o{ products : stocks
    branches ||--o{ expenses : incurs
    gyms ||--o{ audit_logs : tracks
    gyms ||--o| marketplace_listings : publishes
```

---

## 3. Table Catalog by Domain

### A. Identity, Tenants & Branches
1. **`profiles`**: `id` (FK `auth.users.id`), `full_name`, `email`, `phone`, `avatar_url`, `is_super_admin` (boolean, default `false`, writable only by service role).
2. **`gyms`**: `id`, `name`, `slug` (unique), `logo_path`, `currency` (`INR`, `USD`, etc.), `timezone`, `owner_id` (FK `profiles.id`), `saas_plan` (`starter`, `growth`, `enterprise`), `status` (`active`, `suspended`, `trial`), `onboarding_completed` (boolean).
3. **`branches`**: `id`, `gym_id` (FK `gyms`), `name`, `code`, `address`, `city`, `phone`, `operating_hours` (jsonb), `is_default` (boolean), `status` (`active`, `inactive`).
4. **`gym_users`**: `id`, `gym_id` (FK `gyms`), `user_id` (FK `profiles`), `role` (`gym_owner`, `branch_manager`, `staff`, `trainer`, `member`), `branch_id` (nullable FK `branches` — null means all-branch access for owners), `status` (`active`, `invited`, `disabled`). Unique `(gym_id, user_id)`.

### B. Members & Plans
5. **`members`**: `id`, `gym_id`, `branch_id`, `user_id` (nullable FK `profiles` if member has app login), `member_code` (unique per gym), `full_name`, `phone`, `email`, `gender`, `dob`, `photo_path`, `emergency_contact` (jsonb), `health_notes`, `qr_secret` (text, for signed QR check-in), `status` (`active`, `expiring`, `expired`, `frozen`, `inactive`).
6. **`membership_plans`**: `id`, `gym_id`, `branch_id` (nullable = all branches), `name`, `description`, `duration_days`, `price`, `setup_fee`, `freeze_days_allowed`, `features` (jsonb), `is_active` (boolean).
7. **`member_subscriptions`**: `id`, `gym_id`, `branch_id`, `member_id`, `plan_id`, `start_date`, `end_date`, `frozen_at`, `freeze_days_used`, `status` (`active`, `expired`, `frozen`, `cancelled`).

### C. Billing, Invoices & Payments
8. **`invoices`**: `id`, `gym_id`, `branch_id`, `member_id` (nullable for walk-in POS), `subscription_id` (nullable), `invoice_number` (unique per gym), `subtotal`, `tax_amount`, `discount_amount`, `total_amount`, `amount_paid`, `due_date`, `status` (`draft`, `unpaid`, `partial`, `paid`, `void`), `line_items` (jsonb).
9. **`payments`**: `id`, `gym_id`, `branch_id`, `invoice_id`, `amount`, `method` (`cash`, `upi`, `card`, `bank_transfer`, `online_gateway`), `provider` (nullable: `razorpay`, `stripe`), `provider_payment_id` (unique nullable), `status` (`pending`, `verified`, `failed`, `refunded`), `verified_via` (`manual_staff`, `webhook`), `paid_at`, `recorded_by` (FK `profiles`).
   - *Rule:* `online_gateway` payments can only move to `verified` via server-side webhook handler (`verified_via = 'webhook'`).

### D. Attendance & Trainers
10. **`attendance_logs`**: `id`, `gym_id`, `branch_id`, `member_id`, `check_in_at`, `check_out_at` (nullable), `method` (`qr`, `rfid`, `manual`), `recorded_by` (nullable FK `profiles`).
11. **`trainers`**: `id`, `gym_id`, `branch_id`, `user_id` (nullable FK `profiles`), `full_name`, `phone`, `email`, `specializations` (text[]), `commission_rate` (numeric), `status` (`active`, `inactive`).
12. **`member_trainer_assignments`**: `id`, `gym_id`, `member_id`, `trainer_id`, `start_date`, `end_date`, `notes`, `status`.
13. **`trainer_sessions`**: `id`, `gym_id`, `branch_id`, `trainer_id`, `member_id`, `scheduled_at`, `status` (`scheduled`, `completed`, `cancelled`, `no_show`), `payout_amount`.

### E. Workout, Diet & Member Progress
14. **`workout_plans`**: `id`, `gym_id`, `created_by` (FK `profiles`), `title`, `goal`, `difficulty`, `is_template` (boolean), `schedule` (jsonb: day-wise exercises/sets/reps).
15. **`diet_plans`**: `id`, `gym_id`, `created_by`, `title`, `calories_target`, `macros` (jsonb), `is_template` (boolean), `meals` (jsonb).
16. **`member_fitness_assignments`**: `id`, `gym_id`, `member_id`, `workout_plan_id` (nullable), `diet_plan_id` (nullable), `assigned_by`, `start_date`, `end_date`, `is_active`.
17. **`member_progress_logs`**: `id`, `gym_id`, `member_id`, `logged_at`, `weight_kg`, `body_fat_pct`, `measurements` (jsonb), `notes`.

### F. CRM, WhatsApp, Inventory & Expenses
18. **`enquiries`**: `id`, `gym_id`, `branch_id`, `full_name`, `phone`, `email`, `source` (`walk_in`, `phone`, `instagram`, `referral`, `marketplace`), `stage` (`new`, `contacted`, `trial_scheduled`, `negotiation`, `converted`, `lost`), `assigned_to` (FK `profiles`), `next_follow_up_at`, `notes`, `converted_member_id` (nullable).
19. **`whatsapp_templates`** & **`whatsapp_logs`**: `gym_id`, `member_id`/`enquiry_id`, `template_key`, `recipient_phone`, `opt_in_verified` (boolean), `provider_message_id`, `status` (`queued`, `sent`, `delivered`, `failed`), `error_message`.
20. **`products`** & **`stock_movements`**: `gym_id`, `branch_id`, `sku`, `name`, `category`, `cost_price`, `selling_price`, `stock_qty`, `low_stock_threshold`; movements track `sale`, `restock`, `adjustment` with `delta` and `reference_invoice_id`.
21. **`expenses`**: `id`, `gym_id`, `branch_id`, `category`, `title`, `amount`, `expense_date`, `receipt_path` (private storage), `recorded_by`.

### G. Platform, Audit & Marketplace
22. **`audit_logs`**: `id`, `gym_id` (nullable for platform events), `actor_id`, `action` (e.g., `payment.verified`, `role.changed`, `member.deleted`), `entity_type`, `entity_id`, `metadata` (jsonb), `ip_address`, `created_at`. Append-only (no `UPDATE`/`DELETE` via RLS).
23. **`marketplace_listings`**: `id`, `gym_id` (unique), `is_published`, `headline`, `description`, `city`, `area`, `amenities` (text[]), `gallery_paths` (text[]), `starting_price`, `latitude`, `longitude`.
24. **`saas_subscriptions`**: `id`, `gym_id`, `plan_tier`, `status`, `current_period_end`, `quotas` (jsonb).

---

## 4. Row Level Security (RLS) Strategy

Helper SQL functions (marked `STABLE SECURITY DEFINER SET search_path = public`):
- `auth_gym_ids()`: returns `gym_id`s where `user_id = auth.uid()` and `status = 'active'`.
- `has_gym_role(target_gym_id uuid, allowed_roles text[])`: checks `gym_users`.
- `can_access_branch(target_gym_id uuid, target_branch_id uuid)`: returns `true` if user has `gym_owner` or `branch_id IS NULL` in `gym_users`, or `branch_id = target_branch_id`.
- `is_meru_super_admin()`: checks `profiles.is_super_admin = true`.

**Policy Pattern:**
- **Staff/Owner tables (`enquiries`, `expenses`, `products`, `audit_logs`):** `SELECT/INSERT/UPDATE` restricted to `has_gym_role(gym_id, ARRAY['gym_owner','branch_manager','staff'])` + `can_access_branch`.
- **Member-readable tables (`members`, `member_subscriptions`, `invoices`, `attendance_logs`, `member_fitness_assignments`, `member_progress_logs`):** Staff access via `has_gym_role`, plus `member` self-access where `member.user_id = auth.uid()`.
- **Marketplace (`marketplace_listings`):** Public `SELECT` only when `is_published = true` and parent `gyms.status = 'active'`.
- **Indexes:** Composite indexes on `(gym_id, status)`, `(gym_id, branch_id, created_at DESC)`, `(gym_id, phone)`, and `(gym_id, end_date)` for fast expiring-member queries.
