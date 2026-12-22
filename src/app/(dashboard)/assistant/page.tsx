import { AssistantPanel } from "@/modules/ai-assistant/components/assistant-panel";
import { generateTenantInsight } from "@/modules/ai-assistant/schemas";

export default function AssistantPage() {
  const initialInsight = generateTenantInsight("Summarize revenue vs last month", {
    gymName: "IronPeak Fitness Club",
    activeMembers: 487,
    expiringSoonCount: 19,
    monthlyRevenue: 276500,
    previousMonthRevenue: 253900,
    monthlyExpenses: 166000,
    attendanceRatePct: 96,
  });

  return <AssistantPanel initialInsight={initialInsight} />;
}
