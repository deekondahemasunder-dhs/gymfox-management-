import type { GymRole } from "@/lib/auth/session";

export type NavIconKey =
  | "overview"
  | "members"
  | "plans"
  | "attendance"
  | "payments"
  | "trainers"
  | "enquiries"
  | "marketing"
  | "whatsapp"
  | "inventory"
  | "reports"
  | "expenses"
  | "support"
  | "branches"
  | "settings"
  | "permissions"
  | "subscription";

export interface NavItem {
  label: string;
  href: string;
  iconKey: NavIconKey;
  allowedRoles: GymRole[];
}

export interface NavGroup {
  section: "WORKSPACE" | "GROWTH" | "OPERATIONS" | "SETTINGS";
  items: NavItem[];
}

const ALL_STAFF: GymRole[] = ["gym_owner", "branch_manager", "staff", "trainer"];
const MANAGERS_AND_STAFF: GymRole[] = ["gym_owner", "branch_manager", "staff"];
const OWNERS_AND_MANAGERS: GymRole[] = ["gym_owner", "branch_manager"];
const OWNERS_ONLY: GymRole[] = ["gym_owner"];

export const DASHBOARD_NAV_GROUPS: NavGroup[] = [
  {
    section: "WORKSPACE",
    items: [
      { label: "Dashboard", href: "/dashboard", iconKey: "overview", allowedRoles: ALL_STAFF },
      { label: "Members", href: "/members", iconKey: "members", allowedRoles: ALL_STAFF },
      { label: "Memberships", href: "/plans", iconKey: "plans", allowedRoles: MANAGERS_AND_STAFF },
      { label: "Attendance", href: "/attendance", iconKey: "attendance", allowedRoles: ALL_STAFF },
      { label: "Payments", href: "/payments", iconKey: "payments", allowedRoles: MANAGERS_AND_STAFF },
      { label: "Trainers", href: "/trainers", iconKey: "trainers", allowedRoles: ALL_STAFF },
    ],
  },
  {
    section: "GROWTH",
    items: [
      { label: "Enquiries", href: "/crm", iconKey: "enquiries", allowedRoles: MANAGERS_AND_STAFF },
      { label: "Marketing", href: "/explore", iconKey: "marketing", allowedRoles: OWNERS_AND_MANAGERS },
      { label: "WhatsApp", href: "/whatsapp", iconKey: "whatsapp", allowedRoles: MANAGERS_AND_STAFF },
    ],
  },
  {
    section: "OPERATIONS",
    items: [
      { label: "Inventory", href: "/inventory", iconKey: "inventory", allowedRoles: MANAGERS_AND_STAFF },
      { label: "Expenses", href: "/reports?view=expenses#expenses", iconKey: "expenses", allowedRoles: OWNERS_AND_MANAGERS },
      { label: "Reports", href: "/reports", iconKey: "reports", allowedRoles: OWNERS_AND_MANAGERS },
      { label: "Branches", href: "/branches", iconKey: "branches", allowedRoles: OWNERS_ONLY },
    ],
  },
  {
    section: "SETTINGS",
    items: [
      { label: "Gym settings", href: "/settings?tab=gym", iconKey: "settings", allowedRoles: OWNERS_AND_MANAGERS },
      { label: "Staff permissions", href: "/settings?tab=staff", iconKey: "permissions", allowedRoles: OWNERS_ONLY },
      { label: "Subscription", href: "/settings?tab=subscription", iconKey: "subscription", allowedRoles: OWNERS_ONLY },
      { label: "Help & Support", href: "/support", iconKey: "support", allowedRoles: ALL_STAFF },
    ],
  },
];

export const MOBILE_PRIMARY_TABS = [
  { label: "Home", href: "/dashboard", iconKey: "overview" as const },
  { label: "Members", href: "/members", iconKey: "members" as const },
  { label: "Check-in", href: "/attendance", iconKey: "attendance" as const },
  { label: "Payments", href: "/payments", iconKey: "payments" as const },
];
