import "server-only";
import { connection } from "next/server";
import { getActiveMembership, getAuthContext, isPreviewMode } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { addBusinessDays, businessDate } from "@/modules/attendance/history-filters";
import { readVisits, toOwnerVisitRecords } from "@/modules/attendance/history";
import type { AttendanceLogRecord } from "@/modules/attendance/schemas";
import type { GymRole } from "@/lib/auth/session";
import { posterObjectPath } from "./poster-options";

export type DashboardDateRange = "7d" | "30d" | "month";
export type DashboardBranchOption = { id: string; name: string };
type Payment = { id: string; amount: number; method: string; paid_at: string };
type Invoice = { id: string; invoice_number: string; total_amount: number; amount_paid: number; due_date: string; created_at: string };

export interface OwnerDashboardData {
  gymName: string;
  userName: string;
  ownerName: string;
  greeting: string;
  currency: string;
  timezone: string;
  role: GymRole;
  branches: DashboardBranchOption[];
  branch: string | null;
  poster: string | null;
  editable: boolean;
  activeMembers: number | null;
  expiringCount: number | null;
  attendanceCount: number | null;
  attendance: AttendanceLogRecord[] | null;
  attendanceTopic: string | null;
  revenue: { amount: number; growth: number | null; points: { label: string; amount: number }[] } | null;
  payments: Payment[] | null;
  overdue: { amount: number; count: number; items: Invoice[] } | null;
  renewals: { id: string; name: string; date: string }[] | null;
  plans: { name: string; count: number }[] | null;
}

const pageSize = 500;
const maximumRows = 5000;
function rangeStart(range: DashboardDateRange, now: Date) {
  if (range === "month") return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1);
  return now.getTime() - (range === "7d" ? 7 : 30) * 86_400_000;
}

async function boundedRows<T>(fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>) {
  const rows: T[] = [];
  for (let offset = 0; offset <= maximumRows; offset += pageSize) {
    const { data, error } = await fetchPage(offset, offset + pageSize - 1);
    if (error || !data || rows.length + data.length > maximumRows) return null;
    rows.push(...data);
    if (data.length < pageSize) return rows;
  }
  return null;
}

function summarizeRevenue(payments: Payment[], from: number, now: number) {
  const current = payments.filter((payment) => Date.parse(payment.paid_at) >= from);
  const previous = payments.filter((payment) => Date.parse(payment.paid_at) < from);
  const sum = (rows: Payment[]) => rows.reduce((total, row) => total + Number(row.amount), 0);
  const amount = sum(current);
  const prior = sum(previous);
  const labels = new Intl.DateTimeFormat("en-IN", { month: "short", day: "numeric", timeZone: "UTC" });
  const bins = Math.max(1, Math.min(8, Math.ceil((now - from) / 86_400_000)));
  const width = Math.max(1, (now - from) / bins);
  const points = Array.from({ length: bins }, (_, i) => {
    const start = from + i * width;
    return { label: labels.formatRange(start, Math.max(start, Math.min(now, start + width - 1))), amount: 0 };
  });
  for (const payment of current) {
    const index = Math.min(bins - 1, Math.floor((Date.parse(payment.paid_at) - from) / width));
    points[index].amount += Number(payment.amount);
  }
  return { summary: { amount, growth: prior > 0 ? ((amount - prior) / prior) * 100 : null, points }, current };
}

function emptyDashboard(now: Date): OwnerDashboardData {
  return {
    gymName: "GYMFOX", userName: "", ownerName: "", greeting: greeting(now, "UTC"),
    currency: "INR", timezone: "UTC", role: "gym_owner", branches: [], branch: null, poster: null, editable: false,
    activeMembers: null, expiringCount: null, attendanceCount: null, attendance: [], attendanceTopic: null,
    revenue: null, payments: [], overdue: null, renewals: [], plans: [],
  };
}

function greeting(now: Date, timezone: string) {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: timezone, hour: "numeric", hourCycle: "h23" }).format(now));
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}

export async function getOwnerDashboardData(range: DashboardDateRange, requestedBranch: string): Promise<OwnerDashboardData> {
  await connection();
  const now = new Date();
  if (isPreviewMode()) return emptyDashboard(now);

  const ctx = await getAuthContext();
  const gym = getActiveMembership(ctx, ["gym_owner", "branch_manager", "staff", "trainer"]);
  if (!ctx || !gym) return emptyDashboard(now);

  const supabase = await createSupabaseServerClient();
  const gymId = gym.gymId;
  const finance = gym.role !== "trainer";
  const [details, branchRows] = await Promise.all([
    supabase.from("gyms").select("timezone").eq("id", gymId).single(),
    supabase.from("branches").select("id,name").eq("gym_id", gymId).eq("status", "active").order("name"),
  ]);
  if (details.error || branchRows.error) throw new Error("Could not read the gym dashboard.");
  const timezone = details.data.timezone as string;
  const branches = (branchRows.data ?? []).filter((value) => !gym.branchId || value.id === gym.branchId);
  const branch = gym.branchId ?? branches.find((value) => value.id === requestedBranch)?.id ?? null;
  const today = businessDate(timezone, now);
  const expiry = addBusinessDays(today, 7);
  const from = rangeStart(range, now);
  const previous = from - (now.getTime() - from);
  const scope = <T>(query: T) => branch
    ? (query as T & { eq: (column: string, value: string) => T }).eq("branch_id", branch)
    : query;

  const [
    memberCount, renewalCount, renewals, payments, invoices, planRows, attendanceCount, history, topic, poster,
  ] = await Promise.all([
    scope(supabase.from("members").select("id", { count: "exact", head: true }).eq("gym_id", gymId)
      .in("status", ["active", "expiring"])),
    scope(supabase.from("member_subscriptions").select("id", { count: "exact", head: true }).eq("gym_id", gymId)
      .eq("status", "active").lte("end_date", expiry).gte("end_date", today)),
    scope(supabase.from("member_subscriptions").select("id,end_date,members(full_name)").eq("gym_id", gymId)
      .eq("status", "active").lte("end_date", expiry).gte("end_date", today)).order("end_date").order("id").limit(5),
    finance ? boundedRows<Payment>((first, last) =>
      scope(supabase.from("payments").select("id,amount,method,paid_at").eq("gym_id", gymId)
        .eq("status", "verified").gte("paid_at", new Date(previous).toISOString()).lte("paid_at", now.toISOString()))
        .order("paid_at", { ascending: false }).order("id", { ascending: false }).range(first, last)) : null,
    finance ? boundedRows<Invoice>((first, last) =>
      scope(supabase.from("invoices").select("id,invoice_number,total_amount,amount_paid,due_date,created_at")
        .eq("gym_id", gymId).in("status", ["unpaid", "partial"]))
        .order("due_date").order("id").range(first, last)) : null,
    boundedRows<{ plan_id: string; membership_plans: unknown }>((first, last) =>
      scope(supabase.from("member_subscriptions").select("plan_id,membership_plans(name)").eq("gym_id", gymId)
        .eq("status", "active").lte("start_date", today).gte("end_date", today)).order("id").range(first, last)),
    supabase.rpc("count_attendance_today", { p_gym_id: gymId, p_branch_id: branch }),
    readVisits(supabase, { gym: gymId, branch, from: today, to: today }),
    supabase.rpc("attendance_live_topic", { p_gym: gymId, p_branch: branch }),
    gym.role === "gym_owner" ? supabase.storage.from("gym-private").createSignedUrl(posterObjectPath(gymId), 180) : null,
  ]);

  const byPlan = new Map<string, { name: string; count: number }>();
  for (const row of planRows ?? []) {
    const old = byPlan.get(row.plan_id);
    const joined = Array.isArray(row.membership_plans) ? row.membership_plans[0] : row.membership_plans;
    if (old) old.count++;
    else byPlan.set(row.plan_id, { name: joined?.name ?? "Plan unavailable", count: 1 });
  }

  const revenue = payments ? summarizeRevenue(payments, from, now.getTime()) : null;
  return {
    gymName: gym.gymName, userName: ctx.fullName, ownerName: gym.role === "gym_owner" ? ctx.fullName : "",
    greeting: greeting(now, timezone), currency: gym.currency, timezone, role: gym.role,
    branches, branch, editable: gym.role === "gym_owner",
    poster: poster?.data?.signedUrl ?? null,
    activeMembers: memberCount.error ? null : memberCount.count,
    expiringCount: renewalCount.error ? null : renewalCount.count,
    attendanceCount: attendanceCount.error || typeof attendanceCount.data !== "number" ? null : attendanceCount.data,
    attendance: history.ok ? await toOwnerVisitRecords(supabase, gymId, timezone, history.visits.slice(0, 5)) : null,
    attendanceTopic: !topic.error && typeof topic.data === "string" ? topic.data : null,
    revenue: revenue?.summary ?? null,
    payments: revenue?.current.slice(0, 5) ?? null,
    overdue: invoices && {
      count: invoices.length,
      amount: invoices.reduce((total, row) => total + Math.max(0, Number(row.total_amount) - Number(row.amount_paid)), 0),
      items: invoices.slice(0, 5),
    },
    renewals: renewals.error ? null : (renewals.data ?? []).map((item) => ({
      id: item.id, date: item.end_date, name: (Array.isArray(item.members) ? item.members[0] : item.members)?.full_name ?? "Member",
    })),
    plans: planRows && Array.from(byPlan.values()).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
  };
}
