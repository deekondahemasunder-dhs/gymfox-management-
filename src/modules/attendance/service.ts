import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { attendanceReceiptSchema, branchQrSchema } from "./printed-qr";

type AttendanceRequest =
  | { actorId: string; requestId: string; source: "printed_qr"; handle: string }
  | {
      actorId: string;
      requestId: string;
      source: "front_desk" | "member_pass" | "rfid";
      gymId: string;
      memberId: string;
      reason?: string;
    };

export async function commitAttendance(input: AttendanceRequest) {
  const supabase = createSupabaseAdminClient();
  const { data, error } = await supabase.rpc("commit_attendance", {
    p_actor_id: input.actorId,
    p_request_id: input.requestId,
    p_source: input.source,
    ...(input.source === "printed_qr"
      ? { p_handle: input.handle }
      : { p_gym_id: input.gymId, p_member_id: input.memberId, p_reason: input.reason ?? null }),
  });
  if (error) {
    console.error("Attendance transaction failed", { code: error.code });
    return null;
  }
  const receipt = attendanceReceiptSchema.safeParse(data);
  return receipt.success ? receipt.data : null;
}

export async function manageBranchQr(
  gymId: string,
  branchId: string,
  operation: "read" | "enable" | "replace" | "revoke",
) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("manage_attendance_branch_qr", {
    p_gym_id: gymId,
    p_branch_id: branchId,
    p_operation: operation,
  });
  if (error) return null;
  const record = branchQrSchema.safeParse(data);
  return record.success ? record.data : null;
}

export function attendanceOrigin() {
  const origin = URL.parse(process.env.NEXT_PUBLIC_APP_URL ?? "");
  if (!origin || origin.username || origin.password) return null;
  const local = process.env.NODE_ENV === "development"
    && origin.protocol === "http:" && ["localhost", "127.0.0.1"].includes(origin.hostname);
  return origin.protocol === "https:" || local ? origin.origin : null;
}
