# GYMFOX — Product Requirements Document (PRD)

**Product Name:** GYMFOX (Gym Management OS)  
**Parent Company:** MERU Technologies  
**Tagline:** Manage Members. Automate Operations. Grow Your Gym.  
**Document Version:** 1.0 (Planning Phase)

---

## 1. Executive Summary & Vision

GYMFOX is a multi-tenant, mobile-first SaaS Operating System built for gym owners, fitness studios, personal trainers, and gym members. It replaces fragmented spreadsheets, manual attendance registers, and disconnected billing tools with a unified, international-standard platform that remains affordable for independent gyms while scaling cleanly to multi-branch fitness chains.

### Core Product Goals
1. **Operational Simplicity:** Minimal clicks for daily front-desk tasks (check-in, renewal, enquiry follow-up, payment recording).
2. **Financial Clarity:** Real-time, accurate visibility into revenue, dues, expenses, and plan performance—with zero fake payment confirmations.
3. **Tenant Isolation & Trust:** Strict data isolation per gym organization, role-based access control, and auditability across every action.
4. **Mobile-First Experience:** Responsive web app + Progressive Web App (PWA) architecture serving both busy gym staff on tablets/phones and members on the gym floor.

---

## 2. Target Personas & Roles

| Persona | Role Key | Primary Goals | Primary Interface |
| :--- | :--- | :--- | :--- |
| **MERU Platform Admin** | `super_admin` | Onboard/suspend gyms, manage SaaS tiers, monitor platform health & audit logs | MERU Super Admin Console |
| **Gym Owner** | `gym_owner` | Full visibility across all branches, financials, staff, settings, and growth | Desktop Dark-Sidebar Dashboard / Mobile |
| **Branch Manager** | `branch_manager` | Day-to-day branch operations, staff, inventory, CRM, and local reports | Desktop / Tablet Dashboard |
| **Front Desk / Staff** | `staff` | Fast QR/manual check-in, new member onboarding, enquiry logging, POS/payments | Tablet / Desktop Quick Actions |
| **Trainer** | `trainer` | View assigned members, build workout & diet plans, track member progress/sessions | Mobile PWA / Desktop |
| **Gym Member** | `member` | QR check-in, view active plan & invoices, follow workout/diet plans, log progress, book sessions | Mobile PWA (Bottom Nav) |

---

## 3. Application Modules & Functional Scope

### Module 1: Authentication
- Email/password login, mobile/email OTP or magic link, and Google OAuth via Supabase Auth.
- Password reset flow, session refresh, and role/tenant-aware post-login routing (e.g., `member` -> Member App, `gym_owner` -> Owner Dashboard, `super_admin` -> MERU Console).
- Strict separation between unauthenticated marketing/auth routes and protected tenant routes.

### Module 2: Gym Onboarding
- Guided multi-step wizard for newly registered gym owners:
  1. **Organization Profile:** Gym name, logo upload, contact email/phone, country/currency (e.g., INR, USD), timezone.
  2. **First Branch Setup:** Branch name, address, operating hours.
  3. **Initial Membership Plans:** Quick-create standard plans (Monthly, Quarterly, Half-Yearly, Yearly) or custom plans.
  4. **Team Invites (Optional):** Invite branch managers or trainers via email.
- Creates tenant record, default branch, owner membership, and seeds default categories.

### Module 3: Owner Dashboard
- **KPI Summary Cards:** Total Active Members, New Members (period), Period Revenue (currency-formatted), Attendance Rate (%). Each shows period-over-period delta.
- **Membership Trend Chart:** Area/line chart showing active member growth over selectable timeframes (This Month, Last 6 Months, This Year).
- **Plan Overview Donut Chart:** Distribution of active members across plans with center total.
- **Recent Members & Recent Payments Feeds:** Real-time lists with status badges and quick navigation.
- **Branch Filter:** Switch between "All Branches" (consolidated) or a specific branch.

### Module 4: Member Management
- Searchable, filterable member directory (Active, Expiring Soon, Expired, Frozen, Inactive).
- Complete member profile: personal details, photo, emergency contact, health/PAR-Q notes, assigned branch, assigned trainer, membership history, attendance history, and invoices.
- Actions: Add member, assign/renew plan, freeze/unfreeze membership, transfer branch, bulk CSV import/export.

### Module 5: Membership Plans
- Create/edit plans with name, duration (days/months), price, setup/registration fee, freeze allowance, branch scope (single branch vs. all-branch access), and included perks (e.g., PT sessions, group classes).
- Archive plans without breaking historical subscriptions or invoices.

### Module 6: Payments & Invoices
- **Subscription & POS Billing:** Record cash/card/bank/UPI payments with receipt numbers and generate downloadable/printable invoices.
- **Online / Webhook-Verified Payments:** Integration-ready payment intents (Razorpay/Stripe/UPI gateway) where payment status transitions to `paid` **only** upon server-side cryptographic webhook verification—never from client-side callbacks.
- **Dues & Renewals:** Track pending/overdue balances, partial payments, and automated renewal reminders.

### Module 7: Attendance & QR Check-In
- **Member QR Pass:** Rotating or signed QR token displayed in the Member PWA.
- **Check-In Kiosk / Staff Scanner:** Camera QR scan or quick search/RFID code entry with instant validation (Active vs. Expired/Frozen alert sound/visual).
- **Attendance Analytics:** Daily footfall, peak hours, member attendance rate, and streak tracking.

### Module 8: Trainer Management
- Trainer profiles, certifications, specializations, branch assignments, and working hours.
- Assign members to trainers for personal training or general guidance.
- Track PT session logs and configurable commission/payout summaries.

### Module 9: Workout & Diet Plans
- Reusable exercise & meal libraries + custom plan builder.
- **Workout Plans:** Day-wise splits (e.g., Chest & Triceps), exercises, sets, reps, rest intervals, and video/form notes.
- **Diet Plans:** Meal slots (Breakfast, Lunch, Pre/Post-Workout, Dinner), food items, calories, and macro targets.
- Assign templates to individual members with start/end dates and adherence tracking.

### Module 10: Enquiry CRM
- Lead capture from walk-ins, phone calls, social media, referrals, and the Gym Discovery Marketplace.
- Pipeline stages: `New` -> `Contacted` -> `Trial Scheduled` -> `Negotiation` -> `Converted` / `Lost`.
- Follow-up task reminders, notes log, and one-click "Convert to Member" workflow.

### Module 11: WhatsApp Automation
- Provider-agnostic WhatsApp Business API adapter (e.g., Meta Cloud API / Twilio / Gupshup).
- Opt-in consent tracking per member/lead.
- Event-driven & scheduled templates: Welcome message, Payment receipt, Expiry reminder (7/3/1 days), Birthday wishes, Enquiry follow-up.
- Delivery status logs, retry queue, and per-tenant rate limiting.

### Module 12: Inventory Management
- Product catalog for supplements, apparel, accessories, and beverages (SKU, cost price, selling price, tax rate, stock quantity, low-stock threshold).
- Branch-level stock tracking, stock-in/adjustment logs, low-stock alerts, and direct POS sale linking to Member/Walk-in invoices.

### Module 13: Expenses & Financial Reports
- Expense logging by category (Rent, Utilities, Salaries, Equipment Maintenance, Marketing, Inventory Restock) with receipt attachment in private storage.
- Financial reports: Revenue vs. Expenses (P&L), Tax/GST summary, Payment method breakdown, Trainer payouts, and CSV/PDF export.

### Module 14: Multi-Branch Management
- Create and manage multiple physical locations under one gym organization.
- Branch-specific settings, staff roles, inventory, and attendance.
- Consolidated organization-wide reporting for `gym_owner` and strict branch-scoped views for `branch_manager` / `staff`.

### Module 15: MERU Super Admin
- Platform-level control plane for MERU Technologies operators (`super_admin` only):
  - Tenant directory, onboarding approvals, suspension/reactivation.
  - SaaS subscription plans & usage quotas (branches, members, WhatsApp credits).
  - Global feature flags and system-wide audit/error monitoring.

### Module 16: Member Application (PWA)
- Mobile-first interface with bottom navigation (`Home`, `Workouts`, `Progress`, `Profile`):
  - **Home:** Greeting, Today's Workout highlight card, quick-action grid (My Plan, Attendance/QR, Workouts, Diet Plan, Progress, Bookings).
  - **Workouts & Diet:** Interactive daily checklists and exercise details.
  - **Progress:** Weight, body measurements, PRs, and attendance streaks.
  - **Profile:** Membership status, invoice history, notification preferences, branch info.

### Module 17: AI Business Assistant
- Tenant-scoped assistant for owners/managers to ask natural-language operational questions (e.g., *"Which members are likely to churn this week?"*, *"Summarize revenue vs last month"*, *"Draft a win-back WhatsApp message"*).
- **Guardrails:** Executes only parameterized, RLS-enforced read queries/aggregations; never exposes cross-tenant data or raw PII to external models unnecessarily; never performs destructive writes without explicit user confirmation.

### Module 18: Gym Discovery Marketplace
- Public, opt-in directory where gyms can publish a verified storefront (photos, amenities, operating hours, transparent plan pricing, location).
- Prospective members can search/filter gyms by city/area/amenities and submit a **Free Trial / Enquiry** request that routes directly into that gym's Enquiry CRM.

---

## 4. Non-Functional Requirements

- **Performance:** First Contentful Paint < 1.5s on 4G mobile; paginated/virtualized tables for 10,000+ members.
- **Availability & Offline Resilience:** PWA shell caching for Member QR pass and active workout view even on weak gym-floor Wi-Fi.
- **Accessibility:** WCAG 2.1 AA color contrast, keyboard-navigable forms/dialogs, semantic ARIA labels.
- **Localization Readiness:** Configurable currency symbol/formatting (`Intl.NumberFormat`), timezone-aware dates, and clean string structure for future i18n.
- **No Unapproved Side Effects:** No fake payment confirmations, no hardcoded secrets, and full audit trail on financial/role mutations.
