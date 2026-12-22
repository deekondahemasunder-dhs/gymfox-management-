# GYMFOX — System Architecture

**Architecture Style:** Multi-Tenant Modular Monolith  
**Framework:** Next.js App Router (TypeScript `strict: true`)  
**Backend & Data:** Supabase (PostgreSQL + RLS, Auth, Storage)

---

## 1. Architectural Principles

1. **Modular Monolith:** Domain modules live under `src/modules/<domain>` with clear internal boundaries (`types`, `schemas`, `services`, `actions`, `components`). Modules communicate through well-defined service interfaces rather than reaching into each other's raw SQL queries.
2. **Separation of Concerns:**
   - **Presentation (`src/app`, `src/components`, `src/modules/*/components`):** Pure UI, React Hook Form bindings, optimistic/loading/error states. Zero direct database calls.
   - **Application / Validation (`src/modules/*/actions`, `src/app/api/*`):** Auth session verification, RBAC check, Zod input validation, rate limiting, audit logging.
   - **Domain / Data Access (`src/modules/*/services`):** Business rules and parameterized Supabase queries/RPCs.
3. **Defense-in-Depth Multi-Tenancy:** Every tenant-owned table carries `gym_id` (and `branch_id` where branch-scoped). Authorization is enforced **both** in TypeScript server guards and in PostgreSQL Row Level Security (RLS).
4. **Centralized Brand Configuration:** `src/config/brand.ts` holds GYMFOX identity, colors, tagline, and MERU Technologies attribution.

---

## 2. Scalable Folder Structure

```text
gymfox/
├── docs/                           # Product, Architecture, DB, Design, Security, Roadmap
├── public/
│   ├── icons/                      # PWA icons (Primary dark & Light fox icons)
│   ├── manifest.webmanifest        # PWA manifest
│   └── sw.js                       # Service worker (offline shell + QR cache)
├── supabase/
│   ├── config.toml
│   ├── migrations/                 # Sequential SQL migrations (tables, indexes, RLS, RPCs)
│   └── seed.sql                    # Non-prod development seed data
├── src/
│   ├── app/
│   │   ├── (marketing)/            # Public landing & Gym Discovery Marketplace (/explore)
│   │   ├── (auth)/                 # /login, /signup, /forgot-password, /auth/callback
│   │   ├── (onboarding)/           # /onboarding (multi-step gym setup wizard)
│   │   ├── (dashboard)/            # Owner / Manager / Staff / Trainer desktop & mobile shell
│   │   │   ├── dashboard/          # Owner KPIs & charts
│   │   │   ├── members/            # Member directory, profiles, import
│   │   │   ├── plans/              # Membership plans
│   │   │   ├── payments/           # Invoices, transactions, dues
│   │   │   ├── attendance/         # QR scanner kiosk & logs
│   │   │   ├── trainers/           # Trainer profiles & payouts
│   │   │   ├── workouts/           # Workout & diet plan builders
│   │   │   ├── crm/                # Enquiry CRM pipeline
│   │   │   ├── whatsapp/           # WhatsApp templates & automation logs
│   │   │   ├── inventory/          # Products, stock, POS
│   │   │   ├── reports/            # Expenses, P&L, tax exports
│   │   │   ├── branches/           # Multi-branch management
│   │   │   ├── assistant/          # AI Business Assistant
│   │   │   └── settings/           # Gym profile, team, billing, marketplace listing
│   │   ├── (member)/               # Member PWA (/app/home, /app/workouts, /app/progress, /app/profile)
│   │   ├── (super-admin)/          # MERU Super Admin (/meru/tenants, /meru/subscriptions, /meru/audit)
│   │   ├── api/
│   │   │   ├── webhooks/           # Payment gateway & WhatsApp webhooks (signature-verified)
│   │   │   ├── health/             # Healthcheck endpoint
│   │   │   └── cron/               # Scheduled expiry reminders & aggregations (secret-protected)
│   │   ├── layout.tsx
│   │   └── globals.css
│   ├── config/
│   │   ├── brand.ts                # Centralized GYMFOX & MERU Technologies config
│   │   ├── navigation.ts           # Role-filtered sidebar & mobile bottom nav items
│   │   └── permissions.ts          # RBAC permission matrix
│   ├── lib/
│   │   ├── supabase/
│   │   │   ├── client.ts           # Browser client (anon key only)
│   │   │   ├── server.ts           # Server Component / Action cookie-aware client
│   │   │   └── admin.ts            # Service-role client (server-only, restricted to webhooks/super-admin)
│   │   ├── auth/
│   │   │   ├── session.ts          # getCurrentSession(), requireAuth(), requireRole()
│   │   │   └── tenant.ts           # resolveActiveGym(), resolveActiveBranch()
│   │   ├── security/
│   │   │   ├── rate-limit.ts       # Sliding-window rate limiter
│   │   │   ├── audit.ts            # Structured audit_logs writer
│   │   │   └── sanitize.ts         # Safe formatting & CSV/HTML escaping
│   │   └── utils.ts                # Currency, date, cn() helpers
│   ├── components/
│   │   ├── ui/                     # shadcn/ui primitives
│   │   ├── brand/                  # GymFoxLogo, AppIcon, MeruBadge
│   │   ├── layout/                 # DesktopSidebar, TopBar, MobileBottomNav, BranchSwitcher
│   │   └── feedback/               # LoadingSkeleton, EmptyState, ErrorState
│   └── modules/                    # Domain modules (auth, onboarding, members, plans, billing,
│                                   # attendance, trainers, fitness-plans, crm, whatsapp,
│                                   # inventory, reports, branches, super-admin, ai-assistant, marketplace)
│       └── <module>/
│           ├── types.ts
│           ├── schemas.ts          # Zod schemas
│           ├── services.ts         # Server-side DB/business logic
│           ├── actions.ts          # Next.js Server Actions ('use server')
│           └── components/         # Feature UI components
└── tests/                          # Unit, integration, and E2E tests
```

---

## 3. Request & Data Flow

1. **Middleware (`src/middleware.ts`):** Refreshes Supabase Auth cookies on every request and enforces coarse route-group protection (`/dashboard/*`, `/app/*`, `/meru/*`, `/onboarding`).
2. **Server Components & Server Actions:** Call `requireAuth()` and `requirePermission(permission)` which resolve the user's `gym_id`, `branch_id`, and `role` from the `gym_users` table (never trusting client-supplied `gym_id` or `role`).
3. **Database Execution:** Queries execute via the user-scoped Supabase server client so PostgreSQL RLS automatically filters rows to the authenticated user's `gym_id` (and `branch_id` if branch-restricted).
4. **Webhooks & Cron:** External webhooks (`/api/webhooks/payments`, `/api/webhooks/whatsapp`) verify cryptographic HMAC signatures before invoking `admin.ts` (service role) to update payment/delivery state idempotently.

---

## 4. Progressive Web App (PWA) Architecture

- **Installable App:** `manifest.webmanifest` with GYMFOX Primary (`#0B1220`) and Light (`#FFFFFF`) icons, `display: standalone`, `theme_color: #0B1220`, `background_color: #F1F5F9`.
- **Service Worker:** Caches static app shell assets and provides an offline fallback for the Member QR Pass and active day's workout summary. Never caches sensitive financial/admin API responses.
