"use server";

import { revalidatePath } from "next/cache";
import { getActiveMembership, getAuthContext, isPreviewMode } from "@/lib/auth/session";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { dispatchWhatsAppSchema, type DispatchWhatsAppInput } from "./schemas";

export interface WhatsAppActionResult {
  ok: boolean;
  message?: string;
}

export async function dispatchWhatsAppTemplateAction(
  input: DispatchWhatsAppInput,
): Promise<WhatsAppActionResult> {
  const parsed = dispatchWhatsAppSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid WhatsApp request",
    };
  }

  const rlKey = `wa:${parsed.data.recipientPhone}`;
  const rl = checkRateLimit(rlKey, 20, 60_000);
  if (!rl.allowed) {
    return {
      ok: false,
      message: `WhatsApp rate limit exceeded. Try again in ${rl.retryAfterSeconds}s.`,
    };
  }

  if (isPreviewMode()) {
    return { ok: true, message: "Queued in local preview mode." };
  }

  const ctx = await getAuthContext();
  const membership = getActiveMembership(ctx, ["gym_owner", "branch_manager", "staff"]);
  if (!ctx || !membership) {
    return { ok: false, message: "Insufficient permissions." };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("whatsapp_logs").insert({
    gym_id: membership.gymId,
    recipient_phone: parsed.data.recipientPhone,
    template_key: parsed.data.templateKey,
    opt_in_verified: true,
    status: "queued",
  });

  if (error) return { ok: false, message: error.message };
  revalidatePath("/whatsapp");
  return { ok: true };
}
