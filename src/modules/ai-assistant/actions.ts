"use server";

import { getAuthContext, isSupabaseConfigured } from "@/lib/auth/session";
import { checkRateLimit } from "@/lib/security/rate-limit";
import {
  assistantPromptSchema,
  generateTenantInsight,
  type AggregatedGymMetrics,
  type AssistantInsight,
} from "./schemas";

export interface AssistantActionResult {
  ok: boolean;
  message?: string;
  insight?: AssistantInsight;
}

const PREVIEW_METRICS: AggregatedGymMetrics = {
  gymName: "IronPeak Fitness Club",
  activeMembers: 487,
  expiringSoonCount: 19,
  monthlyRevenue: 276500,
  previousMonthRevenue: 253900,
  monthlyExpenses: 166000,
  attendanceRatePct: 96,
};

export async function askAssistantAction(
  prompt: string,
): Promise<AssistantActionResult> {
  const parsed = assistantPromptSchema.safeParse({ prompt });
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Enter a valid question",
    };
  }

  let metrics = PREVIEW_METRICS;
  let rateKey = "ai:preview";

  if (isSupabaseConfigured()) {
    const ctx = await getAuthContext();
    const activeGym = ctx?.memberships.find((m) =>
      ["gym_owner", "branch_manager"].includes(m.role),
    );
    if (!ctx || !activeGym) {
      return { ok: false, message: "Owner or manager permissions required." };
    }
    rateKey = `ai:${activeGym.gymId}:${ctx.userId}`;
    metrics = { ...PREVIEW_METRICS, gymName: activeGym.gymName };
  }

  const rl = checkRateLimit(rateKey, 20, 60_000);
  if (!rl.allowed) {
    return {
      ok: false,
      message: `Rate limit reached. Try again in ${rl.retryAfterSeconds}s.`,
    };
  }

  return {
    ok: true,
    insight: generateTenantInsight(parsed.data.prompt, metrics),
  };
}
