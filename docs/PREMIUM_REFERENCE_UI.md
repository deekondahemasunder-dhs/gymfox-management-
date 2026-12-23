# GYMFOX premium reference UI

The design uses the attached GYMFOX reference for composition, typography, color and service icon treatment. The existing GYMFOX mark and wordmark remain in use. All three photographic WebP assets were created with the built-in image generation tool and optimized with Sharp.

| Asset | Generation brief |
| --- | --- |
| `public/images/premium-athlete.webp` | Wide editorial gym photograph, South Asian athlete and training towel on the far right, dark space on the left, orange gym lighting with steel-blue shadows. |
| `public/images/premium-splash.webp` | Portrait gym campaign photograph, athlete silhouette from behind, orange rim light, industrial gym and barbell, dark central space for the logo. |
| `public/images/premium-gym.webp` | Wide interior photograph of a premium gym at night, with benches, racks, amber architectural lights and a darker left side. |

## What changed

- `src/app/globals.css`, `src/app/premium.css`, shared layout and dialog components now supply light and dark surfaces, active navigation, focus treatments, safe-area spacing, responsive dialogs, and reduced-motion support.
- `src/app/(auth)/welcome/page.tsx`, `src/modules/auth/components/auth-shell.tsx`, and `src/components/brand/brand-intro.tsx` provide the cinematic welcome, consistent auth forms and the mobile intro. The first dashboard visit in a tab starts the photo, fox, wordmark and greeting sequence. It fades after two seconds while the page stays available.
- `src/app/(dashboard)/dashboard/page.tsx` and `src/modules/dashboard/` provide the owner poster, period and branch controls, mobile services, revenue and membership charts, recent attendance, renewals, payments, and pending invoices. Financial amounts come from verified payments and unpaid invoice balances. Percentage growth appears only when the previous comparison period has verified revenue.
- `src/modules/dashboard/poster-actions.ts` saves owner-managed photos to the existing private Storage bucket at a gym-scoped path. It accepts still JPEG, PNG and WebP up to 900 KB and normalizes them to WebP server-side. Existing device-only poster settings are not transferred. Owners can choose the defaults or upload and preview a new image.
- `src/app/(dashboard)/members/page.tsx` and `src/modules/members/components/members-manager.tsx` wire the Add Member and upcoming renewals shortcuts. `src/app/(dashboard)/reports/page.tsx` and the existing reports module expose real current-month expenses within the user's authorized branch scope.
- `src/modules/attendance/` and `src/app/api/attendance/` reuse existing QR generation, revocation and server-authoritative check-in. The redesigned print poster uses the platform brand, a real QR and an inline PDF option. The success surface only appears after the server confirms an attendance result and respects reduced motion.
- `src/app/(member)/app/` and `src/modules/members/member-workspace.ts` display linked membership, plan pricing, attendance summary, assigned workouts and verified payments. The member screens use the same RLS-controlled database as the owner workspace.
- `src/modules/notifications/`, both notification routes, and the WhatsApp page add cards from existing database records, on-device read and preference state, and manual prefilled WhatsApp links. The links open WhatsApp for the operator to review and send.

## Preview

Run `npm install` only if dependencies are missing, then run `npm run dev` from the worktree. Open `/welcome` for the cinematic landing and `/dashboard` for the owner workspace. Use an authorized isolated Supabase environment to verify real data and `/app/home` for a linked member. For a local UI preview with empty dashboard data, set `GYMFOX_PREVIEW_MODE=1` before starting the development server without Supabase environment variables.

## Backend dependencies and limitations

- The live inventory found migrations through `0009`. QR issue, QR downloads and check-in depend on `0012`. Scoped attendance history, Realtime and monthly attendance metrics also require `0013`. No hosted migrations or deployment were performed for this feature.
- Owner poster uploads reuse existing Storage RLS. The signed custom photo is shown to the owner. Staff see a default photo where current bucket policies restrict gym-level objects. A shared poster for all branch roles would need an approved policy design.
- Notification preferences and read states stay on the current device. FCM, server-side scheduling, cross-device read receipts and paid WhatsApp delivery need separate backend work. Notification cards reflect current operational records.
- Dashboard financial and membership analytics use bounded, scoped reads with the existing schema. Totals become unavailable if a dataset exceeds 5,000 rows across the requested windows. Production-scale aggregation should move into reviewed database functions. Reports show branch-filtered expenses and withhold branch-level P&L until branch-specific revenue aggregation is available.
- Membership renewal shortcuts open the expiring member list. Automatic renewals, a configurable attendance goal, and owner workout assignment administration remain separate work. Existing preview-only modules such as Inventory, Branches and the owner Workouts manager retain their current release state.
- The poster uses shared motivational copy. Each gym's authenticated name, greeting and branch appear separately. The attendance UI supports the existing printed QR flow. Geofenced and rotating codes remain separate work.
- The current branch carries earlier local application and migration work already present in this worktree. This redesign did not change database migrations.

## Browser verification

- Chromium dashboard layout checks passed at 360, 390, 430, 768, 1024 and 1440 CSS pixels. The mobile service targets measured at least 44 CSS pixels in both dimensions. The All Services dialog opened and dismissed by keyboard, and the Add Member shortcut opened the existing enrollment form.
- The axe-core scan found zero violations in its selected WCAG 2 and 2.1 A/AA rules on the owner preview at 390 and 1440 pixels in light and dark themes after the light-theme wordmark contrast correction. This scan covers the tested pages and states.
- The isolated Supabase fixture verified authenticated workspace and branch filters, the owner poster upload and reload, once-per-session motion and reduced motion, QR PDF and PNG delivery, a server-confirmed member check-in, linked member home, and notification read-state persistence. A cold development request timed out during check-in. A fresh fixture on the warmed route returned HTTP 201 and displayed the confirmed member, gym, branch and timestamp.
- Baseline screenshots used the existing preview data. The redesigned dashboard screenshots use synthetic records in the isolated database. The production application queries actual tenant records.

## Command results

| Command | Result |
| --- | --- |
| `npm run lint` | Passed. |
| `npm run typecheck` | Passed. |
| `npm test` | 38 passed, zero failures, one opt-in test skipped by default. |
| Printed attendance integration with isolated staging enabled | Passed separately. The suite verified tenant rejection, QR revocation, 12 concurrent scans yielding one visit, and idempotent retry. |
| `npm run build` | Passed. |
| `git diff --check` | Passed. |
