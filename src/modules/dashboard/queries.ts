import "server-only";
import { getAuthContext, isSupabaseConfigured } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type DashboardDateRange = "7d" | "30d" | "month";

export interface DashboardBranchOption {
  id: string;
  name: string;
}

export interface DashboardAttentionItem {
  id: string;
  category: "expiring_today" | "upcoming_renewal" | "overdue_payment" | "pending_enquiry";
  title: string;
  subtitle: string;
  href: string;
  actionLabel: string;
}

export interface DashboardRecentMember {
  id: string;
  fullName: string;
  joinedLabel: string;
  status: string;
}

export interface DashboardRecentPayment {
  id: string;
  amount: number;
  label: string;
  timeLabel: string;
  isLiveVerified: boolean;
}

export interface OwnerDashboardData {
  isLive: boolean;
  gymName: string;
  userName: string;
  currency: string;
  branches: DashboardBranchOption[];
  metrics: {
    revenueThisMonth: number;
    activeMembers: number;
    expiringMemberships: number;
    pendingPaymentsCount: number;
    pendingPaymentsAmount: number;
    todaysAttendance: number;
    newEnquiries: number;
  };
  attention: {
    expiringTodayCount: number;
    upcomingRenewalsCount: number;
    overduePaymentsCount: number;
    pendingEnquiriesCount: number;
    items: DashboardAttentionItem[];
  };
  recentMembers: DashboardRecentMember[];
  recentPayments: DashboardRecentPayment[];
}

function getRangeStartIso(range: DashboardDateRange): string {
  const now = new Date();
  if (range === "7d") {
    const d = new Date(now);
    d.setUTCDate(d.getUTCDate() - 7);
    return d.toISOString();
  }
  if (range === "30d") {
    const d = new Date(now);
    d.setUTCDate(d.getUTCDate() - 30);
    return d.toISOString();
  }
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
}

export async function getOwnerDashboardData(
  range: DashboardDateRange = "month",
  branchId: string = "all",
): Promise<OwnerDashboardData> {
  if (!isSupabaseConfigured()) {
    return {
      isLive: false,
      gymName: "IronPeak Fitness (Sample Preview)",
      userName: "Admin",
      currency: "INR",
      branches: [{ id: "all", name: "Sample Branch" }],
      metrics: {
        revenueThisMonth: 0,
        activeMembers: 0,
        expiringMemberships: 0,
        pendingPaymentsCount: 0,
        pendingPaymentsAmount: 0,
        todaysAttendance: 0,
        newEnquiries: 0,
      },
      attention: {
        expiringTodayCount: 0,
        upcomingRenewalsCount: 0,
        overduePaymentsCount: 0,
        pendingEnquiriesCount: 0,
        items: [],
      },
      recentMembers: [],
      recentPayments: [],
    };
  }

  const ctx = await getAuthContext();
  const activeGym = ctx?.memberships[0];
  if (!ctx || !activeGym) {
    return {
      isLive: true,
      gymName: "GYMFOX Studio",
      userName: ctx?.fullName || "Admin",
      currency: "INR",
      branches: [],
      metrics: {
        revenueThisMonth: 0,
        activeMembers: 0,
        expiringMemberships: 0,
        pendingPaymentsCount: 0,
        pendingPaymentsAmount: 0,
        todaysAttendance: 0,
        newEnquiries: 0,
      },
      attention: {
        expiringTodayCount: 0,
        upcomingRenewalsCount: 0,
        overduePaymentsCount: 0,
        pendingEnquiriesCount: 0,
        items: [],
      },
      recentMembers: [],
      recentPayments: [],
    };
  }

  const supabase = await createSupabaseServerClient();
  const gymId = activeGym.gymId;
  const scopedBranch =
    activeGym.branchId ?? (branchId !== "all" ? branchId : null);

  const todayIso = new Date().toISOString().slice(0, 10);
  const in7DaysDate = new Date();
  in7DaysDate.setUTCDate(in7DaysDate.getUTCDate() + 7);
  const in7DaysIso = in7DaysDate.toISOString().slice(0, 10);
  const rangeStartIso = getRangeStartIso(range);

  // Branch list
  const { data: branchRows } = await supabase
    .from("branches")
    .select("id, name")
    .eq("gym_id", gymId)
    .eq("status", "active")
    .order("is_default", { ascending: false });

  // Members query
  let membersQuery = supabase
    .from("members")
    .select("id, full_name, status, created_at")
    .eq("gym_id", gymId)
    .order("created_at", { ascending: false });
  if (scopedBranch) membersQuery = membersQuery.eq("branch_id", scopedBranch);

  // Subscriptions expiring
  let subsQuery = supabase
    .from("member_subscriptions")
    .select("id, end_date, status, members(full_name)")
    .eq("gym_id", gymId)
    .eq("status", "active")
    .lte("end_date", in7DaysIso)
    .gte("end_date", todayIso);
  if (scopedBranch) subsQuery = subsQuery.eq("branch_id", scopedBranch);

  // Invoices pending/overdue
  let invoicesQuery = supabase
    .from("invoices")
    .select("id, invoice_number, total_amount, amount_paid, due_date, status")
    .eq("gym_id", gymId)
    .in("status", ["unpaid", "partial"]);
  if (scopedBranch) invoicesQuery = invoicesQuery.eq("branch_id", scopedBranch);

  // Verified payments in range
  let paymentsQuery = supabase
    .from("payments")
    .select("id, amount, method, paid_at, status")
    .eq("gym_id", gymId)
    .eq("status", "verified")
    .gte("paid_at", rangeStartIso)
    .order("paid_at", { ascending: false });
  if (scopedBranch) paymentsQuery = paymentsQuery.eq("branch_id", scopedBranch);

  // Today's attendance
  let attendanceQuery = supabase
    .from("attendance_logs")
    .select("id", { count: "exact", head: true })
    .eq("gym_id", gymId)
    .gte("check_in_at", `${todayIso}T00:00:00.000Z`);
  if (scopedBranch) attendanceQuery = attendanceQuery.eq("branch_id", scopedBranch);

  // Pending / New enquiries
  let enquiriesQuery = supabase
    .from("enquiries")
    .select("id, full_name, stage, created_at")
    .eq("gym_id", gymId)
    .in("stage", ["new", "contacted", "trial_scheduled", "negotiation"])
    .order("created_at", { ascending: false });
  if (scopedBranch) enquiriesQuery = enquiriesQuery.eq("branch_id", scopedBranch);

  const [
    { data: memberRows },
    { data: subRows },
    { data: invoiceRows },
    { data: paymentRows },
    { count: attendanceCount },
    { data: enquiryRows },
  ] = await Promise.all([
    membersQuery,
    subsQuery,
    invoicesQuery,
    paymentsQuery,
    attendanceQuery,
    enquiriesQuery,
  ]);

  const activeMembers = (memberRows ?? []).filter((m) =>
    ["active", "expiring"].includes(m.status as string),
  ).length;

  const expiringToday = (subRows ?? []).filter((s) => s.end_date === todayIso);
  const upcomingRenewals = (subRows ?? []).filter((s) => s.end_date > todayIso);

  const pendingInvoices = invoiceRows ?? [];
  const overdueInvoices = pendingInvoices.filter(
    (inv) => String(inv.due_date) < todayIso,
  );
  const pendingPaymentsAmount = pendingInvoices.reduce(
    (sum, inv) =>
      sum + Math.max(0, Number(inv.total_amount) - Number(inv.amount_paid)),
    0,
  );

  const revenueThisMonth = (paymentRows ?? []).reduce(
    (sum, p) => sum + Number(p.amount),
    0,
  );

  const newEnquiries = (enquiryRows ?? []).filter(
    (e) => String(e.created_at) >= rangeStartIso,
  ).length;

  const attentionItems: DashboardAttentionItem[] = [];

  for (const sub of expiringToday.slice(0, 2)) {
    const m = Array.isArray(sub.members) ? sub.members[0] : sub.members;
    attentionItems.push({
      id: `exp-today-${sub.id as string}`,
      category: "expiring_today",
      title: `${(m?.full_name as string | undefined) ?? "Member"} expires today`,
      subtitle: "Membership ends today",
      href: "/members",
      actionLabel: "Renew",
    });
  }

  for (const inv of overdueInvoices.slice(0, 2)) {
    const dueAmt = Math.max(0, Number(inv.total_amount) - Number(inv.amount_paid));
    attentionItems.push({
      id: `overdue-${inv.id as string}`,
      category: "overdue_payment",
      title: `Overdue ${inv.invoice_number as string}`,
      subtitle: `${dueAmt.toLocaleString("en-IN")} ${activeGym.currency} balance`,
      href: "/payments",
      actionLabel: "Collect",
    });
  }

  for (const enq of (enquiryRows ?? []).slice(0, 2)) {
    attentionItems.push({
      id: `enq-${enq.id as string}`,
      category: "pending_enquiry",
      title: `${enq.full_name as string} (${String(enq.stage).replace("_", " ")})`,
      subtitle: "Follow-up needed",
      href: "/crm",
      actionLabel: "Follow up",
    });
  }

  return {
    isLive: true,
    gymName: activeGym.gymName,
    userName: ctx.fullName || ctx.email.split("@")[0] || "Admin",
    currency: activeGym.currency,
    branches: (branchRows ?? []).map((b) => ({
      id: b.id as string,
      name: b.name as string,
    })),
    metrics: {
      revenueThisMonth,
      activeMembers,
      expiringMemberships: (subRows ?? []).length,
      pendingPaymentsCount: pendingInvoices.length,
      pendingPaymentsAmount,
      todaysAttendance: attendanceCount ?? 0,
      newEnquiries,
    },
    attention: {
      expiringTodayCount: expiringToday.length,
      upcomingRenewalsCount: upcomingRenewals.length,
      overduePaymentsCount: overdueInvoices.length,
      pendingEnquiriesCount: (enquiryRows ?? []).length,
      items: attentionItems,
    },
    recentMembers: (memberRows ?? []).slice(0, 5).map((m) => ({
      id: m.id as string,
      fullName: m.full_name as string,
      joinedLabel: new Date(m.created_at as string).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
      }),
      status: m.status as string,
    })),
    recentPayments: (paymentRows ?? []).slice(0, 5).map((p) => ({
      id: p.id as string,
      amount: Number(p.amount),
      label: String(p.method).toUpperCase(),
      timeLabel: new Date(p.paid_at as string).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
      }),
      isLiveVerified: true,
    })),
  };
}
