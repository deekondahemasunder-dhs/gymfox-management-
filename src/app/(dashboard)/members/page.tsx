import { getAuthContext, isSupabaseConfigured } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { MembersManager } from "@/modules/members/components/members-manager";
import type { MemberRecord, MemberStatus } from "@/modules/members/schemas";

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
      const [{ data: memberRows }, { data: planRows }] = await Promise.all([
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
      ]);

      members = (memberRows ?? []).map((row) => ({
        id: row.id as string,
        memberCode: row.member_code as string,
        fullName: row.full_name as string,
        phone: row.phone as string,
        email: (row.email as string | null) ?? null,
        planName: "Active Plan",
        endDate: new Date().toISOString().slice(0, 10),
        status: row.status as MemberStatus,
      }));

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
