import "server-only";
import type { createSupabaseServerClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createSupabaseServerClient>>;

export async function getEnrollmentBranchId(client: Client, gym: { gymId: string; branchId: string | null }) {
  if (gym.branchId) return gym.branchId;
  const { data } = await client.from("branches").select("id")
    .eq("gym_id", gym.gymId).eq("is_default", true).eq("status", "active").limit(1).maybeSingle();
  return typeof data?.id === "string" ? data.id : null;
}
