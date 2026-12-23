import { getActiveMembership, getAuthContext, isPreviewMode } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { TrainersManager } from "@/modules/trainers/components/trainers-manager";
import type { TrainerRecord } from "@/modules/trainers/schemas";

const PREVIEW_TRAINERS: TrainerRecord[] = [
  {
    id: "tr-1",
    fullName: "Arjun Verma",
    phone: "+91 98450 22110",
    specializations: ["Strength", "Hypertrophy"],
    commissionRate: 30,
    activeMembers: 18,
    completedSessions: 42,
    status: "active",
  },
  {
    id: "tr-2",
    fullName: "Meera Nair",
    phone: "+91 98450 44332",
    specializations: ["Fat Loss", "Mobility", "HIIT"],
    commissionRate: 25,
    activeMembers: 14,
    completedSessions: 31,
    status: "active",
  },
  {
    id: "tr-3",
    fullName: "Karan Mehta",
    phone: "+91 98450 66554",
    specializations: ["Powerlifting", "Nutrition"],
    commissionRate: 35,
    activeMembers: 11,
    completedSessions: 27,
    status: "active",
  },
];

export default async function TrainersPage() {
  let trainers: TrainerRecord[] = isPreviewMode() ? PREVIEW_TRAINERS : [];

  if (!isPreviewMode()) {
    const ctx = await getAuthContext();
    const activeGym = getActiveMembership(ctx);
    if (activeGym) {
      const supabase = await createSupabaseServerClient();
      const { data } = await supabase
        .from("trainers")
        .select("id, full_name, phone, specializations, commission_rate, status")
        .eq("gym_id", activeGym.gymId)
        .order("created_at", { ascending: false });

      trainers = (data ?? []).map((row) => ({
        id: row.id as string,
        fullName: row.full_name as string,
        phone: row.phone as string,
        specializations: (row.specializations as string[]) ?? [],
        commissionRate: Number(row.commission_rate),
        activeMembers: 0,
        completedSessions: 0,
        status: (row.status as "active" | "inactive") ?? "active",
      }));
    }
  }

  return <TrainersManager initialTrainers={trainers} />;
}
