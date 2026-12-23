"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getActiveMembership, getAuthContext, isPreviewMode } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { verifyMemberQrToken } from "./qr";
import { checkInSchema, type CheckInInput } from "./schemas";
import { commitAttendance, manageBranchQr } from "./service";

export interface CheckInActionResult {
  allowed: boolean;
  message: string;
  memberName?: string;
  memberCode?: string;
  attendanceId?: string;
  checkInAt?: string;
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

  if (isPreviewMode()) {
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
  const membership = getActiveMembership(ctx, ["gym_owner", "branch_manager", "staff", "trainer"]);
  if (!ctx || !membership) {
    return { allowed: false, message: "Insufficient permissions for check-in." };
  }
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return { allowed: false, message: "Attendance is unavailable." };
  }

  const supabase = await createSupabaseServerClient();
  const raw = parsed.data.codeOrToken.trim();
  if (parsed.data.method === "qr" && !raw.startsWith("GFQR:")) {
    return { allowed: false, message: "Scan a member QR pass or use Manual Desk to enter a member code." };
  }
  if (parsed.data.method === "manual" && (parsed.data.reason?.length ?? 0) < 3) {
    return { allowed: false, message: "Enter a reason for the manual check-in." };
  }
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

  const receipt = await commitAttendance({
    actorId: ctx.userId,
    requestId: parsed.data.requestId,
    gymId: membership.gymId,
    memberId: member.id,
    source: parsed.data.method === "manual" ? "front_desk"
      : parsed.data.method === "qr" ? "member_pass" : "rfid",
    reason: parsed.data.reason,
  });
  if (receipt?.status !== "recorded") {
    return { allowed: false, message: receipt?.status === "already_checked_in"
      ? "Already checked in within the last 15 minutes."
      : receipt?.status === "ineligible" ? "An active membership is required for this branch."
      : receipt?.status === "rate_limited" ? "Too many requests. Wait one minute and retry."
      : "Check-in could not be confirmed. Retry the same request." };
  }

  revalidatePath("/attendance");
  revalidatePath("/dashboard");
  return {
    allowed: true,
    memberName: member.full_name as string,
    memberCode: member.member_code as string,
    message: `Welcome, ${member.full_name as string}! Check-in recorded.`,
    attendanceId: receipt.attendanceId,
    checkInAt: receipt.checkInAt,
  };
}

export async function changeBranchQrAction(branchId: string, operation: string) {
  const branch = z.uuid().safeParse(branchId);
  const action = z.enum(["read", "enable", "replace", "revoke"]).safeParse(operation);
  if (!branch.success || !action.success) return { ok: false, active: false };
  const ctx = await getAuthContext();
  const membership = getActiveMembership(ctx, ["gym_owner", "branch_manager"]);
  if (!membership) return { ok: false, active: false };

  const qr = await manageBranchQr(membership.gymId, branch.data, action.data);
  return { ok: Boolean(qr), active: Boolean(qr?.handle) };
}
