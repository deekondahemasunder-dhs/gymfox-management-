import { getActiveMembership, getAuthContext, isPreviewMode, requireWorkspaceRole } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { CrmManager } from "@/modules/crm/components/crm-manager";
import type { EnquiryRecord, EnquiryStage } from "@/modules/crm/schemas";

const PREVIEW_ENQUIRIES: EnquiryRecord[] = [
  {
    id: "enq-1",
    fullName: "Rohan Sharma",
    phone: "+91 98450 88776",
    source: "walk_in",
    stage: "trial_scheduled",
    notes: "Booked free trial for tomorrow 7:00 AM",
    createdAt: "Today, 10:20 AM",
  },
  {
    id: "enq-2",
    fullName: "Divya Menon",
    phone: "+91 98450 11990",
    source: "instagram",
    stage: "new",
    notes: "Asked about Quarterly Pro pricing",
    createdAt: "Today, 11:45 AM",
  },
  {
    id: "enq-3",
    fullName: "Siddharth Rao",
    phone: "+91 98450 55443",
    source: "marketplace",
    stage: "negotiation",
    notes: "Comparing Yearly vs Half Yearly plan",
    createdAt: "Yesterday",
  },
];

export default async function CrmPage() {
  await requireWorkspaceRole(["gym_owner", "branch_manager", "staff"]);
  let enquiries: EnquiryRecord[] = isPreviewMode() ? PREVIEW_ENQUIRIES : [];

  if (!isPreviewMode()) {
    const ctx = await getAuthContext();
    const activeGym = getActiveMembership(ctx);
    if (activeGym) {
      const supabase = await createSupabaseServerClient();
      const { data } = await supabase
        .from("enquiries")
        .select("id, full_name, phone, source, stage, notes, created_at")
        .eq("gym_id", activeGym.gymId)
        .order("created_at", { ascending: false })
        .limit(100);

      enquiries = (data ?? []).map((row) => ({
        id: row.id as string,
        fullName: row.full_name as string,
        phone: row.phone as string,
        source: row.source as EnquiryRecord["source"],
        stage: row.stage as EnquiryStage,
        notes: (row.notes as string | null) ?? null,
        createdAt: new Date(row.created_at as string).toLocaleDateString("en-IN"),
      }));
    }
  }

  return <CrmManager initialEnquiries={enquiries} />;
}
