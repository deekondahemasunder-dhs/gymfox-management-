import { Suspense } from "react";
import { LoadingSkeleton } from "@/components/feedback/states";
import { getActiveMembership, getAuthContext, isPreviewMode } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { businessDate } from "@/modules/attendance/history-filters";
import { getEnrollmentBranchId } from "@/modules/members/enrollment-branch";
import { connection } from "next/server";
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
  { id: "p-1", name: "Monthly", durationDays: 30, price: 0, setupFee: 0 },
  { id: "p-2", name: "Quarterly", durationDays: 90, price: 0, setupFee: 0 },
  { id: "p-3", name: "Half Yearly", durationDays: 180, price: 0, setupFee: 0 },
  { id: "p-4", name: "Yearly", durationDays: 365, price: 0, setupFee: 0 },
];

async function MembersContent({ searchParams }: { searchParams: Promise<{ action?: string; view?: string }> }) {
  await connection();
  const params = await searchParams;
  let members: MemberRecord[] = isPreviewMode() ? PREVIEW_MEMBERS : [];
  let planOptions = isPreviewMode() ? PREVIEW_PLAN_OPTIONS : [];
  let today = businessDate("UTC");
  let currency = "INR";
  let canEnroll = isPreviewMode();

  if (!isPreviewMode()) {
    const ctx = await getAuthContext();
    const activeGym = getActiveMembership(ctx);
    if (activeGym) {
      canEnroll = ["gym_owner", "branch_manager", "staff"].includes(activeGym.role);
      currency = activeGym.currency;
      const supabase = await createSupabaseServerClient();
      const branchId = canEnroll ? await getEnrollmentBranchId(supabase, activeGym) : null;
      const [
        { data: memberRows },
        { data: planRows },
        { data: subRows },
        { data: invoiceRows },
        { data: gymDetails },
      ] = await Promise.all([
        supabase
          .from("members")
          .select("id, member_code, full_name, phone, email, status, blood_group, address")
          .eq("gym_id", activeGym.gymId)
          .order("created_at", { ascending: false })
          .limit(100),
        branchId ? supabase
          .from("membership_plans")
          .select("id, name, duration_days, price, setup_fee")
          .eq("gym_id", activeGym.gymId)
          .eq("is_active", true)
          .or(`branch_id.is.null,branch_id.eq.${branchId}`)
          .order("duration_days") : { data: [] },
        supabase
          .from("member_subscriptions")
          .select("member_id, end_date, membership_plans(name)")
          .eq("gym_id", activeGym.gymId)
          .order("end_date", { ascending: false }),
        supabase
          .from("invoices")
          .select("id, member_id, status")
          .eq("gym_id", activeGym.gymId)
          .order("created_at", { ascending: false }),
        supabase.from("gyms").select("timezone").eq("id", activeGym.gymId).single(),
      ]);

      if (gymDetails?.timezone) today = businessDate(gymDetails.timezone);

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

      const payMap = new Map<string, { status: MemberPaymentStatus; invoiceId?: string }>();
      for (const inv of invoiceRows ?? []) {
        const mId = inv.member_id as string | null;
        if (mId && !payMap.has(mId)) {
          const st = inv.status as string;
          payMap.set(mId, {
            status: st === "paid" || st === "partial" || st === "unpaid" ? st : "none",
            invoiceId: st === "partial" || st === "unpaid" ? inv.id as string : undefined,
          });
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
          paymentStatus: payMap.get(id)?.status ?? "none",
          invoiceId: payMap.get(id)?.invoiceId,
          bloodGroup: row.blood_group as string | null,
          address: row.address as string | null,
        };
      });

      planOptions = (planRows ?? []).map((p) => ({
        id: p.id as string,
        name: p.name as string,
        durationDays: Number(p.duration_days),
        price: Number(p.price),
        setupFee: Number(p.setup_fee),
      }));
    }
  }

  return (
    <MembersManager key={params.action === "add" ? "add" : params.view === "renewals" ? "renewals" : "members"}
      initialMembers={members} planOptions={planOptions} startAdd={canEnroll && params.action === "add"} canEnroll={canEnroll}
      startRenewals={params.view === "renewals"} today={today} currency={currency} />
  );
}

export default function MembersPage({ searchParams }: { searchParams: Promise<{ action?: string; view?: string }> }) {
  return <Suspense fallback={<LoadingSkeleton className="h-48 w-full" />}><MembersContent searchParams={searchParams} /></Suspense>;
}
