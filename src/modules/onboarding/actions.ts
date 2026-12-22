"use server";

import { getAuthContext, isSupabaseConfigured } from "@/lib/auth/session";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  onboardingSchema,
  slugifyGymName,
  type OnboardingInput,
} from "./schemas";

export interface OnboardingActionResult {
  ok: boolean;
  message?: string;
  redirectTo?: string;
}

export async function completeOnboardingAction(
  input: OnboardingInput,
): Promise<OnboardingActionResult> {
  const parsed = onboardingSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Please review your details.",
    };
  }

  if (!isSupabaseConfigured()) {
    return {
      ok: false,
      message:
        "Supabase is not connected yet. Connect .env.local to persist your gym setup.",
    };
  }

  const ctx = await getAuthContext();
  if (!ctx) {
    return { ok: false, message: "Please sign in before onboarding your gym." };
  }

  const rl = checkRateLimit(`onboarding:${ctx.userId}`, 5, 60_000);
  if (!rl.allowed) {
    return {
      ok: false,
      message: `Too many requests. Please wait ${rl.retryAfterSeconds}s.`,
    };
  }

  const enabledPlans = parsed.data.plans
    .filter((p) => p.enabled)
    .map((p) => ({
      name: p.name,
      duration_days: p.durationDays,
      price: p.price,
    }));

  if (enabledPlans.length === 0) {
    return { ok: false, message: "Enable at least one membership plan." };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("complete_gym_onboarding", {
    p_gym_name: parsed.data.gymName,
    p_slug: slugifyGymName(parsed.data.gymName),
    p_currency: parsed.data.currency,
    p_timezone: parsed.data.timezone,
    p_branch_name: parsed.data.branchName,
    p_branch_city: parsed.data.branchCity,
    p_branch_address: parsed.data.branchAddress,
    p_branch_phone: parsed.data.branchPhone,
    p_plans: enabledPlans,
  });

  if (error) {
    return { ok: false, message: error.message };
  }

  return { ok: true, redirectTo: "/dashboard" };
}
