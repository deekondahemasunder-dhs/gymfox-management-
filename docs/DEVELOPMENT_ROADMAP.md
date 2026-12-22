# GYMFOX — Development Roadmap

**Methodology:** Phase-wise delivery with explicit approval gates, automated checks (`lint`, `typecheck`, `build`, tests), and browser responsiveness verification after each UI phase.

---

## Git & Environment Rules
- **Repository Isolation:** GYMFOX lives in its own dedicated repository, completely separate from the ARK project.
- **Branching Strategy:** `main` is protected; every phase/feature uses a dedicated feature branch (e.g., `feat/phase-1-foundation`) and merges via review—never direct commits to `main`.
- **Secrets Hygiene:** `.env.local` is gitignored; only `.env.example` with placeholder keys is committed. No deployment without explicit founder approval.

---

## Phase-Wise Milestones

### Phase 1: Project Foundation, Design System & Database Core
- Initialize Next.js App Router (TypeScript strict), Tailwind CSS, `shadcn/ui`, `lucide-react`, `zod`, `react-hook-form`, and PWA manifest/icons.
- Implement centralized brand config (`src/config/brand.ts`), Inter typography, color tokens (`#FF6A00`, `#0B1220`, `#F1F5F9`, `#FFFFFF`), and reusable `GymFoxLogo`, `LoadingSkeleton`, `EmptyState`, `ErrorState`.
- Create initial Supabase migrations: `profiles`, `gyms`, `branches`, `gym_users`, `audit_logs`, and core RLS helper functions.
- **Verification:** `lint`, `typecheck`, `build`, and responsive shell preview.

### Phase 2: Authentication & Gym Onboarding
- Implement Supabase Auth (`/login`, `/signup`, `/forgot-password`, Google OAuth callback, role-aware middleware).
- Build the Login & Welcome screens matching the GYMFOX reference UI.
- Build the multi-step Gym Onboarding Wizard (Gym profile, first branch, initial plans, team invites).
- **Verification:** Auth flow E2E check, RLS isolation test for newly onboarded tenants, mobile/desktop preview.

### Phase 3: Owner Dashboard, Members & Membership Plans
- Build Desktop Dark Sidebar + Clean Light Dashboard shell and Mobile drawer/nav.
- Implement Owner Dashboard: 4 KPI cards, Membership Trend area chart, Plan Overview donut chart, Recent Members, Recent Payments.
- Build Membership Plans CRUD and Member Management (directory, profile view, add/edit, freeze/unfreeze, CSV import/export).
- **Verification:** `lint`, `typecheck`, `build`, unit tests for subscription date/status calculations, browser preview.

### Phase 4: Payments, Invoices & Attendance (QR Check-In)
- Implement Invoices & Payments (manual cash/card/UPI recording, printable/PDF invoice view, dues tracking, webhook-ready online payment structure).
- Implement Attendance & QR Check-In (Member rotating/signed QR pass, Staff QR scanner/kiosk mode, attendance logs & rate analytics).
- **Verification:** Idempotency & webhook signature unit tests, QR validation tests, responsive UI check.

### Phase 5: Trainers, Workout & Diet Plans + Member PWA
- Build Trainer Management (profiles, specializations, member assignments, session/commission tracking).
- Build Workout & Diet Plan builders + template libraries.
- Build the Member Application PWA (`/app/home`, `/app/workouts`, `/app/progress`, `/app/profile`) with mobile bottom navigation matching the reference UI.
- **Verification:** Offline QR/workout PWA check, mobile viewport responsiveness verification.

### Phase 6: Enquiry CRM, WhatsApp Automation & Inventory
- Build Enquiry CRM pipeline (`New` -> `Converted`) with follow-up reminders and 1-click member conversion.
- Build WhatsApp Automation module (provider adapter, opt-in consent, templates, rate-limited queue, delivery logs).
- Build Inventory Management (products, branch stock levels, low-stock alerts, POS invoice integration).
- **Verification:** Rate limiter & CRM conversion tests, UI checks.

### Phase 7: Expenses, Financial Reports & Multi-Branch
- Build Expenses module with private storage receipt uploads.
- Build Financial Reports (P&L, revenue vs. expenses, tax summary, CSV exports).
- Complete Multi-Branch Management (branch switcher, branch-scoped RBAC, consolidated vs. per-branch analytics).
- **Verification:** Multi-branch RLS boundary tests, report calculation unit tests.

### Phase 8: MERU Super Admin, AI Business Assistant & Marketplace
- Build MERU Super Admin Console (`/meru/*`) for tenant management, SaaS plans, and platform audit logs.
- Build AI Business Assistant with strict RLS-scoped aggregations and prompt guardrails.
- Build Gym Discovery Marketplace (`/explore`) with public storefront listings and trial enquiry routing into CRM.
- **Verification:** Full security audit, cross-tenant penetration checks, production build & performance audit.
