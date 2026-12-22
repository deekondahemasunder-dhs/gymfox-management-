"use server";

import { headers } from "next/headers";
import { isSupabaseConfigured } from "@/lib/auth/session";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { trialEnquirySchema, type TrialEnquiryInput } from "./schemas";

export interface MarketplaceActionResult {
  ok: boolean;
  message: string;
}

export async function submitTrialEnquiryAction(
  input: TrialEnquiryInput,
): Promise<MarketplaceActionResult> {
  const parsed = trialEnquirySchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid enquiry details",
    };
  }

  const hdrs = await headers();
  const ip = hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const rl = checkRateLimit(`mkt:${ip}:${parsed.data.gymId}`, 5, 60_000);
  if (!rl.allowed) {
    return {
      ok: false,
      message: `Too many requests. Please wait ${rl.retryAfterSeconds}s.`,
    };
  }

  if (!isSupabaseConfigured()) {
    return {
      ok: true,
      message: `Trial request sent to ${parsed.data.gymName} (Preview Mode).`,
    };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("submit_marketplace_trial_enquiry", {
    p_gym_id: parsed.data.gymId,
    p_full_name: parsed.data.fullName,
    p_phone: parsed.data.phone,
    p_email: parsed.data.email || null,
    p_notes: parsed.data.notes || null,
  });

  if (error) {
    return { ok: false, message: error.message };
  }

  return {
    ok: true,
    message: `Your free trial request has been routed to ${parsed.data.gymName}!`,
  };
}
