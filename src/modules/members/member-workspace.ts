import "server-only";
import { cache } from "react";
import { getActiveMembership, isPreviewMode, requireAuth, resolvePostAuthRoute } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export const getMemberWorkspace = cache(async () => {
  if (isPreviewMode()) return null;
  const ctx = await requireAuth();
  const gym = getActiveMembership(ctx, ["member"]);
  if (ctx.isSuperAdmin || !gym) redirect(resolvePostAuthRoute(ctx));
  const client = await createSupabaseServerClient();
  const [member, gymRow] = await Promise.all([
    client.from("members").select("id,full_name,branch_id").eq("gym_id", gym.gymId)
      .eq("user_id", ctx.userId).maybeSingle(),
    client.from("gyms").select("timezone").eq("id", gym.gymId).single(),
  ]);
  if (member.error || gymRow.error) throw new Error("Could not read membership.");
  return { client, ctx, gym, member: member.data, timezone: gymRow.data.timezone as string };
});

export async function getMemberOverview() {
  const workspace = await getMemberWorkspace();
  if (!workspace?.member) return null;
  const { client, gym, member } = workspace;
  const [subscriptions, payments, invoices, summary] = await Promise.all([
    client.from("member_subscriptions").select("id,start_date,end_date,status,created_at,membership_plans(name,price,duration_days)")
      .eq("gym_id", gym.gymId).eq("member_id", member.id).order("end_date", { ascending: false }).limit(10),
    client.from("payments").select("id,amount,paid_at,method,invoices!inner(member_id)")
      .eq("gym_id", gym.gymId).eq("invoices.member_id", member.id).eq("status", "verified")
      .order("paid_at", { ascending: false }).limit(10),
    client.from("invoices").select("id,invoice_number,due_date,created_at,total_amount,amount_paid")
      .eq("gym_id", gym.gymId).eq("member_id", member.id).in("status", ["unpaid", "partial"])
      .order("due_date", { ascending: true }).limit(8),
    client.rpc("member_attendance_summary", { p_gym: gym.gymId }),
  ]);
  return { ...workspace, subscriptions, payments, invoices, summary };
}
