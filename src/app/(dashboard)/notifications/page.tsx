import { Suspense } from "react";
import { LoadingSkeleton } from "@/components/feedback/states";
import { getActiveMembership, getAuthContext, isPreviewMode } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatCurrency } from "@/lib/utils";
import { addBusinessDays, businessDate } from "@/modules/attendance/history-filters";
import { NotificationCenter, type NotificationKind, type WorkspaceNotification } from "@/modules/notifications/notification-center";

const allKinds: NotificationKind[] = ["renewal", "payment", "attendance", "pending", "enquiry"];

async function NotificationsContent() {
  if (isPreviewMode()) return <NotificationCenter items={[]} kinds={allKinds} scope="preview" />;
  const ctx = await getAuthContext();
  const gym = getActiveMembership(ctx, ["gym_owner", "branch_manager", "staff", "trainer"]);
  if (!ctx || !gym) return null;

  const client = await createSupabaseServerClient();
  const detail = await client.from("gyms").select("timezone").eq("id", gym.gymId).single();
  if (detail.error) throw new Error("Notification workspace unavailable.");
  const today = businessDate(detail.data.timezone);
  const cutoff = `${addBusinessDays(today, -30)}T00:00:00Z`;
  const scope = <T,>(query: T) => gym.branchId
    ? (query as T & { eq: (column: string, value: string) => T }).eq("branch_id", gym.branchId) : query;
  const billing = gym.role !== "trainer";
  const [renewals, payments, visits, invoices, enquiries] = await Promise.all([
    scope(client.from("member_subscriptions").select("id,end_date,created_at,members(full_name)").eq("gym_id", gym.gymId)
      .eq("status", "active").gte("end_date", today).lte("end_date", addBusinessDays(today, 7))).order("end_date").limit(12),
    billing ? scope(client.from("payments").select("id,amount,paid_at").eq("gym_id", gym.gymId).eq("status", "verified")
      .gte("paid_at", cutoff)).order("paid_at", { ascending: false }).limit(8) : null,
    scope(client.from("attendance_logs").select("id,check_in_at,members(full_name)").eq("gym_id", gym.gymId)
      .gte("check_in_at", cutoff)).order("check_in_at", { ascending: false }).limit(8),
    billing ? scope(client.from("invoices").select("id,invoice_number,due_date,created_at").eq("gym_id", gym.gymId)
      .in("status", ["unpaid", "partial"]).lte("due_date", today)).order("due_date", { ascending: false }).limit(8) : null,
    billing ? scope(client.from("enquiries").select("id,full_name,created_at").eq("gym_id", gym.gymId)
      .eq("stage", "new").gte("created_at", cutoff)).order("created_at", { ascending: false }).limit(8) : null,
  ]);
  const name = (data: { full_name: string } | { full_name: string }[] | null) =>
    (Array.isArray(data) ? data[0] : data)?.full_name ?? "Member";
  const items: WorkspaceNotification[] = [
    ...(renewals.data ?? []).map((row) => ({ id: `renewal:${row.id}:${row.end_date}`, kind: "renewal" as const,
      title: "Membership renewal", text: `${name(row.members)} · Expires ${row.end_date}`, at: row.created_at, href: "/members?view=renewals" })),
    ...(payments?.data ?? []).map((row) => ({ id: `payment:${row.id}`, kind: "payment" as const,
      title: "Payment confirmed", text: formatCurrency(Number(row.amount), gym.currency), at: row.paid_at, href: "/payments" })),
    ...(visits.data ?? []).map((row) => ({ id: `visit:${row.id}`, kind: "attendance" as const,
      title: "Attendance confirmed", text: name(row.members), at: row.check_in_at, href: "/attendance" })),
    ...(invoices?.data ?? []).map((row) => ({ id: `pending:${row.id}`, kind: "pending" as const,
      title: "Pending fee", text: `${row.invoice_number} · Due ${row.due_date}`, at: row.created_at, href: "/payments" })),
    ...(enquiries?.data ?? []).map((row) => ({ id: `enquiry:${row.id}`, kind: "enquiry" as const,
      title: "New enquiry", text: row.full_name, at: row.created_at, href: "/crm" })),
  ];
  items.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  return <NotificationCenter items={items} scope={`${ctx.userId}:${gym.gymId}`}
    kinds={billing ? allKinds : ["renewal", "attendance"]} unavailable={[renewals, payments, visits, invoices, enquiries].some((result) => result?.error)} />;
}

export default function NotificationsPage() {
  return <Suspense fallback={<LoadingSkeleton className="h-48 w-full" />}><NotificationsContent /></Suspense>;
}
