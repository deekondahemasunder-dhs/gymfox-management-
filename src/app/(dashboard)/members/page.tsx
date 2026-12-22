import { getAuthContext, isSupabaseConfigured } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { MembersManager } from "@/modules/members/components/members-manager";
import type {
  MemberPaymentStatus,
  MemberRecord,
  MemberStatus,
} from "@/modules/members/schemas";

const PREVIEW_MEMBERS: MemberRecord[] = [
  {
    id: "m-1",
    memberCode: "GF-1041",
    fullName: "Priya N",
    phone: "+91 98450 11223",
    email: "priya@example.com",
    planName: "Quarterly",
    endDate: "2027-03-15",
    status: "active",
    paymentStatus: "paid",
  },
  {
    id: "m-2",
    memberCode: "GF-1042",
    fullName: "Rahul Kumar",
    phone: "+91 98450 33445",
    email: "rahul@example.com",
    planName: "Yearly",
    endDate: "2027-12-10",
    status: "active",
    paymentStatus: "paid",
  },
  {
    id: "m-3",
    memberCode: "GF-1038",
    fullName: "Anil Reddy",
    phone: "+91 98450 77889",
    email: null,
    planName: "Monthly",
    endDate: "2026-12-25",
    status: "expiring",
    paymentStatus: "partial",
  },
  {
    id: "m-4",
    memberCode: "GF-1019",
    fullName: "Sneha Patel",
    phone: "+91 98450 55667",
    email: "sneha@example.com",
    planName: "Half Yearly",
    endDate: "2027-04-02",
    status: "frozen",
    paymentStatus: "unpaid",
  },
];

const PREVIEW_PLAN_OPTIONS = [
  { id: "p-1", name: "Monthly", durationDays: 30 },
  { id: "p-2", name: "Quarterly", durationDays: 90 },
  { id: "p-3", name: "Half Yearly", durationDays: 180 },
  { id: "p-4", name: "Yearly", durationDays: 365 },
];

export default async function MembersPage() {
  let members: MemberRecord[] = PREVIEW_MEMBERS;
  let planOptions = PREVIEW_PLAN_OPTIONS;

  if (isSupabaseConfigured()) {
    const ctx = await getAuthContext();
    const activeGym = ctx?.memberships[0];
    if (activeGym) {
      const supabase = await createSupabaseServerClient();
      const [
        { data: memberRows },
        { data: planRows },
        { data: subRows },
        { data: invoiceRows },
      ] = await Promise.all([
        supabase
          .from("members")
          .select("id, member_code, full_name, phone, email, status")
          .eq("gym_id", activeGym.gymId)
          .order("created_at", { ascending: false })
          .limit(100),
        supabase
          .from("membership_plans")
          .select("id, name, duration_days")
          .eq("gym_id", activeGym.gymId)
          .eq("is_active", true),
        supabase
          .from("member_subscriptions")
          .select("member_id, end_date, membership_plans(name)")
          .eq("gym_id", activeGym.gymId)
          .order("end_date", { ascending: false }),
        supabase
          .from("invoices")
          .select("member_id, status")
          .eq("gym_id", activeGym.gymId)
          .order("created_at", { ascending: false }),
      ]);

      const subMap = new Map<string, { planName: string; endDate: string }>();
      for (const s of subRows ?? []) {
        const mId = s.member_id as string;
        if (!subMap.has(mId)) {
          const p = Array.isArray(s.membership_plans)
            ? s.membership_plans[0]
            : s.membership_plans;
          subMap.set(mId, {
            planName: (p?.name as string | undefined) ?? "No Plan",
            endDate: (s.end_date as string) ?? "",
          });
        }
      }

      const payMap = new Map<string, MemberPaymentStatus>();
      for (const inv of invoiceRows ?? []) {
        const mId = inv.member_id as string | null;
        if (mId && !payMap.has(mId)) {
          const st = inv.status as string;
          payMap.set(
            mId,
            st === "paid" || st === "partial" || st === "unpaid" ? st : "none",
          );
        }
      }

      members = (memberRows ?? []).map((row) => {
        const id = row.id as string;
        const sub = subMap.get(id);
        return {
          id,
          memberCode: row.member_code as string,
          fullName: row.full_name as string,
          phone: row.phone as string,
          email: (row.email as string | null) ?? null,
          planName: sub?.planName ?? "No Plan",
          endDate: sub?.endDate ?? "",
          status: row.status as MemberStatus,
          paymentStatus: payMap.get(id) ?? "none",
        };
      });

      planOptions = (planRows ?? []).map((p) => ({
        id: p.id as string,
        name: p.name as string,
        durationDays: Number(p.duration_days),
      }));
    }
  }

  return (
    <MembersManager initialMembers={members} planOptions={planOptions} />
  );
}
