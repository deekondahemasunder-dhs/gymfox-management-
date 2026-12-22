"use server";

import { revalidatePath } from "next/cache";
import { getAuthContext, isSupabaseConfigured } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isDuplicateCheckIn, verifyMemberQrToken } from "./qr";
import { checkInSchema, type CheckInInput } from "./schemas";

export interface CheckInActionResult {
  allowed: boolean;
  message: string;
  memberName?: string;
  memberCode?: string;
}

export async function checkInMemberAction(
  input: CheckInInput,
): Promise<CheckInActionResult> {
  const parsed = checkInSchema.safeParse(input);
  if (!parsed.success) {
    return {
      allowed: false,
      message: parsed.error.issues[0]?.message ?? "Invalid check-in input",
    };
  }

  if (!isSupabaseConfigured()) {
    const raw = parsed.data.codeOrToken.trim();
    const code = raw.startsWith("GFQR:") ? raw.split(":")[1] ?? "" : raw;
    if (code.toUpperCase() === "GF-1019") {
      return {
        allowed: false,
        memberCode: "GF-1019",
        memberName: "Sneha Patel",
        message: "Access Denied: Membership is currently Frozen.",
      };
    }
    return {
      allowed: true,
      memberCode: code.toUpperCase(),
      memberName: code.toUpperCase() === "GF-1041" ? "Priya N" : "Member",
      message: "Check-In Verified (Preview Mode).",
    };
  }

  const ctx = await getAuthContext();
  const membership = ctx?.memberships.find((m) =>
    ["gym_owner", "branch_manager", "staff", "trainer"].includes(m.role),
  );
  if (!ctx || !membership) {
    return { allowed: false, message: "Insufficient permissions for check-in." };
  }

  const supabase = await createSupabaseServerClient();
  const raw = parsed.data.codeOrToken.trim();
  const lookupCode = raw.startsWith("GFQR:")
    ? (raw.split(":")[1] ?? "").toUpperCase()
    : raw.toUpperCase();

  const { data: member } = await supabase
    .from("members")
    .select("id, branch_id, member_code, full_name, status, qr_secret")
    .eq("gym_id", membership.gymId)
    .eq("member_code", lookupCode)
    .maybeSingle();

  if (!member) {
    return { allowed: false, message: `No member found for ${lookupCode}.` };
  }

  if (parsed.data.method === "qr" && raw.startsWith("GFQR:")) {
    const verified = verifyMemberQrToken(raw, member.qr_secret as string);
    if (!verified.valid) {
      return {
        allowed: false,
        message: verified.reason ?? "Invalid QR token.",
      };
    }
  }

  if (!["active", "expiring"].includes(member.status as string)) {
    return {
      allowed: false,
      memberName: member.full_name as string,
      memberCode: member.member_code as string,
      message: `Access Denied: Membership status is ${String(member.status).toUpperCase()}.`,
    };
  }

  const { data: lastLog } = await supabase
    .from("attendance_logs")
    .select("check_in_at")
    .eq("member_id", member.id)
    .order("check_in_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (isDuplicateCheckIn(lastLog?.check_in_at as string | undefined)) {
    return {
      allowed: false,
      memberName: member.full_name as string,
      memberCode: member.member_code as string,
      message: "Already checked in within the last 15 minutes.",
    };
  }

  const { error } = await supabase.from("attendance_logs").insert({
    gym_id: membership.gymId,
    branch_id: member.branch_id,
    member_id: member.id,
    method: parsed.data.method,
    recorded_by: ctx.userId,
  });

  if (error) {
    return { allowed: false, message: error.message };
  }

  revalidatePath("/attendance");
  revalidatePath("/dashboard");
  return {
    allowed: true,
    memberName: member.full_name as string,
    memberCode: member.member_code as string,
    message: `Welcome, ${member.full_name as string}! Check-in recorded.`,
  };
}
