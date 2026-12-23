import { Suspense } from "react";
import { LoadingSkeleton } from "@/components/feedback/states";
import { requireWorkspaceRole } from "@/lib/auth/session";
import { WhatsAppManager } from "@/modules/whatsapp/components/whatsapp-manager";

async function WhatsAppContent() {
  const gym = await requireWorkspaceRole(["gym_owner", "branch_manager", "staff"]);
  return <WhatsAppManager gymName={gym?.gymName ?? "your gym"} />;
}

export default function WhatsAppPage() {
  return <Suspense fallback={<LoadingSkeleton className="h-48 w-full" />}><WhatsAppContent /></Suspense>;
}
