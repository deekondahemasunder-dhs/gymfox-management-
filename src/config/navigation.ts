export interface NavItem {
  label: string;
  href: string;
  iconKey:
    | "dashboard"
    | "members"
    | "plans"
    | "attendance"
    | "trainers"
    | "workouts"
    | "payments"
    | "crm"
    | "whatsapp"
    | "inventory"
    | "reports"
    | "branches"
    | "assistant"
    | "explore";
  enabled: boolean;
}

export const DASHBOARD_NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", iconKey: "dashboard", enabled: true },
  { label: "Members", href: "/members", iconKey: "members", enabled: true },
  { label: "Membership Plans", href: "/plans", iconKey: "plans", enabled: true },
  { label: "Attendance", href: "/attendance", iconKey: "attendance", enabled: true },
  { label: "Trainers", href: "/trainers", iconKey: "trainers", enabled: true },
  { label: "Workouts & Diet", href: "/workouts", iconKey: "workouts", enabled: true },
  { label: "Payments", href: "/payments", iconKey: "payments", enabled: true },
  { label: "Enquiry CRM", href: "/crm", iconKey: "crm", enabled: true },
  { label: "WhatsApp", href: "/whatsapp", iconKey: "whatsapp", enabled: true },
  { label: "Inventory", href: "/inventory", iconKey: "inventory", enabled: true },
  { label: "Reports", href: "/reports", iconKey: "reports", enabled: true },
  { label: "Branches", href: "/branches", iconKey: "branches", enabled: true },
  { label: "AI Assistant", href: "/assistant", iconKey: "assistant", enabled: true },
  { label: "Marketplace", href: "/explore", iconKey: "explore", enabled: true },
];
