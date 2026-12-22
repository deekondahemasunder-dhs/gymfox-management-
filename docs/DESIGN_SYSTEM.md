# GYMFOX — Design System Specification

**Brand:** GYMFOX (Gym Management OS) — *A product by MERU Technologies*  
**Reference:** Derived from the approved GYMFOX Brand & UI Reference Sheet.  
**Notice:** Never use the registered trademark symbol (`®`) anywhere in UI, metadata, or documentation.

---

## 1. Visual Direction & Principles

1. **Precision Over Flash:** Clean, high-contrast SaaS surfaces (`#FFFFFF` cards on `#F1F5F9` canvas) paired with an authoritative dark `#0B1220` navigation sidebar on desktop.
2. **Energetic Brand Accent:** `#FF6A00` (Fox Orange) is reserved for primary CTAs, active navigation states, key chart lines, and brand focal points—never overused as large noisy backgrounds.
3. **Scannable Metrics:** Large, tabular-numeral (`tabular-nums`) financial and membership KPIs with clear positive/negative trend indicators.
4. **Minimal Clicks:** Frequent operations (Check-In, Add Member, Record Payment, Log Enquiry) are accessible within 1–2 clicks from the top bar or dashboard.
5. **No Generic AI Clutter:** Avoid gratuitous gradients, glowing neon cards, or decorative animations. Motion is subtle, purposeful, and respects `prefers-reduced-motion`.
6. **Complete UI States:** Every data view must implement **Loading** (skeletons matching card/table geometry), **Empty** (clear icon, explanation, primary CTA), and **Error** (actionable retry state) views.

---

## 2. Color Tokens

### Core Brand & Surface Palette
| Token | Hex | CSS Variable | Usage |
| :--- | :--- | :--- | :--- |
| **Fox Orange (Primary)** | `#FF6A00` | `--primary` | Primary buttons, active sidebar pill, active mobile tab, primary chart stroke |
| **Fox Orange Hover** | `#E55F00` | `--primary-hover` | Hover state for primary interactive elements |
| **Fox Orange Tint** | `#FFF3EB` | `--primary-tint` | Subtle icon badge backgrounds, soft highlights |
| **Midnight (Secondary)** | `#0B1220` | `--secondary` | Desktop sidebar background, dark splash screen, primary headings |
| **Midnight Elevated** | `#162033` | `--secondary-elevated` | Sidebar hover states, dark-mode cards |
| **Soft Grey (Background)** | `#F1F5F9` | `--background` | Main dashboard canvas |
| **White (Surface)** | `#FFFFFF` | `--surface` | Cards, modals, tables, mobile auth/home surfaces |
| **Border Subtle** | `#E2E8F0` | `--border` | Card borders, table dividers, input outlines |

### Typography & Semantic Colors
| Token | Hex | Usage |
| :--- | :--- | :--- |
| **Text Primary** | `#0F172A` | Headings, KPI values, primary table cells |
| **Text Secondary** | `#475569` | Subtitles, labels, secondary metadata |
| **Text Muted** | `#94A3B8` | Placeholders, timestamps, disabled text |
| **Success** | `#16A34A` (tint `#DCFCE7`) | Active status badges, positive trends (`+5.2%`), verified payments |
| **Warning** | `#D97706` (tint `#FEF3C7`) | Expiring soon, low inventory stock, pending dues |
| **Danger** | `#DC2626` (tint `#FEE2E2`) | Expired, failed payment, destructive actions, notification dot |
| **Info** | `#2563EB` (tint `#DBEAFE`) | New members, trial scheduled, informational badges |

### Optional Dark Theme Tokens
- Canvas: `#060B14`, Surface: `#0B1220`, Elevated Surface: `#131C2E`, Border: `#1E293B`, Text Primary: `#F8FAFC`, Text Secondary: `#94A3B8`. Primary `#FF6A00` remains consistent with adjusted tint opacity (`rgba(255, 106, 0, 0.14)`).

---

## 3. Typography

- **Font Family:** `Inter`, system-ui, -apple-system, sans-serif (loaded via `next/font/google`).
- **Weights:** Regular (`400`), Medium (`500`), SemiBold (`600`), Bold (`700`).

| Role | Size / Line Height | Weight | Notes |
| :--- | :--- | :--- | :--- |
| **Page Title** | `24px / 32px` | `700` | Greeting / view header (`Good Morning, Admin`) |
| **KPI Value** | `28px / 34px` | `700` | `font-variant-numeric: tabular-nums` |
| **Section Heading** | `18px / 24px` | `600` | Card titles (`Membership Trend`, `Plan Overview`) |
| **Body Default** | `14px / 20px` | `400` | Forms, table rows, descriptions |
| **Label / Caption** | `12px / 16px` | `500` | KPI labels, status pills, timestamps |

---

## 4. Layout & Navigation Architecture

### Desktop Shell (`>= 1024px`)
- **Fixed Left Sidebar (`256px` width, `#0B1220`):**
  - Top: `GYMFOX` logo + `GYM MANAGEMENT OS` + Branch Switcher dropdown (when multi-branch).
  - Nav List: Rounded `8px` items; active item uses solid `#FF6A00` fill with white text/icon.
  - Bottom: `MERU Technologies` attribution badge + theme toggle / collapse option.
- **Top Header (`64px` height):**
  - Left: Page title & contextual subtitle (or breadcrumbs).
  - Right: Global quick-search / command trigger, Period selector or Quick Action (`+ Add Member` / `QR Check-In`), Notifications bell, User profile menu.
- **Content Area (`#F1F5F9`):** Max-width `1440px`, `24px` padding, `20px`–`24px` grid gaps.

### Mobile & Tablet Shell (`< 1024px`)
- **Staff / Owner Mobile:** Collapsible slide-over drawer for full navigation + sticky top bar with quick check-in action.
- **Member PWA Mobile:**
  - Clean `#FFFFFF` / `#F8FAFC` top header with avatar, greeting (`Hi, Sandeep`), role subtitle (`Member`), and notification bell.
  - Featured dark `#0B1220` hero card for "Today's Workout" with `#FF6A00` CTA button.
  - 2-column quick-action tile grid (`My Plan`, `Attendance`, `Workouts`, `Diet Plan`, `Progress`, `Bookings`).
  - **Sticky Bottom Navigation Bar (`64px` + safe-area-inset-bottom):** 4–5 items (`Home`, `Workouts`, `Progress`, `Profile`) with `#FF6A00` active icon/label.

---

## 5. Component Standards (shadcn/ui + Tailwind + Lucide)

- **Cards:** `bg-white rounded-xl border border-slate-200/80 shadow-xs p-5`.
- **Buttons:**
  - Primary: `bg-[#FF6A00] hover:bg-[#E55F00] text-white font-medium rounded-lg h-10 px-4`.
  - Secondary/Outline: `border border-slate-200 bg-white hover:bg-slate-50 text-slate-900 rounded-lg h-10 px-4`.
- **Status Pills:** `inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium` (e.g., `Active` in green tint, `Expiring` in amber tint, `Expired` in red tint).
- **Icons:** `lucide-react` (`strokeWidth={1.75}`), `18px`–`20px` in nav/buttons, `20px`–`24px` inside `40px` tinted square/circle KPI badges.
- **Centralized Branding Config:** All brand strings, logos, taglines, and default theme tokens live in `src/config/brand.ts` so no brand literal is scattered across components.
