import { z } from "zod";

export const assistantPromptSchema = z.object({
  prompt: z.string().trim().min(3, "Ask a question about your gym").max(400),
});

export type AssistantPromptInput = z.infer<typeof assistantPromptSchema>;

export interface AggregatedGymMetrics {
  gymName: string;
  activeMembers: number;
  expiringSoonCount: number;
  monthlyRevenue: number;
  previousMonthRevenue: number;
  monthlyExpenses: number;
  attendanceRatePct: number;
}

export interface AssistantInsight {
  headline: string;
  summary: string;
  highlights: string[];
  recommendedAction: string;
}

/**
 * Generate tenant-scoped insights strictly from aggregated metrics (zero raw PII).
 */
export function generateTenantInsight(
  prompt: string,
  metrics: AggregatedGymMetrics,
): AssistantInsight {
  const q = prompt.toLowerCase();
  const netProfit = metrics.monthlyRevenue - metrics.monthlyExpenses;
  const revDeltaPct =
    metrics.previousMonthRevenue > 0
      ? Math.round(
          ((metrics.monthlyRevenue - metrics.previousMonthRevenue) /
            metrics.previousMonthRevenue) *
            1000,
        ) / 10
      : 0;

  if (q.includes("churn") || q.includes("expir") || q.includes("renew")) {
    return {
      headline: "Renewal & Churn Risk Summary",
      summary: `${metrics.gymName} currently has ${metrics.expiringSoonCount} memberships expiring within the next 7 days.`,
      highlights: [
        `Active member base: ${metrics.activeMembers} members`,
        `Attendance rate: ${metrics.attendanceRatePct}%`,
        `Expiring in 7 days: ${metrics.expiringSoonCount} accounts`,
      ],
      recommendedAction:
        "Send the opt-in 'Renewal Reminder (3 Days)' WhatsApp template to expiring members.",
    };
  }

  if (q.includes("campaign") || q.includes("whatsapp") || q.includes("draft")) {
    return {
      headline: "Draft Renewal & Win-Back Message",
      summary:
        "Here is a concise, opt-in compliant template ready for your WhatsApp queue:",
      highlights: [
        "Template: \"Hi {{name}}, your {{plan_name}} at " +
          metrics.gymName +
          " renews soon. Renew this week to keep your workout streak active!\"",
        `Target audience: ${metrics.expiringSoonCount} expiring memberships`,
      ],
      recommendedAction:
        "Open WhatsApp Automation to queue this template for opted-in members.",
    };
  }

  return {
    headline: "Monthly Financial & Operations Snapshot",
    summary: `${metrics.gymName} revenue is ${revDeltaPct >= 0 ? "+" : ""}${revDeltaPct}% vs. last month with net profit at ₹${netProfit.toLocaleString("en-IN")}.`,
    highlights: [
      `Monthly Revenue: ₹${metrics.monthlyRevenue.toLocaleString("en-IN")}`,
      `Monthly Expenses: ₹${metrics.monthlyExpenses.toLocaleString("en-IN")}`,
      `Net Profit: ₹${netProfit.toLocaleString("en-IN")}`,
    ],
    recommendedAction:
      "Review category spending in Financial Reports to protect net margin.",
  };
}
