import { Suspense } from "react";
import { LoadingSkeleton } from "@/components/feedback/states";
import { formatCurrency } from "@/lib/utils";
import { addBusinessDays, businessDate } from "@/modules/attendance/history-filters";
import { readVisits } from "@/modules/attendance/history";
import { getMemberOverview } from "@/modules/members/member-workspace";
import { NotificationCenter, type WorkspaceNotification } from "@/modules/notifications/notification-center";

async function MemberNotificationsContent() {
  const data = await getMemberOverview();
  const kinds = ["renewal", "payment", "attendance", "pending"] as const;
  if (!data?.member) return <NotificationCenter items={[]} scope="member-preview" kinds={[...kinds]} />;
  const today = businessDate(data.timezone);
  const visits = await readVisits(data.client, { gym: data.gym.gymId, member: data.member.id, from: addBusinessDays(today, -14), to: today });
  const items: WorkspaceNotification[] = [
    ...(data.subscriptions.data ?? []).filter((row) => row.status === "active" && row.end_date >= today && row.end_date <= addBusinessDays(today, 7))
      .map((row) => ({ id: `renewal:${row.id}:${row.end_date}`, kind: "renewal" as const, title: "Membership renewal",
        text: `Valid until ${row.end_date}`, at: row.created_at, href: "/app/home" })),
    ...(data.payments.data ?? []).map((row) => ({ id: `payment:${row.id}`, kind: "payment" as const, title: "Payment confirmed",
      text: formatCurrency(Number(row.amount), data.gym.currency), at: row.paid_at, href: "/app/home#payments" })),
    ...(data.invoices.data ?? []).map((row) => ({ id: `pending:${row.id}`, kind: "pending" as const, title: "Pending fee",
      text: `${row.invoice_number} · ${formatCurrency(Math.max(0, Number(row.total_amount) - Number(row.amount_paid)), data.gym.currency)} due ${row.due_date}`,
      at: row.created_at, href: "/app/home#payments" })),
    ...visits.visits.slice(0, 8).map((row) => ({ id: `visit:${row.id}`, kind: "attendance" as const, title: "Attendance confirmed",
      text: row.branch_name, at: row.check_in_at, href: "/check-in/history" })),
  ];
  items.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  return <NotificationCenter items={items} scope={`${data.ctx.userId}:${data.gym.gymId}`}
    kinds={[...kinds]} unavailable={[data.subscriptions, data.payments, data.invoices].some((result) => result.error) || !visits.ok} />;
}

export default function MemberNotificationsPage() {
  return <Suspense fallback={<LoadingSkeleton className="h-48 w-full" />}><MemberNotificationsContent /></Suspense>;
}
