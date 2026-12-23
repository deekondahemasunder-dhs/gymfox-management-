import { Suspense } from "react";
import { EmptyState, LoadingSkeleton } from "@/components/feedback/states";
import { isPreviewMode, requireWorkspaceRole } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getOwnerDashboardData } from "@/modules/dashboard/queries";
import { ReportsManager } from "@/modules/reports/components/reports-manager";
import type { ExpenseRecord } from "@/modules/reports/schemas";

async function ReportsContent() {
  if (isPreviewMode()) return <ReportsManager initialExpenses={[]} monthlyRevenue={null} branches={[]} currency="INR" />;
  const gym = await requireWorkspaceRole(["gym_owner", "branch_manager"]);
  if (!gym) return null;
  const client = await createSupabaseServerClient();
  const dashboard = await getOwnerDashboardData("month", "all");
  const now = new Date();
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString().slice(0, 10);
  let query = client.from("expenses").select("id,category,title,amount,expense_date,branches(name)")
    .eq("gym_id", gym.gymId).gte("expense_date", start).lte("expense_date", now.toISOString().slice(0, 10));
  if (gym.branchId) query = query.eq("branch_id", gym.branchId);
  const { data, error } = await query.order("expense_date", { ascending: false }).order("id").limit(501);
  if (error || !data || data.length > 500) return <EmptyState title="This month's report is unavailable" description="Try again shortly. Contact support if the problem persists." />;
  const expenses: ExpenseRecord[] = data.map((item) => ({
    id: item.id, title: item.title, amount: Number(item.amount), expenseDate: item.expense_date,
    category: item.category as ExpenseRecord["category"],
    branchName: (Array.isArray(item.branches) ? item.branches[0] : item.branches)?.name ?? "Branch unavailable",
  }));
  return <ReportsManager initialExpenses={expenses} monthlyRevenue={dashboard.revenue?.amount ?? null}
    branches={dashboard.branches.map((branch) => branch.name)} currency={dashboard.currency} />;
}

export default function ReportsPage() {
  return <Suspense fallback={<LoadingSkeleton className="h-48 w-full" />}><ReportsContent /></Suspense>;
}
